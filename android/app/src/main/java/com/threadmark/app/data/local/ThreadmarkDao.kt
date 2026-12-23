package com.threadmark.app.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.RawQuery
import androidx.sqlite.db.SupportSQLiteQuery
import kotlinx.coroutines.flow.Flow

data class SearchHitRow(
    val passageId: String,
    val sourceId: String,
    val projectId: String,
    val sourceTitle: String,
    val text: String,
    val timestampMs: Long?,
)

@Dao
interface ThreadmarkDao {

    // Projects
    @Query("SELECT * FROM projects ORDER BY isInbox ASC, updatedAt DESC")
    fun observeProjects(): Flow<List<ProjectEntity>>

    @Query("SELECT * FROM projects WHERE id = :id LIMIT 1")
    suspend fun getProjectById(id: String): ProjectEntity?

    @Query("SELECT COUNT(*) FROM projects")
    suspend fun countProjects(): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertProject(project: ProjectEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertProjects(projects: List<ProjectEntity>)

    // Sources
    @Query("SELECT * FROM sources WHERE projectId = :projectId ORDER BY addedAt DESC")
    fun observeSources(projectId: String): Flow<List<SourceEntity>>

    @Query("SELECT * FROM sources ORDER BY addedAt DESC")
    fun observeAllSources(): Flow<List<SourceEntity>>

    @Query("SELECT * FROM sources WHERE id = :id LIMIT 1")
    suspend fun getSourceById(id: String): SourceEntity?

    @Query("SELECT * FROM sources WHERE projectId = :projectId")
    suspend fun getSourcesForProject(projectId: String): List<SourceEntity>

    @Query("SELECT * FROM sources WHERE canonicalUrl = :url LIMIT 1")
    suspend fun findSourceByCanonicalUrl(url: String): SourceEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSource(source: SourceEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSources(sources: List<SourceEntity>)

    @Query("UPDATE sources SET readProgress = :progress, lastScrollPassageId = :passageId, lastScrollOffsetPx = :offsetPx WHERE id = :sourceId")
    suspend fun updateReadState(sourceId: String, progress: Float, passageId: String?, offsetPx: Int)

    @Query("UPDATE sources SET isFlagged = :flagged WHERE id = :sourceId")
    suspend fun updateSourceFlag(sourceId: String, flagged: Boolean)

    @Query("UPDATE sources SET projectId = :targetProjectId WHERE id = :sourceId")
    suspend fun moveSourceToProject(sourceId: String, targetProjectId: String)

    @Query("DELETE FROM passages WHERE sourceId = :sourceId")
    suspend fun deletePassagesForSource(sourceId: String)

    // Passages
    @Query("SELECT * FROM passages WHERE sourceId = :sourceId ORDER BY orderIndex ASC")
    fun observePassagesForSource(sourceId: String): Flow<List<PassageEntity>>

    @Query(
        """
        SELECT p.* FROM passages p
        INNER JOIN sources s ON s.id = p.sourceId
        WHERE s.projectId = :projectId
        ORDER BY s.addedAt DESC, p.orderIndex ASC
        """
    )
    fun observePassagesForProject(projectId: String): Flow<List<PassageEntity>>

    @Query(
        """
        SELECT p.* FROM passages p
        INNER JOIN sources s ON s.id = p.sourceId
        WHERE s.projectId = :projectId
        """
    )
    suspend fun getPassagesForProject(projectId: String): List<PassageEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertPassage(passage: PassageEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertPassages(passages: List<PassageEntity>)

    @Query("UPDATE passages SET isStarred = :starred WHERE id = :passageId")
    suspend fun updatePassageStar(passageId: String, starred: Boolean)

    @Query("UPDATE passages SET userNote = :note WHERE id = :passageId")
    suspend fun updatePassageNote(passageId: String, note: String?)

    // Global offline search (LIKE fallback + FTS5 via RawQuery)
    @Query(
        """
        SELECT p.id AS passageId, p.sourceId AS sourceId, s.projectId AS projectId,
               s.title AS sourceTitle, p.text AS text, p.timestampMs AS timestampMs
        FROM passages p
        INNER JOIN sources s ON s.id = p.sourceId
        WHERE p.text LIKE '%' || :query || '%' OR s.title LIKE '%' || :query || '%' OR COALESCE(p.userNote, '') LIKE '%' || :query || '%'
        LIMIT 40
        """
    )
    suspend fun searchLike(query: String): List<SearchHitRow>

    @RawQuery
    suspend fun searchFtsRaw(query: SupportSQLiteQuery): List<SearchHitRow>

    // Brief sections & blocks
    @Query("SELECT * FROM brief_sections WHERE projectId = :projectId ORDER BY sortOrder ASC")
    fun observeBriefSections(projectId: String): Flow<List<BriefSectionEntity>>

    @Query("SELECT * FROM brief_sections WHERE projectId = :projectId ORDER BY sortOrder ASC")
    suspend fun getBriefSections(projectId: String): List<BriefSectionEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertBriefSection(section: BriefSectionEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertBriefSections(sections: List<BriefSectionEntity>)

    @Query("DELETE FROM brief_sections WHERE projectId = :projectId")
    suspend fun deleteBriefSectionsForProject(projectId: String)

    @Query(
        """
        SELECT b.* FROM brief_blocks b
        INNER JOIN brief_sections s ON s.id = b.sectionId
        WHERE s.projectId = :projectId
        ORDER BY b.sortOrder ASC
        """
    )
    fun observeBriefBlocksForProject(projectId: String): Flow<List<BriefBlockEntity>>

    @Query("SELECT * FROM brief_blocks WHERE sectionId = :sectionId ORDER BY sortOrder ASC")
    suspend fun getBriefBlocksForSection(sectionId: String): List<BriefBlockEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertBriefBlock(block: BriefBlockEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertBriefBlocks(blocks: List<BriefBlockEntity>)

    @Query("DELETE FROM brief_blocks WHERE id = :blockId")
    suspend fun deleteBriefBlock(blockId: String)

    // Pending Diffs & Undo Snapshots
    @Query("SELECT * FROM pending_brief_diffs WHERE projectId = :projectId AND status = 'PENDING'")
    fun observePendingDiffs(projectId: String): Flow<List<PendingBriefDiffEntity>>

    @Query("SELECT * FROM pending_brief_diffs WHERE projectId = :projectId AND status = 'PENDING'")
    suspend fun getPendingDiffs(projectId: String): List<PendingBriefDiffEntity>

    @Query("SELECT * FROM pending_brief_diffs WHERE id = :id LIMIT 1")
    suspend fun getPendingDiffById(id: String): PendingBriefDiffEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertPendingDiff(diff: PendingBriefDiffEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertPendingDiffs(diffs: List<PendingBriefDiffEntity>)

    @Query("SELECT * FROM brief_snapshots WHERE projectId = :projectId ORDER BY createdAt DESC LIMIT 1")
    fun observeLatestSnapshot(projectId: String): Flow<BriefSnapshotEntity?>

    @Query("SELECT * FROM brief_snapshots WHERE projectId = :projectId ORDER BY createdAt DESC LIMIT 1")
    suspend fun getLatestSnapshot(projectId: String): BriefSnapshotEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSnapshot(snapshot: BriefSnapshotEntity)

    @Query("DELETE FROM brief_snapshots WHERE id = :id")
    suspend fun deleteSnapshot(id: String)

    // Contradictions & Blind Spots
    @Query("SELECT * FROM contradictions WHERE projectId = :projectId")
    fun observeContradictions(projectId: String): Flow<List<ContradictionEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertContradictions(items: List<ContradictionEntity>)

    @Query("UPDATE contradictions SET resolution = :resolution WHERE id = :id")
    suspend fun updateConflictResolution(id: String, resolution: ConflictResolution)

    @Query("SELECT * FROM blind_spots WHERE projectId = :projectId AND dismissed = 0")
    fun observeBlindSpots(projectId: String): Flow<List<BlindSpotEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertBlindSpots(items: List<BlindSpotEntity>)

    @Query("UPDATE blind_spots SET dismissed = 1 WHERE id = :id")
    suspend fun dismissBlindSpot(id: String)

    // Comparison Matrices
    @Query("SELECT * FROM comparison_matrices WHERE projectId = :projectId LIMIT 1")
    fun observeMatrix(projectId: String): Flow<ComparisonMatrixEntity?>

    @Query("SELECT * FROM comparison_matrices WHERE projectId = :projectId LIMIT 1")
    suspend fun getMatrix(projectId: String): ComparisonMatrixEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertMatrix(matrix: ComparisonMatrixEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertMatrices(matrices: List<ComparisonMatrixEntity>)

    // Chat
    @Query("SELECT * FROM chat_messages WHERE projectId = :projectId ORDER BY createdAt ASC")
    fun observeChatMessages(projectId: String): Flow<List<ChatMessageEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertChatMessage(message: ChatMessageEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertChatMessages(messages: List<ChatMessageEntity>)

    // Background Sync Tasks
    @Query("SELECT * FROM sync_tasks WHERE status IN ('PENDING', 'RETRY_WAIT') ORDER BY createdAt ASC")
    suspend fun getPendingTasks(): List<SyncTaskEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSyncTask(task: SyncTaskEntity)

    @Query("UPDATE sync_tasks SET status = :status, attempts = attempts + 1, lastError = :error WHERE id = :id")
    suspend fun updateTaskStatus(id: String, status: TaskStatus, error: String?)

    // Offline Vault of Online Internet Searches
    @Query("SELECT * FROM cached_searches ORDER BY lastOpenedAt DESC LIMIT 80")
    fun observeCachedSearches(): Flow<List<CachedSearchEntity>>

    @Query("SELECT * FROM cached_searches ORDER BY lastOpenedAt DESC LIMIT 80")
    suspend fun getAllCachedSearches(): List<CachedSearchEntity>

    @Query("SELECT * FROM cached_searches WHERE normalizedQuery = :normalizedQuery LIMIT 1")
    suspend fun getCachedSearch(normalizedQuery: String): CachedSearchEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertCachedSearch(entity: CachedSearchEntity)

    @Query("DELETE FROM cached_searches WHERE normalizedQuery = :normalizedQuery")
    suspend fun deleteCachedSearch(normalizedQuery: String)
}
