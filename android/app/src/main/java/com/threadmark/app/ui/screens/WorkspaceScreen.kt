package com.threadmark.app.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Book
import androidx.compose.material.icons.filled.ChatBubbleOutline
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.IosShare
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.Scale
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.threadmark.app.data.local.BlindSpotEntity
import com.threadmark.app.data.local.BriefBlockEntity
import com.threadmark.app.data.local.BriefSectionEntity
import com.threadmark.app.data.local.BriefSnapshotEntity
import com.threadmark.app.data.local.ChatMessageEntity
import com.threadmark.app.data.local.ComparisonMatrixEntity
import com.threadmark.app.data.local.ConflictResolution
import com.threadmark.app.data.local.ContradictionEntity
import com.threadmark.app.data.local.PassageEntity
import com.threadmark.app.data.local.PendingBriefDiffEntity
import com.threadmark.app.data.local.ProjectEntity
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.data.preferences.UserSettings
import com.threadmark.app.ui.CitationJumpState
import com.threadmark.app.ui.WorkspaceTab
import com.threadmark.app.ui.theme.LocalSemanticColors

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun WorkspaceScreen(
    isTabletExpanded: Boolean,
    project: ProjectEntity,
    activeTab: WorkspaceTab,
    sources: List<SourceEntity>,
    activeSourceId: String?,
    passages: List<PassageEntity>,
    sections: List<BriefSectionEntity>,
    blocks: List<BriefBlockEntity>,
    pendingDiffs: List<PendingBriefDiffEntity>,
    snapshot: BriefSnapshotEntity?,
    contradictions: List<ContradictionEntity>,
    blindSpots: List<BlindSpotEntity>,
    matrix: ComparisonMatrixEntity?,
    chatMessages: List<ChatMessageEntity>,
    settings: UserSettings,
    jumpState: CitationJumpState?,
    onBackHome: () -> Unit,
    onSelectTab: (WorkspaceTab) -> Unit,
    onSelectSource: (String) -> Unit,
    onToggleFlag: (SourceEntity) -> Unit,
    onCapture: (String, String?) -> Unit,
    onToggleStar: (PassageEntity) -> Unit,
    onSendToBrief: (String, List<String>, String?) -> Unit,
    onAsk: (String, Boolean) -> Unit,
    onPeekCitation: (String) -> Unit,
    onJumpToPassage: (String) -> Unit,
    onReturnFromJump: () -> Boolean,
    onSaveScrollState: (String, Float, String?) -> Unit,
    onUpdateBlock: (BriefBlockEntity, String) -> Unit,
    onToggleBlockLock: (BriefBlockEntity) -> Unit,
    onToggleSectionLock: (BriefSectionEntity) -> Unit,
    onDeleteBlock: (String) -> Unit,
    onOpenDiffSheet: () -> Unit,
    onUndoMerge: () -> Unit,
    onResolveConflict: (String, ConflictResolution) -> Unit,
    onDismissBlindSpot: (String) -> Unit,
    onToggleMatrixBest: (String, String) -> Unit,
    onOpenWebSearch: () -> Unit,
    onOpenExport: () -> Unit,
    onOpenReaderSettings: () -> Unit,
    onOpenAppSettings: () -> Unit,
    onOpenManualPaste: (SourceEntity) -> Unit,
    onNotify: (String) -> Unit,
) {
    val sem = LocalSemanticColors.current
    val activeSource = sources.find { it.id == activeSourceId } ?: sources.firstOrNull()
    val sourcePassages = passages.filter { it.sourceId == activeSource?.id }.sortedBy { it.orderIndex }
    val passagesById = passages.associateBy { it.id }
    val gapCount = contradictions.count { it.resolution == ConflictResolution.UNRESOLVED } + blindSpots.size

    // Predictive Back gesture returns cleanly from Reader citation jump before leaving project
    BackHandler {
        if (activeTab == WorkspaceTab.READER && onReturnFromJump()) return@BackHandler
        onBackHome()
    }

    Scaffold(
        containerColor = sem.paper,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(containerColor = sem.surface, titleContentColor = sem.ink),
                navigationIcon = {
                    IconButton(onClick = onBackHome) {
                        Icon(Icons.Filled.ArrowBack, contentDescription = "Back to Project Hub")
                    }
                },
                title = {
                    Text(
                        project.title,
                        fontFamily = FontFamily.Serif,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                },
                actions = {
                    IconButton(onClick = onOpenWebSearch) {
                        Icon(Icons.Filled.Language, contentDescription = "Search internet & offline vault", tint = sem.teal)
                    }
                    IconButton(onClick = onOpenExport) {
                        Icon(Icons.Filled.IosShare, contentDescription = "Export brief")
                    }
                    IconButton(onClick = onOpenAppSettings) {
                        Icon(Icons.Filled.Settings, contentDescription = "Settings")
                    }
                },
            )
        },
        bottomBar = {
            if (!isTabletExpanded) {
                NavigationBar(containerColor = sem.surface) {
                    val items = listOf(
                        Triple(WorkspaceTab.SOURCES, "Sources", Icons.Filled.FolderOpen),
                        Triple(WorkspaceTab.READER, "Reader", Icons.Filled.Book),
                        Triple(WorkspaceTab.BRIEF, "Brief", Icons.Filled.AutoAwesome),
                        Triple(WorkspaceTab.CHAT, "Chat", Icons.Filled.ChatBubbleOutline),
                        Triple(WorkspaceTab.GAPS, "Gaps", Icons.Filled.Scale),
                    )
                    items.forEach { (tab, label, icon) ->
                        val badgeCount = when (tab) {
                            WorkspaceTab.BRIEF -> pendingDiffs.size
                            WorkspaceTab.GAPS -> gapCount
                            else -> 0
                        }
                        NavigationBarItem(
                            selected = activeTab == tab,
                            onClick = { onSelectTab(tab) },
                            label = { Text(label, maxLines = 1) },
                            icon = {
                                if (badgeCount > 0) {
                                    BadgedBox(badge = { Badge { Text("$badgeCount") } }) {
                                        Icon(icon, contentDescription = label)
                                    }
                                } else {
                                    Icon(icon, contentDescription = label)
                                }
                            },
                        )
                    }
                }
            }
        },
    ) { innerPadding ->
        if (isTabletExpanded) {
            // Adaptive Tablet / Foldable 3-pane layout
            Row(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
                Box(modifier = Modifier.weight(0.95f).fillMaxHeight()) {
                    SourcesTab(
                        sources = sources,
                        passages = passages,
                        activeSourceId = activeSource?.id,
                        freshnessThresholdMonths = project.freshnessThresholdMonths,
                        onSelectSource = onSelectSource,
                        onToggleFlag = onToggleFlag,
                        onCapture = onCapture,
                        onJumpToPassage = onJumpToPassage,
                        onSendQuoteToBrief = { t, c -> onSendToBrief(t, c, null) },
                        onNotify = onNotify,
                    )
                }
                VerticalDivider(color = sem.border, thickness = 1.dp)
                Box(modifier = Modifier.weight(1.35f).fillMaxHeight()) {
                    ReaderTab(
                        source = activeSource,
                        passages = sourcePassages,
                        settings = settings,
                        jumpState = jumpState,
                        freshnessThresholdMonths = project.freshnessThresholdMonths,
                        onToggleStar = onToggleStar,
                        onSendToBrief = { t, c -> onSendToBrief(t, c, null) },
                        onAskAbout = { q -> onAsk(q, false) },
                        onOpenReaderSettings = onOpenReaderSettings,
                        onOpenManualPaste = onOpenManualPaste,
                        onReturnFromJump = { onReturnFromJump() },
                        onSaveScrollState = onSaveScrollState,
                    )
                }
                VerticalDivider(color = sem.border, thickness = 1.dp)
                Box(modifier = Modifier.weight(1.1f).fillMaxHeight()) {
                    BriefTab(
                        sections = sections,
                        blocks = blocks,
                        pendingDiffs = pendingDiffs,
                        snapshot = snapshot,
                        sources = sources,
                        passagesById = passagesById,
                        matrix = matrix,
                        onOpenDiffSheet = onOpenDiffSheet,
                        onUndoMerge = onUndoMerge,
                        onPeekCitation = onPeekCitation,
                        onUpdateBlock = onUpdateBlock,
                        onToggleBlockLock = onToggleBlockLock,
                        onToggleSectionLock = onToggleSectionLock,
                        onDeleteBlock = onDeleteBlock,
                        onAddBlock = onSendToBrief,
                        onToggleMatrixBest = onToggleMatrixBest,
                    )
                }
            }
        } else {
            Box(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
                when (activeTab) {
                    WorkspaceTab.SOURCES -> SourcesTab(
                        sources = sources,
                        passages = passages,
                        activeSourceId = activeSource?.id,
                        freshnessThresholdMonths = project.freshnessThresholdMonths,
                        onSelectSource = onSelectSource,
                        onToggleFlag = onToggleFlag,
                        onCapture = onCapture,
                        onJumpToPassage = onJumpToPassage,
                        onSendQuoteToBrief = { t, c -> onSendToBrief(t, c, null) },
                        onNotify = onNotify,
                    )
                    WorkspaceTab.READER -> ReaderTab(
                        source = activeSource,
                        passages = sourcePassages,
                        settings = settings,
                        jumpState = jumpState,
                        freshnessThresholdMonths = project.freshnessThresholdMonths,
                        onToggleStar = onToggleStar,
                        onSendToBrief = { t, c -> onSendToBrief(t, c, null) },
                        onAskAbout = { q -> onAsk(q, false); onSelectTab(WorkspaceTab.CHAT) },
                        onOpenReaderSettings = onOpenReaderSettings,
                        onOpenManualPaste = onOpenManualPaste,
                        onReturnFromJump = { onReturnFromJump() },
                        onSaveScrollState = onSaveScrollState,
                    )
                    WorkspaceTab.BRIEF -> BriefTab(
                        sections = sections,
                        blocks = blocks,
                        pendingDiffs = pendingDiffs,
                        snapshot = snapshot,
                        sources = sources,
                        passagesById = passagesById,
                        matrix = matrix,
                        onOpenDiffSheet = onOpenDiffSheet,
                        onUndoMerge = onUndoMerge,
                        onPeekCitation = onPeekCitation,
                        onUpdateBlock = onUpdateBlock,
                        onToggleBlockLock = onToggleBlockLock,
                        onToggleSectionLock = onToggleSectionLock,
                        onDeleteBlock = onDeleteBlock,
                        onAddBlock = onSendToBrief,
                        onToggleMatrixBest = onToggleMatrixBest,
                    )
                    WorkspaceTab.CHAT -> ChatTab(
                        messages = chatMessages,
                        sources = sources,
                        passagesById = passagesById,
                        onAsk = onAsk,
                        onPeekCitation = onPeekCitation,
                        onAddToBrief = { t, c -> onSendToBrief(t, c, null); onSelectTab(WorkspaceTab.BRIEF) },
                    )
                    WorkspaceTab.GAPS -> GapsTab(
                        mode = project.mode,
                        contradictions = contradictions,
                        blindSpots = blindSpots,
                        sources = sources,
                        onResolveConflict = onResolveConflict,
                        onDismissBlindSpot = onDismissBlindSpot,
                        onJumpToPassage = onJumpToPassage,
                        onNotify = onNotify,
                    )
                }
            }
        }
    }
}
