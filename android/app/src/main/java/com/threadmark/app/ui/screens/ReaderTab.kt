package com.threadmark.app.ui.screens

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.QuestionAnswer
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material.icons.outlined.StarOutline
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.threadmark.app.data.local.FetchStatus
import com.threadmark.app.data.local.PassageEntity
import com.threadmark.app.data.local.ReaderTheme
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.data.preferences.UserSettings
import com.threadmark.app.domain.UrlAndTextEngine
import com.threadmark.app.ui.CitationJumpState
import com.threadmark.app.ui.components.CredibilityBadge
import com.threadmark.app.ui.components.FetchStatusBadge
import com.threadmark.app.ui.theme.LocalSemanticColors
import kotlinx.coroutines.delay

@Composable
fun ReaderTab(
    source: SourceEntity?,
    passages: List<PassageEntity>,
    settings: UserSettings,
    jumpState: CitationJumpState?,
    freshnessThresholdMonths: Int,
    onToggleStar: (PassageEntity) -> Unit,
    onSendToBrief: (String, List<String>) -> Unit,
    onAskAbout: (String) -> Unit,
    onOpenReaderSettings: () -> Unit,
    onOpenManualPaste: (SourceEntity) -> Unit,
    onReturnFromJump: () -> Unit,
    onSaveScrollState: (String, Float, String?) -> Unit,
) {
    val sem = LocalSemanticColors.current
    val haptic = LocalHapticFeedback.current
    val listState = rememberLazyListState()
    var pulsingId by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(jumpState?.nonce, source?.id, passages) {
        if (jumpState != null && source != null && jumpState.sourceId == source.id) {
            val idx = passages.indexOfFirst { it.id == jumpState.passageId }
            if (idx >= 0) {
                listState.animateScrollToItem(idx + 1)
                pulsingId = jumpState.passageId
                delay(2200)
                pulsingId = null
            }
        }
    }

    LaunchedEffect(listState.firstVisibleItemIndex, source?.id) {
        if (source != null && passages.isNotEmpty()) {
            val idx = (listState.firstVisibleItemIndex - 1).coerceIn(0, passages.lastIndex)
            val pct = (idx + 1).toFloat() / passages.size.toFloat()
            onSaveScrollState(source.id, pct, passages[idx].id)
        }
    }

    if (source == null) {
        Column(
            modifier = Modifier.fillMaxSize().padding(32.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text("Pick a source to read offline", style = MaterialTheme.typography.titleMedium, fontFamily = FontFamily.Serif, color = sem.ink)
            Spacer(Modifier.height(6.dp))
            Text("Every saved passage, highlight, and transcript works in Airplane Mode.", style = MaterialTheme.typography.bodySmall, color = sem.muted)
        }
        return
    }

    val (surfaceBg, textInk) = when (settings.readerTheme) {
        ReaderTheme.PAPER -> sem.paper to sem.ink
        ReaderTheme.SEPIA -> sem.sepiaBg to sem.sepiaInk
        ReaderTheme.DARK -> Color(0xFF111318) to Color(0xFFF3F4F6)
    }
    val readerFont = if (settings.readerFontSerif) FontFamily.Serif else FontFamily.SansSerif
    val fresh = UrlAndTextEngine.freshness(source.publishedDate, freshnessThresholdMonths)

    Column(modifier = Modifier.fillMaxSize().background(surfaceBg)) {
        // Slim Reader Toolbar
        Surface(color = sem.surface, border = BorderStroke(0.5.dp, sem.border)) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    FetchStatusBadge(source.fetchStatus)
                    Text(
                        "~${(source.cachedSizeBytes / 1024L).coerceAtLeast(1L)} KB offline",
                        fontSize = 10.5.sp,
                        fontFamily = FontFamily.Monospace,
                        color = sem.muted,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (jumpState != null && jumpState.sourceId == source.id) {
                        OutlinedButton(onClick = onReturnFromJump, contentPadding = PaddingValues(horizontal = 10.dp, vertical = 2.dp)) {
                            Icon(Icons.Filled.ArrowBack, contentDescription = null, modifier = Modifier.size(13.dp))
                            Text("Back", fontSize = 11.sp)
                        }
                    }
                    IconButton(onClick = onOpenReaderSettings) {
                        Icon(Icons.Filled.Tune, contentDescription = "Reader typography settings", tint = sem.ink)
                    }
                }
            }
        }

        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = 18.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(bottom = 8.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        CredibilityBadge(source.credibilityTier)
                        Text(fresh.label, fontSize = 11.sp, fontFamily = FontFamily.Monospace, color = if (fresh.isOutdated) sem.coral else sem.muted)
                    }
                    Text(
                        source.title,
                        style = MaterialTheme.typography.headlineSmall,
                        fontFamily = FontFamily.Serif,
                        color = textInk,
                    )
                    source.author?.let {
                        Text("By $it", style = MaterialTheme.typography.bodySmall, color = sem.muted)
                    }

                    if (source.fetchStatus == FetchStatus.NEEDS_MANUAL_PASTE || source.fetchStatus == FetchStatus.FAILED || source.fetchStatus == FetchStatus.QUEUED_OFFLINE) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = sem.amberBg,
                            border = BorderStroke(1.dp, sem.amber.copy(alpha = 0.5f)),
                        ) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(
                                    source.fetchErrorReason ?: "Paste article text to index exact offline quotes.",
                                    fontSize = 12.sp,
                                    color = sem.ink,
                                )
                                Button(onClick = { onOpenManualPaste(source) }) {
                                    Text("Paste Article Text", fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }
            }

            itemsIndexed(passages, key = { _, p -> p.id }) { _, p ->
                val isPulsing = pulsingId == p.id
                val bgColor by animateColorAsState(
                    targetValue = when {
                        isPulsing -> sem.amber.copy(alpha = 0.35f)
                        p.isStarred -> sem.amberBg
                        else -> Color.Transparent
                    },
                    animationSpec = tween(durationMillis = 550),
                    label = "passagePulse",
                )

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(bgColor, RoundedCornerShape(10.dp))
                        .clickable {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            onToggleStar(p)
                        }
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        p.timestampMs?.let { ts ->
                            Text(
                                "[${UrlAndTextEngine.formatTimestamp(ts)}]",
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold,
                                color = sem.teal,
                                modifier = Modifier
                                    .background(sem.tealBg, RoundedCornerShape(4.dp))
                                    .padding(horizontal = 5.dp, vertical = 2.dp),
                            )
                        }
                        Text(
                            text = p.text,
                            fontFamily = readerFont,
                            fontSize = settings.readerFontSp.sp,
                            lineHeight = (settings.readerFontSp * 1.62f).sp,
                            color = textInk,
                            modifier = Modifier.weight(1f),
                        )
                    }

                    p.userNote?.let { note ->
                        Text("Note: $note", fontSize = 12.sp, color = sem.amber, fontWeight = FontWeight.Medium)
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        IconButton(
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                onToggleStar(p)
                            },
                            modifier = Modifier.size(30.dp),
                        ) {
                            Icon(
                                if (p.isStarred) Icons.Filled.Star else Icons.Outlined.StarOutline,
                                contentDescription = if (p.isStarred) "Unstar highlight" else "Highlight quote",
                                tint = if (p.isStarred) sem.amber else sem.muted,
                                modifier = Modifier.size(16.dp),
                            )
                        }
                        Text(
                            "To Brief",
                            fontSize = 11.5.sp,
                            color = sem.teal,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.clickable { onSendToBrief(p.text, listOf(p.id)) }.padding(horizontal = 4.dp, vertical = 2.dp),
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(3.dp),
                            modifier = Modifier.clickable { onAskAbout("Explain: ${p.text.take(90)}") }.padding(horizontal = 4.dp, vertical = 2.dp),
                        ) {
                            Icon(Icons.Filled.QuestionAnswer, contentDescription = null, tint = sem.muted, modifier = Modifier.size(13.dp))
                            Text("Ask", fontSize = 11.5.sp, color = sem.muted)
                        }
                    }
                }
            }

            item { Spacer(Modifier.height(28.dp)) }
        }
    }
}
