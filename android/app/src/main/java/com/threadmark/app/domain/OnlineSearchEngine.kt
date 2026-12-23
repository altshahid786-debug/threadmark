package com.threadmark.app.domain

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import com.threadmark.app.data.local.CachedSearchEntity
import com.threadmark.app.data.local.CredibilityTier
import com.threadmark.app.data.local.OnlineSearchResultDto
import com.threadmark.app.data.local.SearchProviderType
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.OkHttpClient
import okhttp3.Request
import org.jsoup.Jsoup
import java.net.URI
import java.net.URLDecoder
import java.net.URLEncoder
import java.time.Instant

/**
 * Multi-provider live internet search engine for Android (no CORS limitations):
 * - DuckDuckGo HTML web search (whole open web)
 * - Wikipedia API (reference summaries + full article extracts)
 * - OpenAlex Works API (peer-reviewed papers + abstracts)
 * - Hacker News Algolia API (live tech/community discussions)
 */
object OnlineSearchEngine {
    val json = Json { encodeDefaults = true; ignoreUnknownKeys = true }

    fun normalizeQuery(raw: String): String =
        raw.trim().lowercase().replace(Regex("\\s+"), " ")

    fun encodeResults(list: List<OnlineSearchResultDto>): String = json.encodeToString(list)

    fun decodeResults(raw: String): List<OnlineSearchResultDto> =
        runCatching { json.decodeFromString<List<OnlineSearchResultDto>>(raw) }.getOrDefault(emptyList())

    fun isNetworkAvailable(context: Context): Boolean = runCatching {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val net = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(net) ?: return false
        caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }.getOrDefault(true)

    fun decodeDuckDuckGoHref(rawHref: String): String {
        val trimmed = rawHref.trim()
        if (trimmed.contains("uddg=")) {
            val encoded = trimmed.substringAfter("uddg=").substringBefore("&")
            return runCatching { URLDecoder.decode(encoded, "UTF-8") }.getOrDefault(trimmed)
        }
        return if (trimmed.startsWith("//")) "https:$trimmed" else trimmed
    }

    fun reconstructOpenAlexAbstract(indexObj: JsonObject?): String {
        if (indexObj == null || indexObj.isEmpty()) return ""
        val placed = sortedMapOf<Int, String>()
        for ((word, elem) in indexObj) {
            val arr = elem as? JsonArray ?: continue
            for (pos in arr) {
                val i = pos.jsonPrimitive.intOrNull ?: continue
                placed[i] = word
            }
        }
        return placed.values.joinToString(" ").replace(Regex("\\s+"), " ").trim()
    }

    private fun domainOf(url: String): String =
        runCatching { URI(url).host?.removePrefix("www.") ?: "web" }.getOrDefault("web")

    private fun stripHtml(raw: String): String =
        Jsoup.parse(raw).text().replace(Regex("\\s+"), " ").trim()

    private fun parseIsoMs(iso: String?): Long? {
        if (iso.isNullOrBlank()) return null
        return runCatching {
            if (iso.length == 10) Instant.parse("${iso}T00:00:00Z").toEpochMilli()
            else Instant.parse(iso).toEpochMilli()
        }.getOrNull()
    }

    fun fuzzySearchVault(
        query: String,
        cachedEntities: List<CachedSearchEntity>,
    ): List<OnlineSearchResultDto> {
        val norm = normalizeQuery(query)
        if (norm.isBlank()) return emptyList()
        val terms = norm.split(" ").filter { it.length >= 2 }
        val seen = mutableSetOf<String>()
        val hits = mutableListOf<OnlineSearchResultDto>()
        for (rec in cachedEntities) {
            val results = decodeResults(rec.resultsJson)
            for (r in results) {
                val hay = "${rec.displayQuery} ${r.title} ${r.snippet} ${r.domain}".lowercase()
                if (terms.all { it in hay } && seen.add(r.url.trimEnd('/').lowercase())) {
                    hits.add(r)
                }
            }
        }
        return hits.take(25)
    }

    data class LiveBatch(
        val results: List<OnlineSearchResultDto>,
        val providerSummary: String,
        val unavailableProviders: List<String>,
    )

    suspend fun searchLiveInternet(
        okHttp: OkHttpClient,
        query: String,
    ): LiveBatch = coroutineScope {
        val encoded = URLEncoder.encode(query.trim(), "UTF-8")

        val webJob = async(Dispatchers.IO) { runCatching { fetchDuckDuckGoWeb(okHttp, encoded) } }
        val wikiJob = async(Dispatchers.IO) { runCatching { fetchWikipedia(okHttp, encoded) } }
        val oaJob = async(Dispatchers.IO) { runCatching { fetchOpenAlex(okHttp, encoded) } }
        val hnJob = async(Dispatchers.IO) { runCatching { fetchHackerNews(okHttp, encoded) } }

        val outcomes = listOf(
            "Web" to webJob.await(),
            "Wikipedia" to wikiJob.await(),
            "Papers" to oaJob.await(),
            "Community" to hnJob.await(),
        )

        val seenUrls = mutableSetOf<String>()
        val merged = mutableListOf<OnlineSearchResultDto>()
        val okLabels = mutableListOf<String>()
        val badLabels = mutableListOf<String>()

        for ((label, res) in outcomes) {
            res.onSuccess { list ->
                if (list.isNotEmpty()) okLabels.add("$label (${list.size})")
                for (item in list) {
                    val key = item.url.trimEnd('/').lowercase()
                    if (seenUrls.add(key)) merged.add(item)
                }
            }.onFailure {
                badLabels.add(label)
            }
        }

        val summary = if (okLabels.isNotEmpty()) okLabels.joinToString(" · ")
        else "No live providers reachable"

        LiveBatch(merged, summary, badLabels)
    }

    private fun fetchDuckDuckGoWeb(okHttp: OkHttpClient, encodedQuery: String): List<OnlineSearchResultDto> {
        val req = Request.Builder()
            .url("https://html.duckduckgo.com/html/?q=$encodedQuery")
            .header("User-Agent", "Mozilla/5.0 (Android 14; Mobile) ThreadmarkReader/1.1")
            .build()
        okHttp.newCall(req).execute().use { res ->
            if (!res.isSuccessful) error("DDG HTTP ${res.code}")
            val html = res.body?.string().orEmpty()
            // Never attempt to bypass bot checks or CAPTCHAs
            if (html.contains("anomaly", ignoreCase = true) || html.contains("captcha", ignoreCase = true)) {
                error("DDG verification gate")
            }
            val doc = Jsoup.parse(html)
            val rows = doc.select("div.result")
            return rows.take(8).mapIndexedNotNull { idx, el ->
                val a = el.selectFirst("a.result__a") ?: return@mapIndexedNotNull null
                val title = a.text().trim()
                val rawHref = a.attr("href")
                val cleanUrl = decodeDuckDuckGoHref(rawHref)
                if (!cleanUrl.startsWith("http") || title.isBlank()) return@mapIndexedNotNull null
                val snippet = el.selectFirst(".result__snippet")?.text()?.trim().orEmpty()
                OnlineSearchResultDto(
                    id = "web-$idx-${cleanUrl.hashCode()}",
                    title = title,
                    url = cleanUrl,
                    snippet = snippet.ifBlank { "Web result from ${domainOf(cleanUrl)}" },
                    provider = SearchProviderType.WEB,
                    domain = domainOf(cleanUrl),
                    credibilityTier = UrlAndTextEngine.inferCredibility(cleanUrl, title, com.threadmark.app.data.local.SourceType.ARTICLE),
                    author = domainOf(cleanUrl),
                )
            }
        }
    }

    private fun fetchWikipedia(okHttp: OkHttpClient, encodedQuery: String): List<OnlineSearchResultDto> {
        val req = Request.Builder()
            .url("https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=$encodedQuery&srlimit=5&utf8=&format=json")
            .header("User-Agent", "ThreadmarkAndroid/1.1 (+offline-research)")
            .build()
        okHttp.newCall(req).execute().use { res ->
            if (!res.isSuccessful) error("Wiki HTTP ${res.code}")
            val root = json.parseToJsonElement(res.body?.string().orEmpty()).jsonObject
            val arr = root["query"]?.jsonObject?.get("search")?.jsonArray ?: return emptyList()
            return arr.mapNotNull { elem ->
                val o = elem.jsonObject
                val pageId = o["pageid"]?.jsonPrimitive?.contentOrNull ?: return@mapNotNull null
                val title = o["title"]?.jsonPrimitive?.contentOrNull ?: return@mapNotNull null
                val snippet = stripHtml(o["snippet"]?.jsonPrimitive?.contentOrNull.orEmpty())
                val ts = parseIsoMs(o["timestamp"]?.jsonPrimitive?.contentOrNull)
                val url = "https://en.wikipedia.org/wiki/${URLEncoder.encode(title.replace(' ', '_'), "UTF-8")}"
                OnlineSearchResultDto(
                    id = "wiki-$pageId",
                    title = title,
                    url = url,
                    snippet = snippet,
                    provider = SearchProviderType.WIKIPEDIA,
                    domain = "en.wikipedia.org",
                    credibilityTier = CredibilityTier.NEWS,
                    publishedDateMs = ts,
                    author = "Wikipedia Contributors",
                )
            }
        }
    }

    private fun fetchOpenAlex(okHttp: OkHttpClient, encodedQuery: String): List<OnlineSearchResultDto> {
        val req = Request.Builder()
            .url("https://api.openalex.org/works?search=$encodedQuery&per-page=5")
            .header("User-Agent", "ThreadmarkAndroid/1.1 (+offline-research)")
            .build()
        okHttp.newCall(req).execute().use { res ->
            if (!res.isSuccessful) error("OpenAlex HTTP ${res.code}")
            val root = json.parseToJsonElement(res.body?.string().orEmpty()).jsonObject
            val arr = root["results"]?.jsonArray ?: return emptyList()
            return arr.mapIndexedNotNull { idx, elem ->
                val o = elem.jsonObject
                val title = o["title"]?.jsonPrimitive?.contentOrNull ?: return@mapIndexedNotNull null
                val doi = o["doi"]?.jsonPrimitive?.contentOrNull
                val landing = o["primary_location"]?.jsonObject?.get("landing_page_url")?.jsonPrimitive?.contentOrNull
                val url = landing ?: doi ?: o["id"]?.jsonPrimitive?.contentOrNull ?: return@mapIndexedNotNull null
                val abs = reconstructOpenAlexAbstract(o["abstract_inverted_index"] as? JsonObject)
                val dateMs = parseIsoMs(o["publication_date"]?.jsonPrimitive?.contentOrNull)
                val author = o["authorships"]?.jsonArray?.firstOrNull()?.jsonObject?.get("author")?.jsonObject?.get("display_name")?.jsonPrimitive?.contentOrNull
                OnlineSearchResultDto(
                    id = "oa-$idx-${url.hashCode()}",
                    title = title,
                    url = url,
                    snippet = if (abs.isNotBlank()) abs.take(280) + if (abs.length > 280) "…" else "" else "Peer-reviewed scholarly work.",
                    fullText = abs.ifBlank { null },
                    provider = SearchProviderType.OPENALEX,
                    domain = domainOf(url),
                    credibilityTier = CredibilityTier.PRIMARY,
                    publishedDateMs = dateMs,
                    author = author ?: "Scholarly Authors",
                )
            }
        }
    }

    private fun fetchHackerNews(okHttp: OkHttpClient, encodedQuery: String): List<OnlineSearchResultDto> {
        val req = Request.Builder()
            .url("https://hn.algolia.com/api/v1/search?query=$encodedQuery&hitsPerPage=5")
            .build()
        okHttp.newCall(req).execute().use { res ->
            if (!res.isSuccessful) error("HN HTTP ${res.code}")
            val root = json.parseToJsonElement(res.body?.string().orEmpty()).jsonObject
            val hits = root["hits"]?.jsonArray ?: return emptyList()
            return hits.mapNotNull { elem ->
                val o = elem.jsonObject
                val id = o["objectID"]?.jsonPrimitive?.contentOrNull ?: return@mapNotNull null
                val title = o["title"]?.jsonPrimitive?.contentOrNull ?: return@mapNotNull null
                val url = o["url"]?.jsonPrimitive?.contentOrNull?.ifBlank { null }
                    ?: "https://news.ycombinator.com/item?id=$id"
                val storyText = o["story_text"]?.jsonPrimitive?.contentOrNull?.let { stripHtml(it).take(220) }
                val pts = o["points"]?.jsonPrimitive?.intOrNull ?: 0
                val comments = o["num_comments"]?.jsonPrimitive?.intOrNull ?: 0
                OnlineSearchResultDto(
                    id = "hn-$id",
                    title = title,
                    url = url,
                    snippet = storyText?.ifBlank { null } ?: "$pts points · $comments comments on Hacker News.",
                    provider = SearchProviderType.HACKERNEWS,
                    domain = domainOf(url),
                    credibilityTier = CredibilityTier.COMMUNITY,
                    publishedDateMs = parseIsoMs(o["created_at"]?.jsonPrimitive?.contentOrNull),
                    author = o["author"]?.jsonPrimitive?.contentOrNull ?: "Community",
                )
            }
        }
    }

    suspend fun fetchWikipediaExtract(okHttp: OkHttpClient, title: String): String? = withContext(Dispatchers.IO) {
        runCatching {
            val enc = URLEncoder.encode(title, "UTF-8")
            val req = Request.Builder()
                .url("https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exchars=5200&titles=$enc&format=json")
                .header("User-Agent", "ThreadmarkAndroid/1.1 (+offline-research)")
                .build()
            okHttp.newCall(req).execute().use { res ->
                if (!res.isSuccessful) return@use null
                val root = json.parseToJsonElement(res.body?.string().orEmpty()).jsonObject
                val pages = root["query"]?.jsonObject?.get("pages")?.jsonObject ?: return@use null
                pages.values.firstOrNull()?.jsonObject?.get("extract")?.jsonPrimitive?.contentOrNull?.trim()?.takeIf { it.length > 80 }
            }
        }.getOrNull()
    }
}
