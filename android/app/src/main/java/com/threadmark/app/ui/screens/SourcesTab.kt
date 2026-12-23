package com.threadmark.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.FormatQuote
import androidx.compose.material.icons.filled.OpenInNew
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.threadmark.app.data.local.FetchStatus
import com.threadmark.app.data.local.PassageEntity
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.domain.UrlAndTextEngine
import com.threadmark.app.ui.components.CredibilityBadge
import com.threadmark.app.ui.components.FetchStatusBadge
import com.threadmark.app.ui.theme.LocalSemanticColors

@Composable
fun SourcesTab(
    sources: List<SourceEntity>,
    passages: List<PassageEntity>,
    activeSourceId: String?,
    freshnessThresholdMonths: Int,
    onSelectSource: (String) -> Unit,
    onToggleFlag: (SourceEntity) -> Unit,
    onCapture: (String, String?) -> Unit,
    onJumpToPassage: (String) -> Unit,
    onSendQuoteToBrief: (String, List<String>) -> Unit,
    onNotify: (String) -> Unit,
) {
    val sem = LocalSemanticColors.current
    val clipboard = LocalClipboardManager.current
    var subTab by remember { mutableIntStateOf(0) }
    var filter by remember { mutableStateOf("All") }
    var dropInput by remember { mutableStateOf("") }
    var dropTitle by remember { mutableStateOf("") }
    var showDrop by remember { mutableStateOf(false) }

    val sourcesById = remember(sources) { sources.associateBy { it.id } }
    val starredQuotes = remember(passages) { passages.filter { it.isStarred } }

    val filteredSources = remember(sources, filter, freshnessThresholdMonths) {
        sources.filter { s ->
            when (filter) {
                "Offline" -> s.fetchStatus == FetchStatus.OFFLINE_READY
                "Queued" -> s.fetchStatus == FetchStatus.QUEUED_OFFLINE
                "Unread" -> s.readProgress < 0.9f
                "Flagged" -> s.isFlagged || UrlAndTextEngine.freshness(s.publishedDate, freshnessThresholdMonths).isOutdated
                else -> true
            }
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        TabRow(selectedTabIndex = subTab, containerColor = sem.surface) {
            Tab(selected = subTab == 0, onClick = { subTab = 0 }, text = { Text("Sources (${sources.size})") })
            Tab(selected = subTab == 1, onClick = { subTab = 1 }, text = { Text("Evidence (${starredQuotes.size})") })
        }

        if (subTab == 0) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                // Collapsible Inline Capture Box
                item {
                    if (!showDrop) {
                        Button(onClick = { showDrop = true }, modifier = Modifier.fillMaxWidth()) {
                            Icon(Icons.Filled.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                            Text("Add URL, Note, or Transcript")
                        }
                    } else {
                        Surface(shape = RoundedCornerShape(12.dp), color = sem.surface, border = BorderStroke(1.dp, sem.border)) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(
                                    value = dropInput,
                                    onValueChange = { dropInput = it },
                                    modifier = Modifier.fillMaxWidth(),
                                    minLines = 2,
                                    placeholder = { Text("Paste link, text, or [04:12] transcript…") },
                                )
                                OutlinedTextField(
                                    value = dropTitle,
                                    onValueChange = { dropTitle = it },
                                    modifier = Modifier.fillMaxWidth(),
                                    singleLine = true,
                                    placeholder = { Text("Optional title") },
                                )
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                                    OutlinedButton(onClick = { showDrop = false }) { Text("Cancel") }
                                    Spacer(Modifier.size(8.dp))
                                    Button(
                                        enabled = dropInput.isNotBlank(),
                                        onClick = {
                                            onCapture(dropInput.trim(), dropTitle.ifBlank { null })
                                            dropInput = ""
                                            dropTitle = ""
                                            showDrop = false
                                        },
                                    ) { Text("Save Offline") }
                                }
                            }
                        }
                    }
                }

                // Filter Chips
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        listOf("All", "Offline", "Queued", "Unread", "Flagged").forEach { f ->
                            FilterChip(
                                selected = filter == f,
                                onClick = { filter = f },
                                label = { Text(f, fontSize = 12.sp) },
                            )
                        }
                    }
                }

                items(filteredSources, key = { it.id }) { src ->
                    val fresh = UrlAndTextEngine.freshness(src.publishedDate, freshnessThresholdMonths)
                    val selected = src.id == activeSourceId
                    Surface(
                        modifier = Modifier.fillMaxWidth().clickable { onSelectSource(src.id) },
                        shape = RoundedCornerShape(12.dp),
                        color = if (selected) sem.surfaceSubtle else sem.surface,
                        border = BorderStroke(if (selected) 1.5.dp else 1.dp, if (selected) sem.ink else sem.border),
                    ) {
                        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.Top,
                            ) {
                                Text(
                                    src.title,
                                    modifier = Modifier.weight(1f),
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.SemiBold,
                                    color = sem.ink,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                IconButton(onClick = { onToggleFlag(src) }, modifier = Modifier.size(28.dp)) {
                                    Icon(
                                        Icons.Filled.Flag,
                                        contentDescription = "Flag source",
                                        tint = if (src.isFlagged) sem.coral else sem.muted,
                                        modifier = Modifier.size(16.dp),
                                    )
                                }
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                CredibilityBadge(src.credibilityTier)
                                FetchStatusBadge(src.fetchStatus)
                                Text(
                                    fresh.label,
                                    fontSize = 10.5.sp,
                                    fontFamily = FontFamily.Monospace,
                                    color = if (fresh.isOutdated) sem.coral else sem.muted,
                                )
                            }
                        }
                    }
                }
            }
        } else {
            // Evidence Bank sub-tab
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                if (starredQuotes.isEmpty()) {
                    item {
                        Text(
                            "No saved quotes yet. Tap any passage in Reader to highlight it into your Evidence Bank.",
                            color = sem.muted,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(16.dp),
                        )
                    }
                } else {
                    items(starredQuotes, key = { it.id }) { p ->
                        val src = sourcesById[p.sourceId]
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = sem.amberBg,
                            border = BorderStroke(1.dp, sem.amber.copy(alpha = 0.45f)),
                        ) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(
                                        p.themeTag ?: "Quote",
                                        fontSize = 10.5.sp,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.Bold,
                                        color = sem.amber,
                                    )
                                    Icon(Icons.Filled.FormatQuote, contentDescription = null, tint = sem.amber, modifier = Modifier.size(14.dp))
                                }
                                Text(
                                    "\"${p.text}\"",
                                    fontFamily = FontFamily.Serif,
                                    fontStyle = FontStyle.Italic,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = sem.ink,
                                )
                                Text(src?.title ?: "Saved source", fontSize = 11.sp, color = sem.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                p.userNote?.let {
                                    Text("Note: $it", fontSize = 11.5.sp, color = sem.ink.copy(alpha = 0.85f))
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedButton(onClick = { onJumpToPassage(p.id) }) {
                                        Icon(Icons.Filled.OpenInNew, contentDescription = null, modifier = Modifier.size(14.dp))
                                        Text("Open", fontSize = 11.sp)
                                    }
                                    OutlinedButton(onClick = {
                                        clipboard.setText(AnnotatedString("\"${p.text}\" — ${src?.title ?: "Source"}"))
                                        onNotify("Quote copied")
                                    }) {
                                        Icon(Icons.Filled.ContentCopy, contentDescription = null, modifier = Modifier.size(14.dp))
                                        Text("Copy", fontSize = 11.sp)
                                    }
                                    Button(onClick = { onSendQuoteToBrief(p.text, listOf(p.id)) }) {
                                        Text("To Brief", fontSize = 11.sp)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
