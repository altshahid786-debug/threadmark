package com.threadmark.app.data.repository

import android.content.Context
import androidx.sqlite.db.SimpleSQLiteQuery
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import com.threadmark.app.config.BrandConfig
import com.threadmark.app.data.local.BlindSpotEntity
import com.threadmark.app.data.local.BriefBlockEntity
import com.threadmark.app.data.local.BriefSectionEntity
import com.threadmark.app.data.local.BriefSnapshotEntity
import com.threadmark.app.data.local.CachedSearchEntity
import com.threadmark.app.data.local.ChatMessageEntity
import com.threadmark.app.data.local.ComparisonMatrixEntity
import com.threadmark.app.data.local.ConflictResolution
import com.threadmark.app.data.local.DiffStatus
import com.threadmark.app.data.local.FetchStatus
import com.threadmark.app.data.local.MatrixCellDto
import com.threadmark.app.data.local.MatrixEntityDto
import com.threadmark.app.data.local.MatrixRowDto
import com.threadmark.app.data.local.OnlineSearchResultDto
import com.threadmark.app.data.local.PassageEntity
import com.threadmark.app.data.local.ProjectEntity
import com.threadmark.app.data.local.SearchHitRow
import com.threadmark.app.data.local.SearchProviderType
import com.threadmark.app.data.local.SeedData
import com.threadmark.app.data.local.SnapshotBlockDto
import com.threadmark.app.data.local.SnapshotPayloadDto
import com.threadmark.app.data.local.SnapshotSectionDto
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.data.local.SourceType
import com.threadmark.app.data.local.SupportStatus
import com.threadmark.app.data.local.SyncTaskEntity
import com.threadmark.app.data.local.TaskStatus
import com.threadmark.app.data.local.TaskType
import com.threadmark.app.data.local.ThreadmarkDao
import com.threadmark.app.data.local.WorkspaceMode
import com.threadmark.app.domain.ExportEngine
import com.threadmark.app.domain.OnlineSearchEngine
import com.threadmark.app.domain.UrlAndTextEngine
import com.threadmark.app.worker.CaptureWorker
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import okhttp3.OkHttpClient
import java.io.File
import java.net.URI

class ResearchRepository(
    private val context: Context,
    private val dao: ThreadmarkDao,
    private val okHttp: OkHttpClient,
) {
    private val json = Json { encodeDefaults = true; ignoreUnknownKeys = true }

    fun observeProjects(): Flow<List<ProjectEntity>> = dao.observeProjects()
    fun observeAllSources(): Flow<List<SourceEntity>> = dao.observeAllSources()
    fun observeSources(projectId: String): Flow<List<SourceEntity>> = dao.observeSources(projectId)
    fun observePassagesForProject(projectId: String): Flow<List<PassageEntity>> = dao.observePassagesForProject(projectId)
    fun observeBriefSections(projectId: String): Flow<List<BriefSectionEntity>> = dao.observeBriefSections(projectId)
    fun observeBriefBlocks(projectId: String): Flow<List<BriefBlockEntity>> = dao.observeBriefBlocksForProject(projectId)
    fun observePendingDiffs(projectId: String) = dao.observePendingDiffs(projectId)
    fun observeLatestSnapshot(projectId: String) = dao.observeLatestSnapshot(projectId)
    fun observeContradictions(projectId: String) = dao.observeContradictions(projectId)
    fun observeBlindSpots(projectId: String) = dao.observeBlindSpots(projectId)
    fun observeMatrix(projectId: String) = dao.observeMatrix(projectId)
    fun observeChat(projectId: String) = dao.observeChatMessages(projectId)

    suspend fun ensureSeeded() = withContext(Dispatchers.IO) {
        SeedData.populate(dao)
    }

    /** Instant offline search using FTS5 virtual table with seamless LIKE fallback */
    suspend fun searchOffline(query: String): List<SearchHitRow> = withContext(Dispatchers.IO) {
        val cleaned = query.trim()
        if (cleaned.isBlank()) return@withContext emptyList()
        val ftsMatch = cleaned.replace(Regex("[^\\p{L}\\p{N}\\s]"), " ").trim().split(Regex("\\s+")).filter { it.isNotBlank() }.joinToString(" ") { "$it*" }
        if (ftsMatch.isNotBlank()) {
            val ftsHits = runCatching {
                val sql = """
                    SELECT p.id AS passageId, p.sourceId AS sourceId, s.projectId AS projectId,
                           s.title AS sourceTitle, p.text AS text, p.timestampMs AS timestampMs
                    FROM passages_fts f
                    INNER JOIN passages p ON p.id = f.passageId
                    INNER JOIN sources s ON s.id = p.sourceId
                    WHERE passages_fts MATCH ?
                    LIMIT 40
                """.trimIndent()
                dao.searchFtsRaw(SimpleSQLiteQuery(sql, arrayOf(ftsMatch)))
            }.getOrNull()
            if (ftsHits != null && ftsHits.isNotEmpty()) return@withContext ftsHits
        }
        dao.searchLike(cleaned)
    }

    suspend fun createProject(question: String, mode: WorkspaceMode): String = withContext(Dispatchers.IO) {
        val preset = BrandConfig.MODE_PRESETS.getValue(mode)
        val now = System.currentTimeMillis()
        val id = UrlAndTextEngine.newId("proj")
        val title = question.trim().removeSuffix("?").removeSuffix(".").take(68)
        val subQs = when (mode) {
            WorkspaceMode.BUYER -> listOf(
                "Which options and realistic street prices apply to $title?",
                "Where do independent reviews contradict vendor specs?",
                "What long-term durability or warranty caveats do owners mention?",
            )
            WorkspaceMode.STUDENT -> listOf(
                "What primary papers anchor the consensus on $title?",
                "Which counterarguments remain unresolved?",
            )
            WorkspaceMode.CREATOR -> listOf(
                "What chronological milestones shape $title?",
                "Which popular claims require direct fact-checking?",
            )
            WorkspaceMode.GENERAL -> listOf(
                "What are the established facts on $title?",
                "Where do credible sources disagree?",
                "What evidence is still missing?",
            )
        }
        dao.upsertProject(
            ProjectEntity(
                id = id,
                title = title,
                researchQuestion = question.trim(),
                mode = mode,
                freshnessThresholdMonths = preset.freshnessMonths,
                subQuestionsJson = UrlAndTextEngine.encodeStringList(subQs),
                recapConcludedJson = UrlAndTextEngine.encodeStringList(listOf("New space ready — share links or paste 2–3 sources.")),
                recapTopSourceIdsJson = UrlAndTextEngine.encodeStringList(emptyList()),
                recapOpenQuestionsJson = UrlAndTextEngine.encodeStringList(subQs.take(2)),
                recapUpdatedAt = now,
                createdAt = now,
                updatedAt = now,
            )
        )
        preset.defaultHeadings.forEachIndexed { idx, heading ->
            dao.upsertBriefSection(BriefSectionEntity(UrlAndTextEngine.newId("bs"), id, heading, idx, lockedByUser = false))
        }
        dao.upsertMatrix(
            ComparisonMatrixEntity(
                id = UrlAndTextEngine.newId("mat"),
                projectId = id,
                title = "Comparison Matrix",
                entitiesJson = json.encodeToString(listOf(MatrixEntityDto("e1", "Option A"), MatrixEntityDto("e2", "Option B"))),
                rowsJson = json.encodeToString(preset.defaultAttributes.mapIndexed { i, lbl -> MatrixRowDto("r$i", lbl, emptyMap()) }),
            )
        )
        id
    }

    /** Writes local source immediately before any network call so zero captures are ever lost */
    suspend fun captureSource(
        projectId: String,
        rawInput: String,
        titleOverride: String? = null,
        note: String? = null,
        mimeType: String? = null,
        localFilePath: String? = null,
    ): SourceEntity = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        val canonical = UrlAndTextEngine.canonicalizeUrl(rawInput)
        if (canonical != null) {
            val existing = dao.findSourceByCanonicalUrl(canonical)
            if (existing != null) return@withContext existing
        }

        val type = UrlAndTextEngine.inferSourceType(rawInput, mimeType)
        val isUrlOnly = canonical != null
        val srcId = UrlAndTextEngine.newId("src")
        val derivedTitle = titleOverride?.ifBlank { null } ?: if (canonical != null) {
            runCatching { URI(canonical).host.removePrefix("www.") }.getOrDefault(canonical.take(42))
        } else {
            val firstLine = rawInput.lineSequence().firstOrNull { it.isNotBlank() }?.trim().orEmpty()
            if (firstLine.length > 56) "${firstLine.take(56).substringBeforeLast(' ')}…" else firstLine.ifBlank { "Captured Source" }
        }

        val snapshotBytes = localFilePath?.let { File(it).takeIf(File::exists)?.length() } ?: rawInput.toByteArray().size.toLong()
        val source = SourceEntity(
            id = srcId,
            projectId = projectId,
            type = type,
            credibilityTier = UrlAndTextEngine.inferCredibility(canonical, derivedTitle, type),
            title = derivedTitle,
            author = null,
            canonicalUrl = canonical,
            publishedDate = if (isUrlOnly) null else now,
            addedAt = now,
            fetchStatus = if (isUrlOnly) FetchStatus.QUEUED_OFFLINE else FetchStatus.OFFLINE_READY,
            fetchErrorReason = if (isUrlOnly) "Queued for background fetch when online." else null,
            localSnapshotPath = localFilePath,
            thumbnailPath = null,
            cachedSizeBytes = snapshotBytes,
            readProgress = 0f,
            lastScrollPassageId = null,
            lastScrollOffsetPx = 0,
            contentHash = rawInput.hashCode().toString(),
            themeGroup = when (type) {
                SourceType.YOUTUBE -> "Video Transcripts"
                SourceType.TEXT_SNIPPET -> "Quick Notes"
                SourceType.PDF -> "Documents"
                SourceType.IMAGE_OCR -> "Screenshots (OCR)"
                else -> "Captured Sources"
            },
        )
        dao.upsertSource(source)

        val bodyText = if (isUrlOnly) {
            "Saved offline from $canonical. Full article text will download automatically when connected, or tap \"Paste Article Text\" below to anchor citations right away."
        } else {
            rawInput
        }
        val passages = UrlAndTextEngine.parseIntoPassages(srcId, bodyText).mapIndexed { i, p ->
            if (i == 0 && !note.isNullOrBlank()) p.copy(userNote = note, isStarred = true) else p
        }
        dao.upsertPassages(passages)

        if (isUrlOnly) {
            dao.upsertSyncTask(
                SyncTaskEntity(
                    id = UrlAndTextEngine.newId("task"),
                    sourceId = srcId,
                    projectId = projectId,
                    taskType = TaskType.FETCH_URL,
                    status = TaskStatus.PENDING,
                    attempts = 0,
                    lastError = null,
                    createdAt = now,
                )
            )
            enqueueFetchWorker(srcId)
        } else {
            val sections = dao.getBriefSections(projectId)
            val diffs = UrlAndTextEngine.buildDiffsForNewSource(source, passages, sections)
            dao.upsertPendingDiffs(diffs)
        }

        source
    }

    private fun enqueueFetchWorker(sourceId: String) {
        val constraints = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
        val req = OneTimeWorkRequestBuilder<CaptureWorker>()
            .setConstraints(constraints)
            .setInputData(workDataOf(CaptureWorker.KEY_SOURCE_ID to sourceId))
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork("fetch-$sourceId", ExistingWorkPolicy.REPLACE, req)
    }

    suspend fun replaceSourceText(sourceId: String, pastedText: String) = withContext(Dispatchers.IO) {
        val src = dao.getSourceById(sourceId) ?: return@withContext
        dao.deletePassagesForSource(sourceId)
        val passages = UrlAndTextEngine.parseIntoPassages(sourceId, pastedText)
        dao.upsertPassages(passages)
        val updated = src.copy(
            fetchStatus = FetchStatus.OFFLINE_READY,
            fetchErrorReason = null,
            cachedSizeBytes = pastedText.toByteArray().size.toLong(),
        )
        dao.upsertSource(updated)
        val sections = dao.getBriefSections(src.projectId)
        dao.upsertPendingDiffs(UrlAndTextEngine.buildDiffsForNewSource(updated, passages, sections))
    }

    suspend fun moveSourceToProject(sourceId: String, targetProjectId: String) = dao.moveSourceToProject(sourceId, targetProjectId)
    suspend fun toggleSourceFlag(sourceId: String, flagged: Boolean) = dao.updateSourceFlag(sourceId, flagged)
    suspend fun saveReadState(sourceId: String, progress: Float, passageId: String?, offsetPx: Int) =
        dao.updateReadState(sourceId, progress, passageId, offsetPx)
    suspend fun togglePassageStar(passageId: String, starred: Boolean) = dao.updatePassageStar(passageId, starred)
    suspend fun updatePassageNote(passageId: String, note: String) = dao.updatePassageNote(passageId, note.ifBlank { null })

    suspend fun addBlockToBrief(projectId: String, sectionId: String?, text: String, citationIds: List<String>) = withContext(Dispatchers.IO) {
        val sections = dao.getBriefSections(projectId)
        val target = (sectionId?.let { id -> sections.find { it.id == id } })
            ?: sections.firstOrNull { !it.lockedByUser }
            ?: sections.firstOrNull()
            ?: return@withContext
        val existing = dao.getBriefBlocksForSection(target.id)
        val validIds = dao.getPassagesForProject(projectId).map { it.id }.toSet()
        val (verified, status) = UrlAndTextEngine.verifyCitations(citationIds, validIds)
        dao.upsertBriefBlock(
            BriefBlockEntity(
                id = UrlAndTextEngine.newId("blk"),
                sectionId = target.id,
                sortOrder = existing.size,
                text = text.trim(),
                supportStatus = status,
                citationIdsJson = UrlAndTextEngine.encodeStringList(verified),
                lockedByUser = false,
            )
        )
    }

    suspend fun updateBlockText(block: BriefBlockEntity, newText: String) =
        dao.upsertBriefBlock(block.copy(text = newText.trim(), lockedByUser = true))

    suspend fun toggleBlockLock(block: BriefBlockEntity) =
        dao.upsertBriefBlock(block.copy(lockedByUser = !block.lockedByUser))

    suspend fun toggleSectionLock(section: BriefSectionEntity) =
        dao.upsertBriefSection(section.copy(lockedByUser = !section.lockedByUser))

    suspend fun deleteBlock(blockId: String) = dao.deleteBriefBlock(blockId)

    private suspend fun saveBriefSnapshot(projectId: String, reason: String) {
        val sections = dao.getBriefSections(projectId)
        val dtoSections = sections.map { s ->
            val blks = dao.getBriefBlocksForSection(s.id).map { b ->
                SnapshotBlockDto(b.id, b.sectionId, b.sortOrder, b.text, b.supportStatus, b.citationIdsJson, b.lockedByUser)
            }
            SnapshotSectionDto(s.id, s.projectId, s.heading, s.sortOrder, s.lockedByUser, blks)
        }
        dao.upsertSnapshot(
            BriefSnapshotEntity(
                id = UrlAndTextEngine.newId("snap"),
                projectId = projectId,
                serializedBriefJson = json.encodeToString(SnapshotPayloadDto(dtoSections)),
                createdAt = System.currentTimeMillis(),
                reasonLabel = reason,
            )
        )
    }

    suspend fun resolvePendingDiff(diffId: String, accept: Boolean) = withContext(Dispatchers.IO) {
        val diff = dao.getPendingDiffById(diffId) ?: return@withContext
        if (accept) {
            val sections = dao.getBriefSections(diff.projectId)
            val target = sections.find { it.id == diff.sectionId }
            if (target != null && !target.lockedByUser) {
                saveBriefSnapshot(diff.projectId, "Before merging update")
                val validIds = dao.getPassagesForProject(diff.projectId).map { it.id }.toSet()
                val (verified, status) = UrlAndTextEngine.verifyCitations(
                    UrlAndTextEngine.decodeStringList(diff.citationIdsJson),
                    validIds,
                )
                val existing = dao.getBriefBlocksForSection(target.id)
                dao.upsertBriefBlock(
                    BriefBlockEntity(
                        id = UrlAndTextEngine.newId("blk"),
                        sectionId = target.id,
                        sortOrder = existing.size,
                        text = diff.afterText,
                        supportStatus = status,
                        citationIdsJson = UrlAndTextEngine.encodeStringList(verified),
                        lockedByUser = false,
                    )
                )
            }
        }
        dao.upsertPendingDiff(diff.copy(status = if (accept) DiffStatus.ACCEPTED else DiffStatus.REJECTED))
    }

    suspend fun acceptAllPendingDiffs(projectId: String) = withContext(Dispatchers.IO) {
        val pending = dao.getPendingDiffs(projectId)
        if (pending.isEmpty()) return@withContext
        saveBriefSnapshot(projectId, "Before merging ${pending.size} updates")
        val validIds = dao.getPassagesForProject(projectId).map { it.id }.toSet()
        val sections = dao.getBriefSections(projectId).associateBy { it.id }
        pending.forEach { diff ->
            val target = sections[diff.sectionId]
            if (target != null && !target.lockedByUser) {
                val (verified, status) = UrlAndTextEngine.verifyCitations(
                    UrlAndTextEngine.decodeStringList(diff.citationIdsJson),
                    validIds,
                )
                val existing = dao.getBriefBlocksForSection(target.id)
                dao.upsertBriefBlock(
                    BriefBlockEntity(
                        id = UrlAndTextEngine.newId("blk"),
                        sectionId = target.id,
                        sortOrder = existing.size,
                        text = diff.afterText,
                        supportStatus = status,
                        citationIdsJson = UrlAndTextEngine.encodeStringList(verified),
                        lockedByUser = false,
                    )
                )
            }
            dao.upsertPendingDiff(diff.copy(status = DiffStatus.ACCEPTED))
        }
    }

    suspend fun undoLastBriefMerge(projectId: String): Boolean = withContext(Dispatchers.IO) {
        val snap = dao.getLatestSnapshot(projectId) ?: return@withContext false
        val payload = runCatching { json.decodeFromString<SnapshotPayloadDto>(snap.serializedBriefJson) }.getOrNull()
            ?: return@withContext false
        dao.deleteBriefSectionsForProject(projectId)
        dao.upsertBriefSections(payload.sections.map { BriefSectionEntity(it.id, it.projectId, it.heading, it.sortOrder, it.lockedByUser) })
        dao.upsertBriefBlocks(
            payload.sections.flatMap { s ->
                s.blocks.map { BriefBlockEntity(it.id, it.sectionId, it.sortOrder, it.text, it.supportStatus, it.citationIdsJson, it.lockedByUser) }
            }
        )
        dao.deleteSnapshot(snap.id)
        true
    }

    suspend fun resolveConflict(id: String, res: ConflictResolution) = dao.updateConflictResolution(id, res)
    suspend fun dismissBlindSpot(id: String) = dao.dismissBlindSpot(id)

    suspend fun askSources(projectId: String, question: String, allowGeneral: Boolean) = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        dao.upsertChatMessage(
            ChatMessageEntity(
                UrlAndTextEngine.newId("msg"), projectId, isUser = true, question.trim(),
                UrlAndTextEngine.encodeStringList(emptyList()), SupportStatus.SUPPORTED, false, now,
            )
        )
        val sourcesMap = dao.getSourcesForProject(projectId).associateBy { it.id }
        val passages = dao.getPassagesForProject(projectId)
        val reply = UrlAndTextEngine.answerLocally(question, sourcesMap, passages, allowGeneral)
        dao.upsertChatMessage(
            ChatMessageEntity(
                UrlAndTextEngine.newId("msg"), projectId, isUser = false, reply.text,
                UrlAndTextEngine.encodeStringList(reply.citationIds), reply.status, reply.usedGeneral, now + 1,
            )
        )
    }

    suspend fun toggleMatrixBest(projectId: String, rowId: String, entityId: String) = withContext(Dispatchers.IO) {
        val matrix = dao.getMatrix(projectId) ?: return@withContext
        val rows = runCatching { json.decodeFromString<List<MatrixRowDto>>(matrix.rowsJson) }.getOrDefault(emptyList())
        val nextRows = rows.map { row ->
            if (row.id != rowId) row else row.copy(
                cells = row.cells.mapValues { (eid, cell) ->
                    cell.copy(isBest = if (eid == entityId) !cell.isBest else false)
                }
            )
        }
        dao.upsertMatrix(matrix.copy(rowsJson = json.encodeToString(nextRows)))
    }

    suspend fun importJsonBackup(rawJson: String): String? = withContext(Dispatchers.IO) {
        val payload = ExportEngine.parseBackupJson(rawJson) ?: return@withContext null
        dao.upsertProject(payload.project)
        dao.upsertSources(payload.sources)
        dao.upsertPassages(payload.passages)
        dao.upsertBriefSections(payload.sections)
        dao.upsertBriefBlocks(payload.blocks)
        payload.project.id
    }

    // ---- Online Internet Search + Permanent Room Offline Vault ----
    fun observeCachedSearches(): Flow<List<CachedSearchEntity>> = dao.observeCachedSearches()

    fun isNetworkAvailable(): Boolean = OnlineSearchEngine.isNetworkAvailable(context)

    data class SearchOutcome(
        val results: List<OnlineSearchResultDto>,
        val providerSummary: String,
        val fromExactCache: Boolean,
        val fromFuzzyVault: Boolean,
        val searchedAtMs: Long?,
        val unavailableProviders: List<String>,
    )

    suspend fun searchInternetWithCache(query: String, forceLive: Boolean): SearchOutcome = withContext(Dispatchers.IO) {
        val cleaned = query.trim()
        val norm = OnlineSearchEngine.normalizeQuery(cleaned)
        if (norm.isBlank()) {
            return@withContext SearchOutcome(emptyList(), "", false, false, null, emptyList())
        }
        val now = System.currentTimeMillis()
        val cached = dao.getCachedSearch(norm)
        if (cached != null && !forceLive) {
            dao.upsertCachedSearch(cached.copy(lastOpenedAt = now))
            return@withContext SearchOutcome(
                results = OnlineSearchEngine.decodeResults(cached.resultsJson),
                providerSummary = cached.providerSummary,
                fromExactCache = true,
                fromFuzzyVault = false,
                searchedAtMs = cached.searchedAt,
                unavailableProviders = emptyList(),
            )
        }

        if (!isNetworkAvailable()) {
            val allCached = dao.getAllCachedSearches()
            val fuzzy = OnlineSearchEngine.fuzzySearchVault(cleaned, allCached)
            return@withContext SearchOutcome(
                results = fuzzy,
                providerSummary = if (fuzzy.isNotEmpty()) "${fuzzy.size} match(es) from saved offline searches"
                else "Offline — connect once to cache this query.",
                fromExactCache = false,
                fromFuzzyVault = true,
                searchedAtMs = allCached.firstOrNull()?.searchedAt,
                unavailableProviders = emptyList(),
            )
        }

        val live = OnlineSearchEngine.searchLiveInternet(okHttp, cleaned)
        if (live.results.isNotEmpty()) {
            dao.upsertCachedSearch(
                CachedSearchEntity(
                    normalizedQuery = norm,
                    displayQuery = cleaned,
                    resultsJson = OnlineSearchEngine.encodeResults(live.results),
                    providerSummary = live.providerSummary,
                    resultCount = live.results.size,
                    searchedAt = now,
                    lastOpenedAt = now,
                )
            )
            return@withContext SearchOutcome(
                results = live.results,
                providerSummary = live.providerSummary,
                fromExactCache = false,
                fromFuzzyVault = false,
                searchedAtMs = now,
                unavailableProviders = live.unavailableProviders,
            )
        }

        // Fall back to fuzzy vault if live providers failed or were rate-limited
        val fuzzy = OnlineSearchEngine.fuzzySearchVault(cleaned, dao.getAllCachedSearches())
        SearchOutcome(
            results = fuzzy,
            providerSummary = if (fuzzy.isNotEmpty()) "Live search unreachable — showing cached matches"
            else "No live hits (${live.unavailableProviders.joinToString(", ").ifBlank { "empty" }})",
            fromExactCache = false,
            fromFuzzyVault = fuzzy.isNotEmpty(),
            searchedAtMs = cached?.searchedAt,
            unavailableProviders = live.unavailableProviders,
        )
    }

    suspend fun touchCachedSearch(entity: CachedSearchEntity) = withContext(Dispatchers.IO) {
        dao.upsertCachedSearch(entity.copy(lastOpenedAt = System.currentTimeMillis()))
    }

    suspend fun deleteCachedSearch(normalizedQuery: String) = withContext(Dispatchers.IO) {
        dao.deleteCachedSearch(normalizedQuery)
    }

    suspend fun saveOnlineResultOffline(projectId: String, result: OnlineSearchResultDto): SourceEntity = withContext(Dispatchers.IO) {
        val canonical = UrlAndTextEngine.canonicalizeUrl(result.url) ?: result.url
        dao.findSourceByCanonicalUrl(canonical)?.let { return@withContext it }

        val fullText = when {
            !result.fullText.isNullOrBlank() && result.fullText.length > 80 -> result.fullText
            result.provider == SearchProviderType.WIKIPEDIA && isNetworkAvailable() ->
                OnlineSearchEngine.fetchWikipediaExtract(okHttp, result.title) ?: result.snippet
            else -> null
        }

        if (fullText != null) {
            val now = System.currentTimeMillis()
            val srcId = UrlAndTextEngine.newId("src")
            val source = SourceEntity(
                id = srcId,
                projectId = projectId,
                type = SourceType.ARTICLE,
                credibilityTier = result.credibilityTier,
                title = result.title,
                author = result.author,
                canonicalUrl = canonical,
                publishedDate = result.publishedDateMs,
                addedAt = now,
                fetchStatus = FetchStatus.OFFLINE_READY,
                fetchErrorReason = null,
                localSnapshotPath = null,
                thumbnailPath = null,
                cachedSizeBytes = fullText.toByteArray().size.toLong(),
                readProgress = 0f,
                lastScrollPassageId = null,
                lastScrollOffsetPx = 0,
                contentHash = fullText.hashCode().toString(),
                themeGroup = when (result.provider) {
                    SearchProviderType.OPENALEX -> "Scholarly Papers"
                    SearchProviderType.WIKIPEDIA -> "Reference"
                    else -> "Web Research"
                },
            )
            dao.upsertSource(source)
            val passages = UrlAndTextEngine.parseIntoPassages(srcId, fullText)
            dao.upsertPassages(passages)
            val sections = dao.getBriefSections(projectId)
            dao.upsertPendingDiffs(UrlAndTextEngine.buildDiffsForNewSource(source, passages, sections))
            return@withContext source
        }

        // For arbitrary web articles, save immediately offline & enqueue CaptureWorker for full readability download
        captureSource(
            projectId = projectId,
            rawInput = canonical,
            titleOverride = result.title,
            note = result.snippet,
        )
    }
}
