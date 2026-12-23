package com.threadmark.app.domain

import com.threadmark.app.data.local.BriefSectionEntity
import com.threadmark.app.data.local.CredibilityTier
import com.threadmark.app.data.local.DiffAction
import com.threadmark.app.data.local.DiffStatus
import com.threadmark.app.data.local.PassageEntity
import com.threadmark.app.data.local.PendingBriefDiffEntity
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.data.local.SourceType
import com.threadmark.app.data.local.SupportStatus
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.net.URI
import java.util.UUID

object UrlAndTextEngine {
    private val json = Json { encodeDefaults = true }
    private val trackingParams = setOf("utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid", "ref", "si")

    fun newId(prefix: String): String = "$prefix-${UUID.randomUUID().toString().take(8)}"

    fun isSingleUrl(raw: String): Boolean {
        val t = raw.trim()
        return t.matches(Regex("^https?://\\S+$", RegexOption.IGNORE_CASE))
    }

    /** Strip tracking query parameters so repeated shares deduplicate cleanly */
    fun canonicalizeUrl(raw: String): String? {
        val trimmed = raw.trim()
        if (!isSingleUrl(trimmed)) return null
        return runCatching {
            val uri = URI(trimmed)
            val query = uri.rawQuery
                ?.split("&")
                ?.filter { pair ->
                    val key = pair.substringBefore("=").lowercase()
                    key.isNotBlank() && key !in trackingParams
                }
                ?.sorted()
                ?.joinToString("&")
                ?.ifBlank { null }
            URI(uri.scheme.lowercase(), uri.authority.lowercase(), uri.path.trimEnd('/').ifBlank { "/" }, query, null).toString()
        }.getOrDefault(trimmed)
    }

    fun inferSourceType(raw: String, mimeType: String? = null): SourceType {
        if (mimeType != null) {
            when {
                mimeType.startsWith("application/pdf") -> return SourceType.PDF
                mimeType.startsWith("image/") -> return SourceType.IMAGE_OCR
                mimeType.startsWith("audio/") -> return SourceType.VOICE_NOTE
            }
        }
        val t = raw.trim()
        if (isSingleUrl(t)) {
            if (Regex("(youtube\\.com|youtu\\.be)", RegexOption.IGNORE_CASE).containsMatchIn(t)) return SourceType.YOUTUBE
            if (Regex("\\.pdf(\\?|$)", RegexOption.IGNORE_CASE).containsMatchIn(t)) return SourceType.PDF
            return SourceType.ARTICLE
        }
        if (Regex("^\\[?\\d{1,2}:\\d{2}", RegexOption.MULTILINE).containsMatchIn(t)) return SourceType.YOUTUBE
        return SourceType.TEXT_SNIPPET
    }

    fun inferCredibility(url: String?, title: String, type: SourceType): CredibilityTier {
        val hay = "${url.orEmpty()} $title".lowercase()
        return when {
            type == SourceType.TEXT_SNIPPET || type == SourceType.VOICE_NOTE -> CredibilityTier.COMMUNITY
            Regex("\\.(edu|gov)\\b|arxiv|pubmed|nature\\.com|bis\\.org|fcic").containsMatchIn(hay) -> CredibilityTier.PRIMARY
            Regex("docs\\.|developer\\.|support\\.|spec|datasheet|psref|official").containsMatchIn(hay) -> CredibilityTier.OFFICIAL_DOCS
            Regex("reddit|youtube|youtu\\.be|forum|community|thread").containsMatchIn(hay) -> CredibilityTier.COMMUNITY
            Regex("deal|affiliate|sponsored|promo|best-\\d+").containsMatchIn(hay) -> CredibilityTier.COMMERCIAL
            Regex("reuters|bbc|apnews|economist|theverge|arstechnica|news|review|dispatch").containsMatchIn(hay) -> CredibilityTier.NEWS
            type == SourceType.PDF -> CredibilityTier.PRIMARY
            else -> CredibilityTier.UNKNOWN
        }
    }

    /** Parse text or [mm:ss] transcript lines into PassageEntity rows with exact character offsets */
    fun parseIntoPassages(sourceId: String, rawText: String): List<PassageEntity> {
        val blocks = rawText.replace("\r\n", "\n")
            .split(Regex("\n{2,}"))
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .ifEmpty { listOf(rawText.trim()).filter { it.isNotEmpty() } }

        val tsRegex = Regex("^\\[?(\\d{1,2}):(\\d{2})(?::(\\d{2}))?\\]?\\s*")
        var cursor = 0
        return blocks.mapIndexedNotNull { idx, chunk ->
            val match = tsRegex.find(chunk)
            val timestampMs: Long? = match?.let {
                val p1 = it.groupValues[1].toLongOrNull() ?: 0L
                val p2 = it.groupValues[2].toLongOrNull() ?: 0L
                val p3 = it.groupValues[3].toLongOrNull()
                if (p3 != null) (p1 * 3600 + p2 * 60 + p3) * 1000L else (p1 * 60 + p2) * 1000L
            }
            val cleanText = if (match != null) chunk.removeRange(match.range).trim() else chunk
            if (cleanText.isEmpty()) return@mapIndexedNotNull null
            val start = cursor
            val end = start + cleanText.length
            cursor = end + 2
            PassageEntity(
                id = "$sourceId-p${idx + 1}",
                sourceId = sourceId,
                orderIndex = idx,
                text = cleanText,
                startOffset = start,
                endOffset = end,
                pageNumber = null,
                timestampMs = timestampMs,
                ocrConfidence = null,
                isStarred = false,
                highlightColorKey = null,
                userNote = null,
                themeTag = null,
            )
        }
    }

    fun formatTimestamp(ms: Long): String {
        val totalSec = (ms / 1000L).coerceAtLeast(0L)
        val mins = totalSec / 60L
        val secs = totalSec % 60L
        return "%02d:%02d".format(mins, secs)
    }

    data class FreshnessInfo(val label: String, val isOutdated: Boolean)

    fun freshness(publishedDateMs: Long?, thresholdMonths: Int, nowMs: Long = System.currentTimeMillis()): FreshnessInfo {
        if (publishedDateMs == null) return FreshnessInfo("Date unknown", false)
        val diffDays = ((nowMs - publishedDateMs) / 86_400_000.0).coerceAtLeast(0.0)
        val months = diffDays / 30.4375
        val outdated = months > thresholdMonths
        val label = when {
            months < 1.0 -> "This month"
            months < 12.0 -> "${months.toInt()}mo ago"
            else -> "${"%.1f".format(months / 12.0)}y ago"
        }
        return FreshnessInfo(label, outdated)
    }

    /** Strict citation verification contract: strips unknown IDs, downgrades uncited claims */
    fun verifyCitations(
        citationIds: List<String>,
        validPassageIds: Set<String>,
        preferredStatus: SupportStatus = SupportStatus.SUPPORTED,
    ): Pair<List<String>, SupportStatus> {
        val valid = citationIds.distinct().filter { it in validPassageIds }
        return if (valid.isEmpty()) {
            emptyList<String>() to if (preferredStatus == SupportStatus.INFERRED) SupportStatus.INFERRED else SupportStatus.NEEDS_SOURCE
        } else {
            valid to preferredStatus
        }
    }

    /** Generate non-destructive PendingBriefDiff proposals for a newly parsed source */
    fun buildDiffsForNewSource(
        source: SourceEntity,
        newPassages: List<PassageEntity>,
        sections: List<BriefSectionEntity>,
    ): List<PendingBriefDiffEntity> {
        val first = newPassages.firstOrNull() ?: return emptyList()
        val target = sections.firstOrNull { !it.lockedByUser && Regex("finding|evidence|verified|primary", RegexOption.IGNORE_CASE).containsMatchIn(it.heading) }
            ?: sections.firstOrNull { !it.lockedByUser }
            ?: return emptyList()

        val snippet = if (first.text.length > 200) "${first.text.take(200).substringBeforeLast(' ')}…" else first.text
        return listOf(
            PendingBriefDiffEntity(
                id = newId("diff"),
                projectId = source.projectId,
                sectionId = target.id,
                targetBlockId = null,
                triggerSourceId = source.id,
                action = DiffAction.ADD,
                beforeText = null,
                afterText = "From ${source.title}: $snippet",
                citationIdsJson = json.encodeToString(listOf(first.id)),
                status = DiffStatus.PENDING,
            )
        )
    }

    /** Local offline grounded QA retrieval over saved project passages */
    data class QaAnswer(val text: String, val citationIds: List<String>, val status: SupportStatus, val usedGeneral: Boolean)

    fun answerLocally(
        question: String,
        sourcesById: Map<String, SourceEntity>,
        passages: List<PassageEntity>,
        allowGeneral: Boolean,
    ): QaAnswer {
        val stop = setOf("the", "and", "for", "with", "that", "this", "what", "which", "about", "from", "have", "does", "into", "your", "how", "why")
        val terms = question.lowercase()
            .replace(Regex("[^a-z0-9₹$\\s]"), " ")
            .split(Regex("\\s+"))
            .filter { it.length > 2 && it !in stop }

        val ranked = passages.mapNotNull { p ->
            val src = sourcesById[p.sourceId] ?: return@mapNotNull null
            val hay = "${src.title} ${p.text}".lowercase()
            var score = 0
            for (t in terms) {
                if (t in hay) score += if (t.length >= 5) 3 else 2
            }
            if (p.isStarred && terms.any { it in hay }) score += 1
            if (score > 0) Triple(p, src, score) else null
        }.sortedByDescending { it.third }

        val topScore = ranked.firstOrNull()?.third ?: 0
        val topHits = ranked.filter { it.third >= maxOf(2, (topScore * 0.55).toInt()) }.take(3)

        if (topHits.isEmpty()) {
            return if (allowGeneral) {
                QaAnswer(
                    text = "No saved passage directly answers this offline. General guidance (unverified by your sources): save an official spec sheet, independent benchmark, or primary paper covering this angle.",
                    citationIds = emptyList(),
                    status = SupportStatus.INFERRED,
                    usedGeneral = true,
                )
            } else {
                QaAnswer(
                    text = "No saved passage directly matches this question yet. Drop a source or enable general fallback to brainstorm.",
                    citationIds = emptyList(),
                    status = SupportStatus.NEEDS_SOURCE,
                    usedGeneral = false,
                )
            }
        }

        val answer = topHits.joinToString(" ") { (p, src, _) ->
            val ts = p.timestampMs?.let { " [${formatTimestamp(it)}]" }.orEmpty()
            val short = if (p.text.length > 175) "${p.text.take(175).substringBeforeLast(' ')}…" else p.text
            "According to ${src.title}$ts: \"$short\""
        }
        return QaAnswer(
            text = answer,
            citationIds = topHits.map { it.first.id },
            status = SupportStatus.SUPPORTED,
            usedGeneral = false,
        )
    }

    fun decodeStringList(rawJson: String): List<String> =
        runCatching { json.decodeFromString<List<String>>(rawJson) }.getOrDefault(emptyList())

    fun encodeStringList(list: List<String>): String = json.encodeToString(list)
}
