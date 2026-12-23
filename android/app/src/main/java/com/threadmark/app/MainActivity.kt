package com.threadmark.app

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.print.PrintAttributes
import android.print.PrintManager
import android.view.WindowManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.windowsizeclass.ExperimentalMaterial3WindowSizeClassApi
import androidx.compose.material3.windowsizeclass.WindowWidthSizeClass
import androidx.compose.material3.windowsizeclass.calculateWindowSizeClass
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import com.threadmark.app.config.BrandConfig
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.ui.MainViewModel
import com.threadmark.app.ui.components.AppSettingsSheet
import com.threadmark.app.ui.components.CitationPeekSheet
import com.threadmark.app.ui.components.ExportSheet
import com.threadmark.app.ui.components.ManualPasteSheet
import com.threadmark.app.ui.components.PendingDiffSheet
import com.threadmark.app.ui.components.ReaderSettingsSheet
import com.threadmark.app.ui.screens.HubScreen
import com.threadmark.app.ui.screens.WebSearchScreen
import com.threadmark.app.ui.screens.WorkspaceScreen
import com.threadmark.app.ui.theme.ThreadmarkTheme
import org.koin.androidx.viewmodel.ext.android.viewModel

class MainActivity : ComponentActivity() {
    private val vm: MainViewModel by viewModel()
    private var pendingSafContent: String = ""

    private val createMdDoc = registerForActivityResult(ActivityResultContracts.CreateDocument("text/markdown")) { uri ->
        if (uri != null) writeTextToUri(uri, pendingSafContent, "Markdown exported")
    }
    private val createCsvDoc = registerForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri ->
        if (uri != null) writeTextToUri(uri, pendingSafContent, "CSV exported")
    }
    private val createJsonDoc = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        if (uri != null) writeTextToUri(uri, pendingSafContent, "JSON backup saved")
    }
    private val importJsonDoc = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            runCatching {
                contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
            }.getOrNull()?.let { vm.importBackup(it) }
        }
    }

    @OptIn(ExperimentalMaterial3WindowSizeClassApi::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        handleIncomingIntent(intent)

        setContent {
            val windowSize = calculateWindowSizeClass(this)
            val isExpanded = windowSize.widthSizeClass == WindowWidthSizeClass.Expanded

            val settings by vm.settings.collectAsState()
            val projects by vm.projects.collectAsState()
            val allSources by vm.allSources.collectAsState()
            val activeProject by vm.activeProject.collectAsState()
            val activeTab by vm.activeTab.collectAsState()
            val activeSourceId by vm.activeSourceId.collectAsState()
            val projectSources by vm.projectSources.collectAsState()
            val projectPassages by vm.projectPassages.collectAsState()
            val briefSections by vm.briefSections.collectAsState()
            val briefBlocks by vm.briefBlocks.collectAsState()
            val pendingDiffs by vm.pendingDiffs.collectAsState()
            val latestSnapshot by vm.latestSnapshot.collectAsState()
            val contradictions by vm.contradictions.collectAsState()
            val blindSpots by vm.blindSpots.collectAsState()
            val matrix by vm.matrix.collectAsState()
            val chatMessages by vm.chatMessages.collectAsState()
            val jumpState by vm.jumpState.collectAsState()
            val peekPassageId by vm.peekPassageId.collectAsState()
            val searchQuery by vm.searchQuery.collectAsState()
            val searchResults by vm.searchResults.collectAsState()
            val cachedSearches by vm.cachedSearches.collectAsState()
            val webSearchOpen by vm.webSearchOpen.collectAsState()
            val webSearchQuery by vm.webSearchQuery.collectAsState()
            val webSearchResults by vm.webSearchResults.collectAsState()
            val webSearchStatus by vm.webSearchStatus.collectAsState()
            val webSearchMode by vm.webSearchMode.collectAsState()
            val webSearchSearchedAt by vm.webSearchSearchedAt.collectAsState()
            val webSearchLoading by vm.webSearchLoading.collectAsState()
            val isOnline by vm.isOnline.collectAsState()

            val context = LocalContext.current
            val snackbar = remember { SnackbarHostState() }
            var showExport by remember { mutableStateOf(false) }
            var showDiffSheet by remember { mutableStateOf(false) }
            var showReaderSettings by remember { mutableStateOf(false) }
            var showAppSettings by remember { mutableStateOf(false) }
            var manualPasteSource by remember { mutableStateOf<SourceEntity?>(null) }

            LaunchedEffect(settings.keepScreenOn) {
                if (settings.keepScreenOn) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }

            LaunchedEffect(Unit) {
                vm.toast.collect { snackbar.showSnackbar(it) }
            }

            ThreadmarkTheme(mode = settings.appTheme, dynamicColors = settings.dynamicColors) {
                Box(modifier = Modifier.fillMaxSize()) {
                    val currentProject = activeProject
                    if (webSearchOpen) {
                        val savedUrls = remember(allSources, projectSources, currentProject) {
                            (if (currentProject != null) projectSources else allSources)
                                .mapNotNull { it.canonicalUrl?.trimEnd('/')?.lowercase() }
                                .toSet()
                        }
                        WebSearchScreen(
                            query = webSearchQuery,
                            results = webSearchResults,
                            cachedSearches = cachedSearches,
                            savedUrls = savedUrls,
                            statusText = webSearchStatus,
                            mode = webSearchMode,
                            searchedAtMs = webSearchSearchedAt,
                            isLoading = webSearchLoading,
                            isOnline = isOnline,
                            targetProjectTitle = currentProject?.title,
                            onQueryChange = vm::updateWebSearchQuery,
                            onSearch = vm::runWebSearch,
                            onOpenCached = vm::openCachedSearch,
                            onDeleteCached = vm::deleteCachedSearch,
                            onSaveOffline = vm::saveWebResultOffline,
                            onOpenUrl = { url -> openExternalUrl(url) },
                            onBack = vm::closeWebSearch,
                        )
                    } else if (currentProject == null) {
                        HubScreen(
                            projects = projects,
                            allSources = allSources,
                            cachedSearchCount = cachedSearches.size,
                            searchQuery = searchQuery,
                            searchResults = searchResults,
                            onSearchChange = vm::updateSearch,
                            onOpenSearchHit = vm::openSearchHit,
                            onOpenWebSearch = { q -> vm.openWebSearch(q) },
                            onOpenProject = vm::openProject,
                            onCreateProject = vm::createProject,
                            onOpenSettings = { showAppSettings = true },
                            onOpenWebCompanion = { openWebCompanion() },
                        )
                    } else {
                        WorkspaceScreen(
                            isTabletExpanded = isExpanded,
                            project = currentProject,
                            activeTab = activeTab,
                            sources = projectSources,
                            activeSourceId = activeSourceId,
                            passages = projectPassages,
                            sections = briefSections,
                            blocks = briefBlocks,
                            pendingDiffs = pendingDiffs,
                            snapshot = latestSnapshot,
                            contradictions = contradictions,
                            blindSpots = blindSpots,
                            matrix = matrix,
                            chatMessages = chatMessages,
                            settings = settings,
                            jumpState = jumpState,
                            onBackHome = { vm.openProject(null) },
                            onSelectTab = vm::selectTab,
                            onSelectSource = vm::selectSource,
                            onToggleFlag = { vm.toggleSourceFlag(it.id, it.isFlagged) },
                            onCapture = { raw, title -> vm.captureSource(raw, title) },
                            onToggleStar = vm::toggleStar,
                            onSendToBrief = { t, c, secId -> vm.sendToBrief(t, c, secId) },
                            onAsk = vm::ask,
                            onPeekCitation = vm::peekCitation,
                            onJumpToPassage = { vm.jumpToCitation(it) },
                            onReturnFromJump = vm::returnFromCitationJump,
                            onSaveScrollState = vm::saveReadState,
                            onUpdateBlock = vm::updateBlock,
                            onToggleBlockLock = vm::toggleBlockLock,
                            onToggleSectionLock = vm::toggleSectionLock,
                            onDeleteBlock = vm::deleteBlock,
                            onOpenDiffSheet = { showDiffSheet = true },
                            onUndoMerge = vm::undoMerge,
                            onResolveConflict = vm::resolveConflict,
                            onDismissBlindSpot = vm::dismissBlindSpot,
                            onToggleMatrixBest = vm::toggleMatrixBest,
                            onOpenWebSearch = { vm.openWebSearch("") },
                            onOpenExport = { showExport = true },
                            onOpenReaderSettings = { showReaderSettings = true },
                            onOpenAppSettings = { showAppSettings = true },
                            onOpenManualPaste = { manualPasteSource = it },
                            onNotify = vm::emitToast,
                        )
                    }

                    SnackbarHost(
                        hostState = snackbar,
                        modifier = Modifier.align(Alignment.BottomCenter),
                    )
                }

                // Citation Peek Bottom Sheet
                val peekPassage = peekPassageId?.let { id -> projectPassages.find { it.id == id } }
                if (peekPassage != null && activeProject != null) {
                    val peekSrc = projectSources.find { it.id == peekPassage.sourceId }
                    CitationPeekSheet(
                        passage = peekPassage,
                        source = peekSrc,
                        freshnessThresholdMonths = activeProject!!.freshnessThresholdMonths,
                        onOpenInReader = { vm.jumpToCitation(peekPassage.id) },
                        onDismiss = vm::dismissPeek,
                    )
                }

                if (showDiffSheet && pendingDiffs.isNotEmpty()) {
                    PendingDiffSheet(
                        diffs = pendingDiffs,
                        sections = briefSections,
                        onAccept = { vm.resolveDiff(it, true) },
                        onReject = { vm.resolveDiff(it, false) },
                        onAcceptAll = vm::acceptAllDiffs,
                        onDismiss = { showDiffSheet = false },
                    )
                }

                if (showExport && activeProject != null) {
                    val slug = activeProject!!.title.lowercase().replace(Regex("[^a-z0-9]+"), "-").take(32)
                    ExportSheet(
                        project = activeProject!!,
                        sections = briefSections,
                        blocks = briefBlocks,
                        sources = projectSources,
                        passages = projectPassages,
                        matrix = matrix,
                        onSaveMarkdownSaf = {
                            pendingSafContent = it
                            createMdDoc.launch("$slug.md")
                        },
                        onSaveCsvSaf = {
                            pendingSafContent = it
                            createCsvDoc.launch("$slug-matrix.csv")
                        },
                        onSaveJsonSaf = {
                            pendingSafContent = it
                            createJsonDoc.launch("$slug-backup.json")
                        },
                        onPrintPdf = { html -> printHtmlBrief(activeProject!!.title, html) },
                        onCopyRichHtml = { html, plain ->
                            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            cm.setPrimaryClip(ClipData.newHtmlText("Threadmark Brief", plain, html))
                            vm.emitToast("Copied formatted brief for Docs/Word")
                        },
                        onNotify = vm::emitToast,
                        onDismiss = { showExport = false },
                    )
                }

                if (showReaderSettings) {
                    ReaderSettingsSheet(
                        settings = settings,
                        onSetReaderTheme = vm::setReaderTheme,
                        onSetSerif = vm::setReaderFontSerif,
                        onSetFontSp = vm::setReaderFontSp,
                        onSetKeepOn = vm::setKeepScreenOn,
                        onDismiss = { showReaderSettings = false },
                    )
                }

                if (showAppSettings) {
                    AppSettingsSheet(
                        settings = settings,
                        onSetTheme = vm::setAppTheme,
                        onSetDynamic = vm::setDynamicColors,
                        onImportJson = { importJsonDoc.launch(arrayOf("application/json", "*/*")) },
                        onOpenWebCompanion = { openWebCompanion() },
                        onDismiss = { showAppSettings = false },
                    )
                }

                manualPasteSource?.let { src ->
                    ManualPasteSheet(
                        source = src,
                        onSave = { vm.replaceSourceText(src.id, it) },
                        onDismiss = { manualPasteSource = null },
                    )
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIncomingIntent(intent)
    }

    private fun handleIncomingIntent(intent: Intent?) {
        if (intent == null || intent.action != Intent.ACTION_VIEW) return
        val uri: Uri = intent.data ?: return
        if (uri.scheme == "threadmark" || uri.host == "altshahid786-debug.github.io") {
            val projId = uri.getQueryParameter("project")
            if (!projId.isNullOrBlank()) vm.openProject(projId)
        } else if (intent.type?.contains("json") == true || uri.toString().endsWith(".json", ignoreCase = true)) {
            runCatching {
                contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
            }.getOrNull()?.let { vm.importBackup(it) }
        } else if (intent.type?.startsWith("text/") == true || uri.toString().endsWith(".md", true) || uri.toString().endsWith(".txt", true)) {
            val text = runCatching {
                contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
            }.getOrNull()
            if (!text.isNullOrBlank()) {
                val label = uri.lastPathSegment?.substringAfterLast("/") ?: "Imported Document"
                if (vm.activeProjectId.value == null) vm.openProject(BrandConfig.INBOX_PROJECT_ID)
                vm.captureSource(text, title = label, mimeType = intent.type ?: "text/plain")
            }
        } else if (intent.type == "application/pdf" || uri.toString().endsWith(".pdf", true)) {
            val label = uri.lastPathSegment?.substringAfterLast("/") ?: "Imported PDF"
            if (vm.activeProjectId.value == null) vm.openProject(BrandConfig.INBOX_PROJECT_ID)
            vm.captureSource(
                "PDF document attached: $label. On-device PdfRenderer text extraction lands in Phase 2; paste key passages now to anchor citations offline.",
                title = label,
                mimeType = "application/pdf",
            )
        }
    }

    private fun writeTextToUri(uri: Uri, content: String, okMsg: String) {
        runCatching {
            contentResolver.openOutputStream(uri)?.use { it.write(content.toByteArray(Charsets.UTF_8)) }
        }.onSuccess { vm.emitToast(okMsg) }
            .onFailure { vm.emitToast("Could not write file") }
    }

    private fun printHtmlBrief(title: String, html: String) {
        val webView = WebView(this)
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?) = false
            override fun onPageFinished(view: WebView, url: String?) {
                val pm = getSystemService(Context.PRINT_SERVICE) as PrintManager
                val adapter = view.createPrintDocumentAdapter(title)
                pm.print(title, adapter, PrintAttributes.Builder().build())
            }
        }
        webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
    }

    private fun openWebCompanion() = openExternalUrl(BrandConfig.WEB_COMPANION_URL)

    private fun openExternalUrl(url: String) {
        runCatching {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }.onFailure {
            vm.emitToast("No browser available to open link")
        }
    }
}
