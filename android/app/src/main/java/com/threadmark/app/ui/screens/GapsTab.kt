package com.threadmark.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import com.threadmark.app.data.local.BlindSpotEntity
import com.threadmark.app.data.local.ConflictResolution
import com.threadmark.app.data.local.ContradictionEntity
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.data.local.WorkspaceMode
import com.threadmark.app.ui.components.StatusPill
import com.threadmark.app.ui.theme.LocalSemanticColors

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun GapsTab(
    mode: WorkspaceMode,
    contradictions: List<ContradictionEntity>,
    blindSpots: List<BlindSpotEntity>,
    sources: List<SourceEntity>,
    onResolveConflict: (String, ConflictResolution) -> Unit,
    onDismissBlindSpot: (String) -> Unit,
    onJumpToPassage: (String) -> Unit,
    onNotify: (String) -> Unit,
) {
    val sem = LocalSemanticColors.current
    val clipboard = LocalClipboardManager.current
    val sourcesById = sources.associateBy { it.id }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // Creator Mode Timeline View
        if (mode == WorkspaceMode.CREATOR && sources.isNotEmpty()) {
            item {
                Text("CHRONOLOGICAL TIMELINE", fontSize = 11.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = sem.teal)
            }
            items(sources.sortedBy { it.publishedDate ?: it.addedAt }, key = { "tl-${it.id}" }) { src ->
                Surface(shape = RoundedCornerShape(10.dp), color = sem.surface, border = BorderStroke(1.dp, sem.border)) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text(src.title, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, color = sem.ink)
                        Text(src.credibilityTier.name.replace('_', ' '), fontSize = 10.5.sp, fontFamily = FontFamily.Monospace, color = sem.muted)
                    }
                }
            }
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text("CONTRADICTION FINDER", fontSize = 11.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = sem.coral)
                Text(
                    "${contradictions.count { it.resolution == ConflictResolution.UNRESOLVED }} Unresolved Disagreements",
                    style = MaterialTheme.typography.titleMedium,
                    fontFamily = FontFamily.Serif,
                    color = sem.ink,
                )
            }
        }

        items(contradictions, key = { it.id }) { con ->
            val srcA = sourcesById[con.sourceAId]
            val srcB = sourcesById[con.sourceBId]
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = sem.surface,
                border = BorderStroke(1.dp, if (con.resolution == ConflictResolution.UNRESOLVED) sem.coral.copy(alpha = 0.55f) else sem.border),
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(con.topic, fontWeight = FontWeight.SemiBold, color = sem.ink, modifier = Modifier.weight(1f))
                        StatusPill(
                            con.resolution.name.replace('_', ' '),
                            if (con.resolution == ConflictResolution.UNRESOLVED) sem.coral else sem.teal,
                            if (con.resolution == ConflictResolution.UNRESOLVED) sem.coralBg else sem.tealBg,
                        )
                    }

                    // Source A
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("SOURCE A · ${srcA?.title ?: "Saved source"}", fontSize = 10.5.sp, fontFamily = FontFamily.Monospace, color = sem.muted)
                        Text("\"${con.claimASummary}\"", fontFamily = FontFamily.Serif, fontStyle = FontStyle.Italic, color = sem.ink)
                        OutlinedButton(onClick = { onJumpToPassage(con.passageAId) }, contentPadding = PaddingValues(horizontal = 10.dp, vertical = 2.dp)) {
                            Text("Jump to Highlight", fontSize = 11.sp)
                        }
                    }

                    HorizontalDivider(color = sem.border)

                    // Source B
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("SOURCE B · ${srcB?.title ?: "Saved source"}", fontSize = 10.5.sp, fontFamily = FontFamily.Monospace, color = sem.muted)
                        Text("\"${con.claimBSummary}\"", fontFamily = FontFamily.Serif, fontStyle = FontStyle.Italic, color = sem.ink)
                        OutlinedButton(onClick = { onJumpToPassage(con.passageBId) }, contentPadding = PaddingValues(horizontal = 10.dp, vertical = 2.dp)) {
                            Text("Jump to Highlight", fontSize = 11.sp)
                        }
                    }

                    Surface(color = sem.surfaceSubtle, shape = RoundedCornerShape(8.dp)) {
                        Text("Likely reason: ${con.likelyReason}", fontSize = 12.sp, color = sem.ink.copy(alpha = 0.85f), modifier = Modifier.padding(10.dp))
                    }

                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Button(onClick = { onResolveConflict(con.id, ConflictResolution.PREFER_B) }) { Text("Prefer Newer", fontSize = 11.sp) }
                        OutlinedButton(onClick = { onResolveConflict(con.id, ConflictResolution.KEEP_BOTH) }) { Text("Keep Both", fontSize = 11.sp) }
                        OutlinedButton(onClick = { onResolveConflict(con.id, ConflictResolution.DISMISSED) }) { Text("Dismiss", fontSize = 11.sp) }
                    }
                }
            }
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp), modifier = Modifier.padding(top = 6.dp)) {
                Text("BLIND SPOTS & FRESHNESS", fontSize = 11.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = sem.amber)
                Text("What You Haven't Checked Yet", style = MaterialTheme.typography.titleMedium, fontFamily = FontFamily.Serif, color = sem.ink)
            }
        }

        items(blindSpots, key = { it.id }) { spot ->
            Surface(shape = RoundedCornerShape(12.dp), color = sem.surface, border = BorderStroke(1.dp, sem.border)) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        StatusPill(spot.category.name.replace('_', ' '), sem.amber, sem.amberBg)
                        IconButton(onClick = { onDismissBlindSpot(spot.id) }, modifier = Modifier.size(28.dp)) {
                            Icon(Icons.Filled.VisibilityOff, contentDescription = "Dismiss blind spot", tint = sem.muted, modifier = Modifier.size(15.dp))
                        }
                    }
                    Text(spot.title, fontWeight = FontWeight.SemiBold, color = sem.ink)
                    Text(spot.description, style = MaterialTheme.typography.bodySmall, color = sem.muted)
                    OutlinedButton(
                        modifier = Modifier.fillMaxWidth(),
                        onClick = {
                            clipboard.setText(AnnotatedString(spot.suggestedQuery))
                            onNotify("Search query copied")
                        },
                    ) {
                        Icon(Icons.Filled.ContentCopy, contentDescription = null, modifier = Modifier.size(14.dp))
                        Text(spot.suggestedQuery, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(start = 6.dp), fontSize = 11.sp)
                    }
                }
            }
        }
    }
}
