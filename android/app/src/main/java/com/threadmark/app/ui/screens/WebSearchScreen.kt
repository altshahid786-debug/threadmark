package com.threadmark.app.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.BookmarkAdded
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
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
import com.threadmark.app.data.local.CachedSearchEntity
import com.threadmark.app.data.local.OnlineSearchResultDto
import com.threadmark.app.data.local.SearchProviderType
import com.threadmark.app.domain.OnlineSearchEngine
import com.threadmark.app.ui.components.CredibilityBadge
import com.threadmark.app.ui.theme.LocalSemanticColors
import java.net.URLEncoder

enum class WebSearchMode { NONE, CACHED, LIVE, FUZZY_OFFLINE }

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun WebSearchScreen(
    query: String,
    results: List<OnlineSearchResultDto>,
    cachedSearches: List<CachedSearchEntity>,
    savedUrls: Set<String>,
    statusText: String,
    mode: WebSearchMode,
    searchedAtMs: Long?,
    isLoading: Boolean,
    isOnline: Boolean,
    targetProjectTitle: String?,
    onQueryChange: (String) -> Unit,
    onSearch: (String, Boolean) -> Unit,
    onOpenCached: (CachedSearchEntity) -> Unit,
    onDeleteCached: (String) -> Unit,
    onSaveOffline: (OnlineSearchResultDto) -> Unit,
    onOpenUrl: (String) -> Unit,
    onBack: () -> Unit,
) {
    val sem = LocalSemanticColors.current
    var providerFilter by remember { mutableStateOf<SearchProviderType?>(null) }

    BackHandler(onBack = onBack)

    val filtered = remember(results, providerFilter) {
        if (providerFilter == null) results else results.filter { it.provider == providerFilter }
    }

    Scaffold(
        containerColor = sem.paper,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(containerColor = sem.surface, titleContentColor = sem.ink),
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                title = {
                    Column {
                        Text("Internet Search", fontFamily = FontFamily.Serif, fontWeight = FontWeight.SemiBold, maxLines = 1)
                        Text(
                            if (targetProjectTitle != null) "Saving to $targetProjectTitle" else "Saving to Quick Inbox",
                            fontSize = 11.sp,
                            color = sem.muted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                },
                actions = {
                    Surface(
                        shape = RoundedCornerShape(20.dp),
                        color = if (isOnline) sem.tealBg else sem.amberBg,
                        modifier = Modifier.padding(end = 12.dp),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Icon(
                                if (isOnline) Icons.Filled.CloudDone else Icons.Filled.CloudOff,
                                contentDescription = null,
                                tint = if (isOnline) sem.teal else sem.amber,
                                modifier = Modifier.size(13.dp),
                            )
                            Text(
                                if (isOnline) "Online" else "Offline",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (isOnline) sem.teal else sem.amber,
                            )
                        }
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
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = query,
                        onValueChange = onQueryChange,
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                        placeholder = { Text("Search whole web, Wikipedia & papers…") },
                        trailingIcon = {
                            if (query.isNotEmpty()) {
                                IconButton(onClick = { onQueryChange("") }) {
                                    Icon(Icons.Filled.Close, contentDescription = "Clear search")
                                }
                            }
                        },
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            enabled = query.isNotBlank() && !isLoading,
                            onClick = { providerFilter = null; onSearch(query, false) },
                            modifier = Modifier.weight(1f),
                        ) {
                            if (isLoading) {
                                CircularProgressIndicator(modifier = Modifier.size(15.dp), strokeWidth = 2.dp, color = sem.surface)
                            } else {
                                Icon(Icons.Filled.Language, contentDescription = null, modifier = Modifier.size(16.dp))
                            }
                            Spacer(Modifier.width(6.dp))
                            Text(if (isLoading) "Searching…" else "Search & Cache")
                        }
                        if (isOnline && query.isNotBlank() && (mode == WebSearchMode.CACHED || mode == WebSearchMode.FUZZY_OFFLINE)) {
                            OutlinedButton(
                                enabled = !isLoading,
                                onClick = { providerFilter = null; onSearch(query, true) },
                            ) {
                                Icon(Icons.Filled.Refresh, contentDescription = null, modifier = Modifier.size(15.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("Refresh")
                            }
                        }
                    }

                    if (query.isNotBlank()) {
                        val enc = remember(query) { URLEncoder.encode(query.trim(), "UTF-8") }
                        Row(
                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text("Open web:", fontSize = 11.sp, color = sem.muted, fontFamily = FontFamily.Monospace)
                            OutlinedButton(onClick = { onOpenUrl("https://www.google.com/search?q=$enc") }, contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)) {
                                Text("Google", fontSize = 11.sp)
                            }
                            OutlinedButton(onClick = { onOpenUrl("https://duckduckgo.com/?q=$enc") }, contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)) {
                                Text("DuckDuckGo", fontSize = 11.sp)
                            }
                            OutlinedButton(onClick = { onOpenUrl("https://scholar.google.com/scholar?q=$enc") }, contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)) {
                                Text("Scholar", fontSize = 11.sp)
                            }
                        }
                    }
                }
            }

            // Saved Offline Search Vault History
            if (cachedSearches.isNotEmpty()) {
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Icon(Icons.Filled.History, contentDescription = null, tint = sem.amber, modifier = Modifier.size(14.dp))
                            Text(
                                "SAVED OFFLINE SEARCHES (${cachedSearches.size})",
                                fontSize = 10.5.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold,
                                color = sem.muted,
                            )
                        }
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            cachedSearches.take(10).forEach { rec ->
                                val selected = OnlineSearchEngine.normalizeQuery(query) == rec.normalizedQuery
                                Surface(
                                    shape = RoundedCornerShape(20.dp),
                                    color = if (selected) sem.amberBg else sem.surface,
                                    border = BorderStroke(1.dp, if (selected) sem.amber else sem.border),
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(start = 10.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
                                    ) {
                                        Text(
                                            "${rec.displayQuery} (${rec.resultCount})",
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.Medium,
                                            color = sem.ink,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier.clickable { providerFilter = null; onOpenCached(rec) },
                                        )
                                        IconButton(
                                            onClick = { onDeleteCached(rec.normalizedQuery) },
                                            modifier = Modifier.size(22.dp),
                                        ) {
                                            Icon(Icons.Filled.Close, contentDescription = "Delete cached search", tint = sem.muted, modifier = Modifier.size(12.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (mode != WebSearchMode.NONE && statusText.isNotBlank()) {
                item {
                    val ageText = searchedAtMs?.let { ms ->
                        val mins = ((System.currentTimeMillis() - ms) / 60_000L).coerceAtLeast(0L)
                        when {
                            mins < 1 -> "just now"
                            mins < 60 -> "${mins}m ago"
                            mins < 1440 -> "${mins / 60}h ago"
                            else -> "${mins / 1440}d ago"
                        }
                    }
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = if (mode == WebSearchMode.LIVE) sem.tealBg else sem.amberBg,
                        border = BorderStroke(1.dp, (if (mode == WebSearchMode.LIVE) sem.teal else sem.amber).copy(alpha = 0.35f)),
                    ) {
                        Text(
                            when (mode) {
                                WebSearchMode.CACHED -> "Offline Vault Hit (${ageText ?: "saved"}) — $statusText"
                                WebSearchMode.FUZZY_OFFLINE -> "Offline Vault — $statusText"
                                else -> "Live & Cached Offline — $statusText"
                            },
                            fontSize = 12.sp,
                            color = if (mode == WebSearchMode.LIVE) sem.teal else sem.amber,
                            modifier = Modifier.fillMaxWidth().padding(10.dp),
                        )
                    }
                }
            }

            if (results.isNotEmpty()) {
                item {
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        FilterChip(
                            selected = providerFilter == null,
                            onClick = { providerFilter = null },
                            label = { Text("All (${results.size})") },
                        )
                        listOf(
                            SearchProviderType.WEB to "Web",
                            SearchProviderType.WIKIPEDIA to "Wikipedia",
                            SearchProviderType.OPENALEX to "Papers",
                            SearchProviderType.HACKERNEWS to "Community",
                        ).forEach { (type, lbl) ->
                            val cnt = results.count { it.provider == type }
                            if (cnt > 0) {
                                FilterChip(
                                    selected = providerFilter == type,
                                    onClick = { providerFilter = if (providerFilter == type) null else type },
                                    label = { Text("$lbl ($cnt)") },
                                )
                            }
                        }
                    }
                }

                items(filtered, key = { it.id }) { res ->
                    val isSaved = res.url.trimEnd('/').lowercase() in savedUrls
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = sem.surface,
                        border = BorderStroke(1.dp, sem.border),
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                CredibilityBadge(res.credibilityTier)
                                Text(
                                    "${res.provider.name.lowercase().replaceFirstChar { it.uppercase() }} · ${res.domain}",
                                    fontSize = 10.5.sp,
                                    fontFamily = FontFamily.Monospace,
                                    color = sem.muted,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Text(res.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold, color = sem.ink)
                            Text(res.snippet, style = MaterialTheme.typography.bodySmall, color = sem.muted, maxLines = 4, overflow = TextOverflow.Ellipsis)
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton(onClick = { onOpenUrl(res.url) }, modifier = Modifier.weight(1f)) {
                                    Icon(Icons.Filled.OpenInBrowser, contentDescription = null, modifier = Modifier.size(15.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text("Open", fontSize = 12.sp)
                                }
                                Button(
                                    onClick = { onSaveOffline(res) },
                                    modifier = Modifier.weight(1.25f),
                                ) {
                                    Icon(
                                        if (isSaved) Icons.Filled.BookmarkAdded else Icons.Filled.Download,
                                        contentDescription = null,
                                        modifier = Modifier.size(15.dp),
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Text(if (isSaved) "Saved Offline" else "Save Offline", fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }
            } else if (!isLoading && mode == WebSearchMode.NONE) {
                item {
                    Surface(shape = RoundedCornerShape(16.dp), color = sem.surface, border = BorderStroke(1.dp, sem.border)) {
                        Column(
                            modifier = Modifier.fillMaxWidth().padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(Icons.Filled.Language, contentDescription = null, tint = sem.teal, modifier = Modifier.size(32.dp))
                            Text("Search the whole internet once", style = MaterialTheme.typography.titleMedium, fontFamily = FontFamily.Serif, color = sem.ink)
                            Text(
                                "Every search across DuckDuckGo Web, Wikipedia, OpenAlex papers, and Hacker News is saved inside Room automatically so you can view results later in Airplane Mode without repeating searches.",
                                style = MaterialTheme.typography.bodySmall,
                                color = sem.muted,
                            )
                        }
                    }
                }
            }

            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}
