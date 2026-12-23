package com.threadmark.app.data.local

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey
import androidx.room.TypeConverter
import kotlinx.serialization.Serializable

@Serializable
enum class WorkspaceMode { GENERAL, STUDENT, BUYER, CREATOR }

@Serializable
enum class SourceType { ARTICLE, PDF, YOUTUBE, IMAGE_OCR, VOICE_NOTE, TEXT_SNIPPET }

@Serializable
enum class CredibilityTier { PRIMARY, OFFICIAL_DOCS, NEWS, COMMUNITY, COMMERCIAL, UNKNOWN }

@Serializable
enum class FetchStatus { SAVING, QUEUED_OFFLINE, OFFLINE_READY, NEEDS_MANUAL_PASTE, FAILED }

@Serializable
enum class SupportStatus { SUPPORTED, INFERRED, NEEDS_SOURCE }

@Serializable
enum class DiffAction { ADD, UPDATE, CONFLICT_FLAG }

@Serializable
enum class DiffStatus { PENDING, ACCEPTED, REJECTED }

@Serializable
enum class ConflictResolution { UNRESOLVED, PREFER_A, PREFER_B, KEEP_BOTH, DISMISSED }

@Serializable
enum class BlindSpotCategory { MISSING_ANGLE, SINGLE_SOURCE, OUTDATED, UNANSWERED_QUESTION }

@Serializable
enum class TaskType { FETCH_URL, PARSE_PDF, RUN_OCR, TRANSCRIBE_AUDIO, ANALYZE_CONFLICTS, GENERATE_DIFF }

@Serializable
enum class TaskStatus { PENDING, RUNNING, DONE, RETRY_WAIT, FAILED }

@Serializable
enum class ReaderTheme { PAPER, SEPIA, DARK }

@Serializable
enum class AppThemeMode { SYSTEM, LIGHT, DARK }

@Serializable
@Entity(tableName = "projects")
data class ProjectEntity(
    @PrimaryKey val id: String,
    val title: String,
    val researchQuestion: String,
    val mode: WorkspaceMode,
    val freshnessThresholdMonths: Int,
    val subQuestionsJson: String,
    val recapConcludedJson: String,
    val recapTopSourceIdsJson: String,
    val recapOpenQuestionsJson: String,
    val recapUpdatedAt: Long,
    val createdAt: Long,
    val updatedAt: Long,
    val isInbox: Boolean = false,
)

@Serializable
@Entity(
    tableName = "sources",
    foreignKeys = [
        ForeignKey(
            entity = ProjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["projectId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index("projectId"), Index("canonicalUrl")],
)
data class SourceEntity(
    @PrimaryKey val id: String,
    val projectId: String,
    val type: SourceType,
    val credibilityTier: CredibilityTier,
    val title: String,
    val author: String?,
    val canonicalUrl: String?,
    val publishedDate: Long?,
    val addedAt: Long,
    val fetchStatus: FetchStatus,
    val fetchErrorReason: String?,
    val localSnapshotPath: String?,
    val thumbnailPath: String?,
    val cachedSizeBytes: Long,
    val readProgress: Float,
    val lastScrollPassageId: String?,
    val lastScrollOffsetPx: Int,
    val contentHash: String?,
    val themeGroup: String?,
    val isFlagged: Boolean = false,
)

@Serializable
@Entity(
    tableName = "passages",
    foreignKeys = [
        ForeignKey(
            entity = SourceEntity::class,
            parentColumns = ["id"],
            childColumns = ["sourceId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index("sourceId")],
)
data class PassageEntity(
    @PrimaryKey val id: String,
    val sourceId: String,
    val orderIndex: Int,
    val text: String,
    val startOffset: Int,
    val endOffset: Int,
    val pageNumber: Int?,
    val timestampMs: Long?,
    val ocrConfidence: Float?,
    val isStarred: Boolean,
    val highlightColorKey: String?,
    val userNote: String?,
    val themeTag: String?,
)

@Serializable
@Entity(
    tableName = "brief_sections",
    foreignKeys = [
        ForeignKey(
            entity = ProjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["projectId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index("projectId")],
)
data class BriefSectionEntity(
    @PrimaryKey val id: String,
    val projectId: String,
    val heading: String,
    val sortOrder: Int,
    val lockedByUser: Boolean,
)

@Serializable
@Entity(
    tableName = "brief_blocks",
    foreignKeys = [
        ForeignKey(
            entity = BriefSectionEntity::class,
            parentColumns = ["id"],
            childColumns = ["sectionId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index("sectionId")],
)
data class BriefBlockEntity(
    @PrimaryKey val id: String,
    val sectionId: String,
    val sortOrder: Int,
    val text: String,
    val supportStatus: SupportStatus,
    val citationIdsJson: String,
    val lockedByUser: Boolean,
)

@Entity(
    tableName = "pending_brief_diffs",
    foreignKeys = [
        ForeignKey(
            entity = ProjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["projectId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index("projectId")],
)
data class PendingBriefDiffEntity(
    @PrimaryKey val id: String,
    val projectId: String,
    val sectionId: String,
    val targetBlockId: String?,
    val triggerSourceId: String,
    val action: DiffAction,
    val beforeText: String?,
    val afterText: String,
    val citationIdsJson: String,
    val status: DiffStatus,
)

@Entity(
    tableName = "brief_snapshots",
    foreignKeys = [
        ForeignKey(
            entity = ProjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["projectId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index("projectId")],
)
data class BriefSnapshotEntity(
    @PrimaryKey val id: String,
    val projectId: String,
    val serializedBriefJson: String,
    val createdAt: Long,
    val reasonLabel: String,
)

@Entity(
    tableName = "contradictions",
    foreignKeys = [
        ForeignKey(
            entity = ProjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["projectId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index("projectId")],
)
data class ContradictionEntity(
    @PrimaryKey val id: String,
    val projectId: String,
    val topic: String,
    val sourceAId: String,
    val passageAId: String,
    val claimASummary: String,
    val sourceBId: String,
    val passageBId: String,
    val claimBSummary: String,
    val likelyReason: String,
    val resolution: ConflictResolution,
)

@Entity(
    tableName = "blind_spots",
    foreignKeys = [
        ForeignKey(
            entity = ProjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["projectId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index("projectId")],
)
data class BlindSpotEntity(
    @PrimaryKey val id: String,
    val projectId: String,
    val category: BlindSpotCategory,
    val title: String,
    val description: String,
    val suggestedQuery: String,
    val relatedSourceId: String?,
    val dismissed: Boolean,
)

@Entity(
    tableName = "comparison_matrices",
    foreignKeys = [
        ForeignKey(
            entity = ProjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["projectId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index("projectId")],
)
data class ComparisonMatrixEntity(
    @PrimaryKey val id: String,
    val projectId: String,
    val title: String,
    val entitiesJson: String,
    val rowsJson: String,
)

@Entity(
    tableName = "chat_messages",
    foreignKeys = [
        ForeignKey(
            entity = ProjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["projectId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index("projectId")],
)
data class ChatMessageEntity(
    @PrimaryKey val id: String,
    val projectId: String,
    val isUser: Boolean,
    val content: String,
    val citationIdsJson: String,
    val supportStatus: SupportStatus,
    val usedGeneralKnowledge: Boolean,
    val createdAt: Long,
)

@Entity(tableName = "sync_tasks", indices = [Index("sourceId"), Index("projectId")])
data class SyncTaskEntity(
    @PrimaryKey val id: String,
    val sourceId: String?,
    val projectId: String,
    val taskType: TaskType,
    val status: TaskStatus,
    val attempts: Int,
    val lastError: String?,
    val createdAt: Long,
)

class EnumConverters {
    @TypeConverter fun fromWorkspaceMode(v: WorkspaceMode): String = v.name
    @TypeConverter fun toWorkspaceMode(v: String): WorkspaceMode = WorkspaceMode.valueOf(v)
    @TypeConverter fun fromSourceType(v: SourceType): String = v.name
    @TypeConverter fun toSourceType(v: String): SourceType = SourceType.valueOf(v)
    @TypeConverter fun fromCredibility(v: CredibilityTier): String = v.name
    @TypeConverter fun toCredibility(v: String): CredibilityTier = CredibilityTier.valueOf(v)
    @TypeConverter fun fromFetchStatus(v: FetchStatus): String = v.name
    @TypeConverter fun toFetchStatus(v: String): FetchStatus = FetchStatus.valueOf(v)
    @TypeConverter fun fromSupportStatus(v: SupportStatus): String = v.name
    @TypeConverter fun toSupportStatus(v: String): SupportStatus = SupportStatus.valueOf(v)
    @TypeConverter fun fromDiffAction(v: DiffAction): String = v.name
    @TypeConverter fun toDiffAction(v: String): DiffAction = DiffAction.valueOf(v)
    @TypeConverter fun fromDiffStatus(v: DiffStatus): String = v.name
    @TypeConverter fun toDiffStatus(v: String): DiffStatus = DiffStatus.valueOf(v)
    @TypeConverter fun fromConflictRes(v: ConflictResolution): String = v.name
    @TypeConverter fun toConflictRes(v: String): ConflictResolution = ConflictResolution.valueOf(v)
    @TypeConverter fun fromBlindSpotCat(v: BlindSpotCategory): String = v.name
    @TypeConverter fun toBlindSpotCat(v: String): BlindSpotCategory = BlindSpotCategory.valueOf(v)
    @TypeConverter fun fromTaskType(v: TaskType): String = v.name
    @TypeConverter fun toTaskType(v: String): TaskType = TaskType.valueOf(v)
    @TypeConverter fun fromTaskStatus(v: TaskStatus): String = v.name
    @TypeConverter fun toTaskStatus(v: String): TaskStatus = TaskStatus.valueOf(v)
}

@Serializable
data class MatrixEntityDto(val id: String, val name: String)

@Serializable
data class MatrixCellDto(
    val value: String,
    val citationIds: List<String> = emptyList(),
    val isBest: Boolean = false,
)

@Serializable
data class MatrixRowDto(
    val id: String,
    val label: String,
    val cells: Map<String, MatrixCellDto> = emptyMap(),
)

@Serializable
data class SnapshotPayloadDto(
    val sections: List<SnapshotSectionDto>,
)

@Serializable
data class SnapshotSectionDto(
    val id: String,
    val projectId: String,
    val heading: String,
    val sortOrder: Int,
    val lockedByUser: Boolean,
    val blocks: List<SnapshotBlockDto>,
)

@Serializable
data class SnapshotBlockDto(
    val id: String,
    val sectionId: String,
    val sortOrder: Int,
    val text: String,
    val supportStatus: SupportStatus,
    val citationIdsJson: String,
    val lockedByUser: Boolean,
)

@Serializable
enum class SearchProviderType { WEB, WIKIPEDIA, OPENALEX, HACKERNEWS }

@Serializable
data class OnlineSearchResultDto(
    val id: String,
    val title: String,
    val url: String,
    val snippet: String,
    val fullText: String? = null,
    val provider: SearchProviderType,
    val domain: String,
    val credibilityTier: CredibilityTier,
    val publishedDateMs: Long? = null,
    val author: String? = null,
)

@Serializable
@Entity(tableName = "cached_searches")
data class CachedSearchEntity(
    @PrimaryKey val normalizedQuery: String,
    val displayQuery: String,
    val resultsJson: String,
    val providerSummary: String,
    val resultCount: Int,
    val searchedAt: Long,
    val lastOpenedAt: Long,
)
