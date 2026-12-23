package com.threadmark.app.worker

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.threadmark.app.data.local.FetchStatus
import com.threadmark.app.data.local.ThreadmarkDao
import com.threadmark.app.domain.UrlAndTextEngine
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.jsoup.Jsoup
import org.koin.core.component.KoinComponent
import org.koin.core.component.inject

/**
 * Resilient background worker that downloads shared URLs when online, strips clutter
 * with Jsoup, saves offline PassageEntity records, and emits non-destructive PendingBriefDiffs.
 * On paywalls / 403 / SPA blocks, marks NEEDS_MANUAL_PASTE honestly without losing the URL.
 */
class CaptureWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params), KoinComponent {

    private val dao: ThreadmarkDao by inject()
    private val okHttp: OkHttpClient by inject()

    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val sourceId = inputData.getString(KEY_SOURCE_ID) ?: return@withContext Result.failure()
        val src = dao.getSourceById(sourceId) ?: return@withContext Result.success()
        val url = src.canonicalUrl ?: return@withContext Result.success()

        return@withContext try {
            val req = Request.Builder()
                .url(url)
                .header("User-Agent", "ThreadmarkReader/1.0 (+offline-research)")
                .build()
            okHttp.newCall(req).execute().use { res ->
                if (!res.isSuccessful) {
                    dao.upsertSource(
                        src.copy(
                            fetchStatus = FetchStatus.NEEDS_MANUAL_PASTE,
                            fetchErrorReason = "Site blocked automatic reading (HTTP ${res.code}). Paste text to index exact quotes.",
                        )
                    )
                    return@withContext Result.success()
                }
                val html = res.body?.string().orEmpty()
                val doc = Jsoup.parse(html, url)
                val extractedTitle = doc.title().trim().ifBlank { src.title }
                doc.select("script, style, nav, footer, header, aside, form, noscript").remove()
                val paragraphs = doc.select("article p, main p, p")
                    .map { it.text().trim() }
                    .filter { it.length >= 45 }
                    .distinct()
                    .take(40)

                if (paragraphs.size < 2) {
                    dao.upsertSource(
                        src.copy(
                            title = extractedTitle,
                            fetchStatus = FetchStatus.NEEDS_MANUAL_PASTE,
                            fetchErrorReason = "Page appears paywalled or JavaScript-only. Paste article text instead.",
                        )
                    )
                    return@withContext Result.success()
                }

                val joined = paragraphs.joinToString("\n\n")
                dao.deletePassagesForSource(sourceId)
                val passages = UrlAndTextEngine.parseIntoPassages(sourceId, joined)
                dao.upsertPassages(passages)
                val updated = src.copy(
                    title = extractedTitle,
                    fetchStatus = FetchStatus.OFFLINE_READY,
                    fetchErrorReason = null,
                    cachedSizeBytes = joined.toByteArray().size.toLong(),
                )
                dao.upsertSource(updated)

                val sections = dao.getBriefSections(src.projectId)
                dao.upsertPendingDiffs(UrlAndTextEngine.buildDiffsForNewSource(updated, passages, sections))
                Result.success()
            }
        } catch (e: Exception) {
            if (runAttemptCount < 2) {
                Result.retry()
            } else {
                dao.upsertSource(
                    src.copy(
                        fetchStatus = FetchStatus.FAILED,
                        fetchErrorReason = "Offline fetch failed (${e.javaClass.simpleName}). Paste text manually when ready.",
                    )
                )
                Result.success()
            }
        }
    }

    companion object {
        const val KEY_SOURCE_ID = "source_id"
    }
}
