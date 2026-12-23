package com.threadmark.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ArrowForward
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.threadmark.app.config.BrandConfig
import com.threadmark.app.data.local.FetchStatus
import com.threadmark.app.data.local.ProjectEntity
import com.threadmark.app.data.local.SearchHitRow
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.data.local.WorkspaceMode
import com.threadmark.app.domain.UrlAndTextEngine
import com.threadmark.app.ui.theme.LocalSemanticColors

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun HubScreen(
    projects: List<ProjectEntity>,
    allSources: List<SourceEntity>,
    cachedSearchCount: Int,
    searchQuery: String,
    searchResults: List<SearchHitRow>,
    onSearchChange: (String) -> Unit,
    onOpenSearchHit: (SearchHitRow) -> Unit,
    onOpenWebSearch: (String) -> Unit,
    onOpenProject: (String) -> Unit,
    onCreateProject: (String, WorkspaceMode) -> Unit,
    onOpenSettings: () -> Unit,
    onOpenWebCompanion: () -> Unit,
) {
    val sem = LocalSemanticColors.current
    var starterText by remember { mutableStateOf("") }
    var selectedMode by remember { mutableStateOf(WorkspaceMode.GENERAL) }

    val inboxSources = remember(allSources) { allSources.filter { it.projectId == BrandConfig.INBOX_PROJECT_ID } }
    val activeProjects = remember(projects) { projects.filter { !it.isInbox } }

    Scaffold(
        containerColor = sem.paper,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(containerColor = sem.surface, titleContentColor = sem.ink),
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Filled.Bookmark, contentDescription = null, tint = sem.amber)
                        Text(BrandConfig.APP_NAME, fontFamily = FontFamily.Serif, fontWeight = FontWeight.SemiBold)
                    }
                },
                actions = {
                    IconButton(onClick = { onOpenWebSearch(searchQuery) }) {
                        Icon(Icons.Filled.Language, contentDescription = "Search internet & offline vault", tint = sem.teal)
                    }
                    IconButton(onClick = onOpenSettings) {
                        Icon(Icons.Filled.Settings, contentDescription = "Settings", tint = sem.ink)
                    }
                },
            )
        },
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            // Global FTS5 Offline Search + Live Web Search Launcher
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = onSearchChange,
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                        placeholder = { Text("Search offline sources, or search the web…") },
                    )
                    OutlinedButton(
                        onClick = { onOpenWebSearch(searchQuery) },
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Icon(Icons.Filled.Language, contentDescription = null, tint = sem.teal, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.size(6.dp))
                        Text(
                            if (searchQuery.isNotBlank()) "Search live internet for \"$searchQuery\""
                            else if (cachedSearchCount > 0) "Search Internet & Offline Vault ($cachedSearchCount saved)"
                            else "Search the Whole Internet (Cached Offline)",
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            color = sem.teal,
                        )
                    }
                }
            }

            if (searchQuery.isNotBlank()) {
                if (searchResults.isEmpty()) {
                    item {
                        Text("No offline passages matched \"$searchQuery\".", color = sem.muted, style = MaterialTheme.typography.bodySmall)
                    }
                } else {
                    items(searchResults, key = { it.passageId }) { hit ->
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onOpenSearchHit(hit) },
                            shape = RoundedCornerShape(12.dp),
                            color = sem.surface,
                            border = BorderStroke(1.dp, sem.border),
                        ) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(hit.sourceTitle, style = MaterialTheme.typography.labelMedium, color = sem.teal, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(hit.text, style = MaterialTheme.typography.bodySmall, color = sem.ink, maxLines = 3, overflow = TextOverflow.Ellipsis)
                            }
                        }
                    }
                }
            }

            // One-Box Starter
            item {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = sem.surface,
                    border = BorderStroke(1.5.dp, sem.border),
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(
                            "What are you trying to figure out?",
                            style = MaterialTheme.typography.titleLarge,
                            fontFamily = FontFamily.Serif,
                            color = sem.ink,
                        )
                        OutlinedTextField(
                            value = starterText,
                            onValueChange = { starterText = it },
                            modifier = Modifier.fillMaxWidth(),
                            placeholder = { Text("e.g. Solid-state vs lithium-ion batteries") },
                            minLines = 2,
                        )
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            WorkspaceMode.entries.forEach { m ->
                                val preset = BrandConfig.MODE_PRESETS.getValue(m)
                                FilterChip(
                                    selected = selectedMode == m,
                                    onClick = { selectedMode = m },
                                    label = { Text(preset.shortLabel, fontSize = 12.sp) },
                                )
                            }
                        }
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                "Web companion ready",
                                color = sem.teal,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                modifier = Modifier.clickable(onClick = onOpenWebCompanion),
                            )
                            Button(
                                enabled = starterText.isNotBlank(),
                                onClick = {
                                    onCreateProject(starterText.trim(), selectedMode)
                                    starterText = ""
                                },
                            ) {
                                Icon(Icons.Filled.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                                Text("Start")
                            }
                        }
                    }
                }
            }

            // Quick Inbox Strip (auto-hide when empty)
            if (inboxSources.isNotEmpty()) {
                item {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onOpenProject(BrandConfig.INBOX_PROJECT_ID) },
                        shape = RoundedCornerShape(12.dp),
                        color = sem.amberBg,
                        border = BorderStroke(1.dp, sem.amber.copy(alpha = 0.45f)),
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text("Quick Inbox · ${inboxSources.size} unassigned item(s)", fontWeight = FontWeight.SemiBold, color = sem.amber)
                            Icon(Icons.Filled.ArrowForward, contentDescription = null, tint = sem.amber, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }

            // Pick Up Where You Left Off Cards
            item {
                Text(
                    "Pick up where you left off",
                    style = MaterialTheme.typography.titleMedium,
                    fontFamily = FontFamily.Serif,
                    color = sem.ink,
                )
            }

            items(activeProjects, key = { it.id }) { proj ->
                val pSources = allSources.filter { it.projectId == proj.id }
                val offlineReady = pSources.count { it.fetchStatus == FetchStatus.OFFLINE_READY }
                val concluded = UrlAndTextEngine.decodeStringList(proj.recapConcludedJson)
                val openQs = UrlAndTextEngine.decodeStringList(proj.recapOpenQuestionsJson)
                val preset = BrandConfig.MODE_PRESETS.getValue(proj.mode)

                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onOpenProject(proj.id) },
                    shape = RoundedCornerShape(16.dp),
                    color = sem.surface,
                    border = BorderStroke(1.dp, sem.border),
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.Top,
                        ) {
                            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(preset.label.uppercase(), fontSize = 10.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = sem.teal)
                                Text(proj.title, style = MaterialTheme.typography.titleMedium, fontFamily = FontFamily.Serif, color = sem.ink)
                            }
                            Icon(Icons.Filled.ArrowForward, contentDescription = null, tint = sem.muted, modifier = Modifier.size(18.dp))
                        }

                        concluded.take(2).forEach { line ->
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.Top) {
                                Icon(Icons.Filled.CheckCircle, contentDescription = null, tint = sem.teal, modifier = Modifier.size(15.dp).padding(top = 2.dp))
                                Text(line, style = MaterialTheme.typography.bodySmall, color = sem.ink.copy(alpha = 0.88f))
                            }
                        }

                        if (openQs.isNotEmpty()) {
                            Surface(color = sem.surfaceSubtle, shape = RoundedCornerShape(8.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(8.dp),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Icon(Icons.Filled.HelpOutline, contentDescription = null, tint = sem.amber, modifier = Modifier.size(14.dp))
                                    Text("Open: ${openQs.first()}", fontSize = 12.sp, color = sem.muted, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                }
                            }
                        }

                        Text(
                            "${pSources.size} sources · $offlineReady offline ready",
                            fontSize = 11.5.sp,
                            fontFamily = FontFamily.Monospace,
                            color = sem.muted,
                        )
                    }
                }
            }

            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}
