package com.threadmark.app.ui

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.threadmark.app.config.BrandConfig
import com.threadmark.app.data.local.AppThemeMode
import com.threadmark.app.data.local.BlindSpotEntity
import com.threadmark.app.data.local.BriefBlockEntity
import com.threadmark.app.data.local.BriefSectionEntity
import com.threadmark.app.data.local.BriefSnapshotEntity
import com.threadmark.app.data.local.CachedSearchEntity
import com.threadmark.app.data.local.ChatMessageEntity
import com.threadmark.app.data.local.ComparisonMatrixEntity
import com.threadmark.app.data.local.ConflictResolution
import com.threadmark.app.data.local.ContradictionEntity
import com.threadmark.app.data.local.OnlineSearchResultDto
import com.threadmark.app.data.local.PassageEntity
import com.threadmark.app.data.local.PendingBriefDiffEntity
import com.threadmark.app.data.local.ProjectEntity
import com.threadmark.app.data.local.ReaderTheme
import com.threadmark.app.data.local.SearchHitRow
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.data.local.WorkspaceMode
import com.threadmark.app.data.preferences.UserPrefs
import com.threadmark.app.data.preferences.UserSettings
import com.threadmark.app.data.repository.ResearchRepository
import com.threadmark.app.domain.OnlineSearchEngine
import com.threadmark.app.ui.screens.WebSearchMode
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

enum class WorkspaceTab { SOURCES, READER, BRIEF, CHAT, GAPS }

data class CitationJumpState(
    val sourceId: String,
    val passageId: String,
    val returnTab: WorkspaceTab,
    val nonce: Long = System.currentTimeMillis(),
)

@OptIn(ExperimentalCoroutinesApi::class)
class MainViewModel(
    private val savedStateHandle: SavedStateHandle,
    private val repo: ResearchRepository,
    private val prefs: UserPrefs,
) : ViewModel() {

    val activeProjectId: StateFlow<String?> = savedStateHandle.getStateFlow("active_project_id", null)
    val activeSourceId: StateFlow<String?> = savedStateHandle.getStateFlow("active_source_id", null)
    val activeTab: StateFlow<WorkspaceTab> = savedStateHandle
        .getStateFlow("active_tab", WorkspaceTab.BRIEF.name)
        .map { raw -> runCatching { WorkspaceTab.valueOf(raw) }.getOrDefault(WorkspaceTab.BRIEF) }
        .stateIn(viewModelScope, SharingStarted.Eagerly, WorkspaceTab.BRIEF)

    private val _jumpState = MutableStateFlow<CitationJumpState?>(null)
    val jumpState: StateFlow<CitationJumpState?> = _jumpState.asStateFlow()

    private val _peekPassageId = MutableStateFlow<String?>(null)
    val peekPassageId: StateFlow<String?> = _peekPassageId.asStateFlow()

    private val _searchQuery = MutableStateFlow("")
    val searchQuery: StateFlow<String> = _searchQuery.asStateFlow()

    private val _searchResults = MutableStateFlow<List<SearchHitRow>>(emptyList())
    val searchResults: StateFlow<List<SearchHitRow>> = _searchResults.asStateFlow()

    // Live internet search + permanent Room offline cache state
    private val _webSearchOpen = MutableStateFlow(false)
    val webSearchOpen: StateFlow<Boolean> = _webSearchOpen.asStateFlow()

    private val _webSearchQuery = MutableStateFlow("")
    val webSearchQuery: StateFlow<String> = _webSearchQuery.asStateFlow()

    private val _webSearchResults = MutableStateFlow<List<OnlineSearchResultDto>>(emptyList())
    val webSearchResults: StateFlow<List<OnlineSearchResultDto>> = _webSearchResults.asStateFlow()

    private val _webSearchStatus = MutableStateFlow("")
    val webSearchStatus: StateFlow<String> = _webSearchStatus.asStateFlow()

    private val _webSearchMode = MutableStateFlow(WebSearchMode.NONE)
    val webSearchMode: StateFlow<WebSearchMode> = _webSearchMode.asStateFlow()

    private val _webSearchSearchedAt = MutableStateFlow<Long?>(null)
    val webSearchSearchedAt: StateFlow<Long?> = _webSearchSearchedAt.asStateFlow()

    private val _webSearchLoading = MutableStateFlow(false)
    val webSearchLoading: StateFlow<Boolean> = _webSearchLoading.asStateFlow()

    private val _isOnline = MutableStateFlow(true)
    val isOnline: StateFlow<Boolean> = _isOnline.asStateFlow()

    val cachedSearches: StateFlow<List<CachedSearchEntity>> = repo.observeCachedSearches().stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList()
    )

    private val _toast = MutableSharedFlow<String>(extraBufferCapacity = 4)
    val toast = _toast.asSharedFlow()

    val settings: StateFlow<UserSettings> = prefs.settings.stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), UserSettings()
    )

    val projects: StateFlow<List<ProjectEntity>> = repo.observeProjects().stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList()
    )

    val allSources: StateFlow<List<SourceEntity>> = repo.observeAllSources().stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList()
    )

    val activeProject: StateFlow<ProjectEntity?> = combine(projects, activeProjectId) { list, id ->
        list.find { it.id == id }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val projectSources: StateFlow<List<SourceEntity>> = activeProjectId.flatMapLatest { id ->
        if (id == null) flowOf(emptyList()) else repo.observeSources(id)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val projectPassages: StateFlow<List<PassageEntity>> = activeProjectId.flatMapLatest { id ->
        if (id == null) flowOf(emptyList()) else repo.observePassagesForProject(id)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val briefSections: StateFlow<List<BriefSectionEntity>> = activeProjectId.flatMapLatest { id ->
        if (id == null) flowOf(emptyList()) else repo.observeBriefSections(id)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val briefBlocks: StateFlow<List<BriefBlockEntity>> = activeProjectId.flatMapLatest { id ->
        if (id == null) flowOf(emptyList()) else repo.observeBriefBlocks(id)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val pendingDiffs: StateFlow<List<PendingBriefDiffEntity>> = activeProjectId.flatMapLatest { id ->
        if (id == null) flowOf(emptyList()) else repo.observePendingDiffs(id)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val latestSnapshot: StateFlow<BriefSnapshotEntity?> = activeProjectId.flatMapLatest { id ->
        if (id == null) flowOf(null) else repo.observeLatestSnapshot(id)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val contradictions: StateFlow<List<ContradictionEntity>> = activeProjectId.flatMapLatest { id ->
        if (id == null) flowOf(emptyList()) else repo.observeContradictions(id)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val blindSpots: StateFlow<List<BlindSpotEntity>> = activeProjectId.flatMapLatest { id ->
        if (id == null) flowOf(emptyList()) else repo.observeBlindSpots(id)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val matrix: StateFlow<ComparisonMatrixEntity?> = activeProjectId.flatMapLatest { id ->
        if (id == null) flowOf(null) else repo.observeMatrix(id)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val chatMessages: StateFlow<List<ChatMessageEntity>> = activeProjectId.flatMapLatest { id ->
        if (id == null) flowOf(emptyList()) else repo.observeChat(id)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    init {
        viewModelScope.launch {
            repo.ensureSeeded()
            _isOnline.value = repo.isNetworkAvailable()
        }
    }

    fun openProject(projectId: String?) {
        savedStateHandle["active_project_id"] = projectId
        savedStateHandle["active_source_id"] = null
        savedStateHandle["active_tab"] = WorkspaceTab.BRIEF.name
        _jumpState.value = null
        viewModelScope.launch { prefs.setLastProjectId(projectId) }
    }

    fun selectTab(tab: WorkspaceTab) {
        savedStateHandle["active_tab"] = tab.name
    }

    fun selectSource(sourceId: String, switchToReader: Boolean = true) {
        savedStateHandle["active_source_id"] = sourceId
        if (switchToReader) savedStateHandle["active_tab"] = WorkspaceTab.READER.name
    }

    fun createProject(question: String, mode: WorkspaceMode) {
        viewModelScope.launch {
            val id = repo.createProject(question, mode)
            openProject(id)
            _toast.tryEmit("Created research project")
        }
    }

    fun captureSource(rawInput: String, title: String? = null, note: String? = null, mimeType: String? = null) {
        val pid = activeProjectId.value ?: return
        viewModelScope.launch {
            val src = repo.captureSource(pid, rawInput, title, note, mimeType)
            savedStateHandle["active_source_id"] = src.id
            _toast.tryEmit(
                if (src.fetchStatus.name == "QUEUED_OFFLINE") "Saved offline — queued for background fetch"
                else "Saved offline & ready for citations"
            )
        }
    }

    fun replaceSourceText(sourceId: String, text: String) {
        viewModelScope.launch {
            repo.replaceSourceText(sourceId, text)
            _toast.tryEmit("Text indexed — brief update suggested")
        }
    }

    fun moveInboxSource(sourceId: String, targetProjectId: String) {
        viewModelScope.launch {
            repo.moveSourceToProject(sourceId, targetProjectId)
            _toast.tryEmit("Moved source to project")
        }
    }

    fun toggleSourceFlag(sourceId: String, current: Boolean) {
        viewModelScope.launch { repo.toggleSourceFlag(sourceId, !current) }
    }

    fun saveReadState(sourceId: String, progress: Float, passageId: String?) {
        viewModelScope.launch { repo.saveReadState(sourceId, progress, passageId, 0) }
    }

    fun toggleStar(passage: PassageEntity) {
        viewModelScope.launch {
            repo.togglePassageStar(passage.id, !passage.isStarred)
            _toast.tryEmit(if (!passage.isStarred) "Saved to Evidence Bank" else "Removed highlight")
        }
    }

    fun savePassageNote(passageId: String, note: String) {
        viewModelScope.launch {
            repo.updatePassageNote(passageId, note)
            _toast.tryEmit("Note saved")
        }
    }

    fun peekCitation(passageId: String) {
        _peekPassageId.value = passageId
    }

    fun dismissPeek() {
        _peekPassageId.value = null
    }

    fun jumpToCitation(passageId: String, returnTab: WorkspaceTab = activeTab.value) {
        val passage = projectPassages.value.find { it.id == passageId } ?: return
        _peekPassageId.value = null
        savedStateHandle["active_source_id"] = passage.sourceId
        savedStateHandle["active_tab"] = WorkspaceTab.READER.name
        _jumpState.value = CitationJumpState(passage.sourceId, passage.id, returnTab)
    }

    fun returnFromCitationJump(): Boolean {
        val jump = _jumpState.value ?: return false
        savedStateHandle["active_tab"] = jump.returnTab.name
        _jumpState.value = null
        return true
    }

    fun sendToBrief(text: String, citationIds: List<String>, sectionId: String? = null) {
        val pid = activeProjectId.value ?: return
        viewModelScope.launch {
            repo.addBlockToBrief(pid, sectionId, text, citationIds)
            _toast.tryEmit("Added to Living Brief")
        }
    }

    fun updateBlock(block: BriefBlockEntity, text: String) {
        viewModelScope.launch {
            repo.updateBlockText(block, text)
            _toast.tryEmit("Claim saved & locked")
        }
    }

    fun toggleBlockLock(block: BriefBlockEntity) {
        viewModelScope.launch { repo.toggleBlockLock(block) }
    }

    fun toggleSectionLock(section: BriefSectionEntity) {
        viewModelScope.launch { repo.toggleSectionLock(section) }
    }

    fun deleteBlock(blockId: String) {
        viewModelScope.launch { repo.deleteBlock(blockId) }
    }

    fun resolveDiff(diffId: String, accept: Boolean) {
        viewModelScope.launch {
            repo.resolvePendingDiff(diffId, accept)
            _toast.tryEmit(if (accept) "Merged into Living Brief" else "Update rejected")
        }
    }

    fun acceptAllDiffs() {
        val pid = activeProjectId.value ?: return
        viewModelScope.launch {
            repo.acceptAllPendingDiffs(pid)
            _toast.tryEmit("All updates merged (Undo ready)")
        }
    }

    fun undoMerge() {
        val pid = activeProjectId.value ?: return
        viewModelScope.launch {
            if (repo.undoLastBriefMerge(pid)) _toast.tryEmit("Restored previous brief snapshot")
        }
    }

    fun ask(question: String, allowGeneral: Boolean) {
        val pid = activeProjectId.value ?: return
        viewModelScope.launch { repo.askSources(pid, question, allowGeneral) }
    }

    fun resolveConflict(id: String, res: ConflictResolution) {
        viewModelScope.launch {
            repo.resolveConflict(id, res)
            _toast.tryEmit("Conflict resolution saved")
        }
    }

    fun dismissBlindSpot(id: String) {
        viewModelScope.launch { repo.dismissBlindSpot(id) }
    }

    fun toggleMatrixBest(rowId: String, entityId: String) {
        val pid = activeProjectId.value ?: return
        viewModelScope.launch { repo.toggleMatrixBest(pid, rowId, entityId) }
    }

    fun updateSearch(query: String) {
        _searchQuery.value = query
        viewModelScope.launch {
            _searchResults.value = repo.searchOffline(query)
        }
    }

    fun openSearchHit(hit: SearchHitRow) {
        savedStateHandle["active_project_id"] = hit.projectId
        savedStateHandle["active_source_id"] = hit.sourceId
        savedStateHandle["active_tab"] = WorkspaceTab.READER.name
        _jumpState.value = CitationJumpState(hit.sourceId, hit.passageId, WorkspaceTab.SOURCES)
        _searchQuery.value = ""
        _searchResults.value = emptyList()
    }

    fun importBackup(json: String) {
        viewModelScope.launch {
            val id = repo.importJsonBackup(json)
            if (id != null) {
                openProject(id)
                _toast.tryEmit("Backup imported cleanly")
            } else {
                _toast.tryEmit("Could not read Threadmark JSON backup")
            }
        }
    }

    fun setAppTheme(mode: AppThemeMode) = viewModelScope.launch { prefs.setAppTheme(mode) }
    fun setReaderTheme(theme: ReaderTheme) = viewModelScope.launch { prefs.setReaderTheme(theme) }
    fun setReaderFontSerif(serif: Boolean) = viewModelScope.launch { prefs.setReaderFontSerif(serif) }
    fun setReaderFontSp(sp: Float) = viewModelScope.launch { prefs.setReaderFontSp(sp) }
    fun setKeepScreenOn(on: Boolean) = viewModelScope.launch { prefs.setKeepScreenOn(on) }
    fun setDynamicColors(on: Boolean) = viewModelScope.launch { prefs.setDynamicColors(on) }
    fun emitToast(msg: String) { _toast.tryEmit(msg) }

    fun openWebSearch(initialQuery: String = "") {
        _isOnline.value = repo.isNetworkAvailable()
        _webSearchOpen.value = true
        if (initialQuery.isNotBlank()) {
            _webSearchQuery.value = initialQuery
            runWebSearch(initialQuery, forceLive = false)
        }
    }

    fun closeWebSearch() {
        _webSearchOpen.value = false
    }

    fun updateWebSearchQuery(q: String) {
        _webSearchQuery.value = q
    }

    fun runWebSearch(rawQuery: String, forceLive: Boolean) {
        val q = rawQuery.trim()
        if (q.isBlank()) return
        _webSearchQuery.value = q
        _isOnline.value = repo.isNetworkAvailable()
        _webSearchLoading.value = true
        viewModelScope.launch {
            try {
                val out = repo.searchInternetWithCache(q, forceLive)
                _webSearchResults.value = out.results
                _webSearchStatus.value = out.providerSummary +
                    if (out.unavailableProviders.isNotEmpty()) " (unavailable: ${out.unavailableProviders.joinToString(", ")})" else ""
                _webSearchSearchedAt.value = out.searchedAtMs
                _webSearchMode.value = when {
                    out.fromExactCache -> WebSearchMode.CACHED
                    out.fromFuzzyVault -> WebSearchMode.FUZZY_OFFLINE
                    else -> WebSearchMode.LIVE
                }
                if (out.fromExactCache) {
                    _toast.tryEmit("Loaded ${out.results.size} saved results from offline vault")
                } else if (!out.fromFuzzyVault && out.results.isNotEmpty()) {
                    _toast.tryEmit("Found & cached ${out.results.size} web results offline")
                }
            } finally {
                _webSearchLoading.value = false
            }
        }
    }

    fun openCachedSearch(entity: CachedSearchEntity) {
        _webSearchQuery.value = entity.displayQuery
        _webSearchResults.value = OnlineSearchEngine.decodeResults(entity.resultsJson)
        _webSearchStatus.value = entity.providerSummary
        _webSearchSearchedAt.value = entity.searchedAt
        _webSearchMode.value = WebSearchMode.CACHED
        viewModelScope.launch { repo.touchCachedSearch(entity) }
    }

    fun deleteCachedSearch(normalizedQuery: String) {
        viewModelScope.launch {
            repo.deleteCachedSearch(normalizedQuery)
            _toast.tryEmit("Removed saved search from offline vault")
        }
    }

    fun saveWebResultOffline(result: OnlineSearchResultDto) {
        val targetProjId = activeProjectId.value ?: BrandConfig.INBOX_PROJECT_ID
        viewModelScope.launch {
            val saved = repo.saveOnlineResultOffline(targetProjId, result)
            _toast.tryEmit(
                if (saved.fetchStatus.name == "QUEUED_OFFLINE") "Saved offline — full article queued"
                else "Saved full text offline to project"
            )
        }
    }
}
