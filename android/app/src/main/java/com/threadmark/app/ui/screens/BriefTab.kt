package com.threadmark.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.Undo
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.threadmark.app.data.local.BriefBlockEntity
import com.threadmark.app.data.local.BriefSectionEntity
import com.threadmark.app.data.local.BriefSnapshotEntity
import com.threadmark.app.data.local.ComparisonMatrixEntity
import com.threadmark.app.data.local.MatrixEntityDto
import com.threadmark.app.data.local.MatrixRowDto
import com.threadmark.app.data.local.PassageEntity
import com.threadmark.app.data.local.PendingBriefDiffEntity
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.domain.UrlAndTextEngine
import com.threadmark.app.ui.components.CitationBadge
import com.threadmark.app.ui.components.SupportBadge
import com.threadmark.app.ui.theme.LocalSemanticColors
import kotlinx.serialization.json.Json

private val matrixJson = Json { ignoreUnknownKeys = true }

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun BriefTab(
    sections: List<BriefSectionEntity>,
    blocks: List<BriefBlockEntity>,
    pendingDiffs: List<PendingBriefDiffEntity>,
    snapshot: BriefSnapshotEntity?,
    sources: List<SourceEntity>,
    passagesById: Map<String, PassageEntity>,
    matrix: ComparisonMatrixEntity?,
    onOpenDiffSheet: () -> Unit,
    onUndoMerge: () -> Unit,
    onPeekCitation: (String) -> Unit,
    onUpdateBlock: (BriefBlockEntity, String) -> Unit,
    onToggleBlockLock: (BriefBlockEntity) -> Unit,
    onToggleSectionLock: (BriefSectionEntity) -> Unit,
    onDeleteBlock: (String) -> Unit,
    onAddBlock: (String, List<String>, String) -> Unit,
    onToggleMatrixBest: (String, String) -> Unit,
) {
    val sem = LocalSemanticColors.current
    var subTab by remember { mutableIntStateOf(0) }
    val sourceNumById = remember(sources) { sources.mapIndexed { i, s -> s.id to (i + 1) }.toMap() }
    val blocksBySection = remember(blocks) { blocks.groupBy { it.sectionId } }

    var editingBlockId by remember { mutableStateOf<String?>(null) }
    var draftText by remember { mutableStateOf("") }
    var addingSectionId by remember { mutableStateOf<String?>(null) }
    var newNote by remember { mutableStateOf("") }
    var compareTwoOnly by remember { mutableStateOf(false) }

    Column(modifier = Modifier.fillMaxSize()) {
        TabRow(selectedTabIndex = subTab, containerColor = sem.surface) {
            Tab(selected = subTab == 0, onClick = { subTab = 0 }, text = { Text("Living Brief") })
            Tab(selected = subTab == 1, onClick = { subTab = 1 }, text = { Text("Compare") })
        }

        if (subTab == 0) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(14.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                if (pendingDiffs.isNotEmpty()) {
                    item {
                        Surface(
                            modifier = Modifier.fillMaxWidth().clickable(onClick = onOpenDiffSheet),
                            shape = RoundedCornerShape(12.dp),
                            color = sem.amberBg,
                            border = BorderStroke(1.dp, sem.amber.copy(alpha = 0.55f)),
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    "${pendingDiffs.size} suggested update(s) ready",
                                    fontWeight = FontWeight.SemiBold,
                                    color = sem.amber,
                                    fontSize = 13.sp,
                                )
                                Text("Review", fontWeight = FontWeight.Bold, color = sem.ink, fontSize = 12.sp)
                            }
                        }
                    }
                }

                if (snapshot != null) {
                    item {
                        Surface(shape = RoundedCornerShape(10.dp), color = sem.surfaceSubtle, border = BorderStroke(1.dp, sem.border)) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(snapshot.reasonLabel, fontSize = 11.5.sp, color = sem.muted)
                                TextButton(onClick = onUndoMerge) {
                                    Icon(Icons.Filled.Undo, contentDescription = null, modifier = Modifier.size(14.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text("Undo", fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }

                items(sections, key = { it.id }) { sec ->
                    val secBlocks = blocksBySection[sec.id].orEmpty().sortedBy { it.sortOrder }
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(sec.heading, style = MaterialTheme.typography.titleMedium, fontFamily = FontFamily.Serif, color = sem.ink)
                                if (sec.lockedByUser) {
                                    Icon(Icons.Filled.Lock, contentDescription = "Section locked", tint = sem.amber, modifier = Modifier.size(14.dp))
                                }
                            }
                            IconButton(onClick = { onToggleSectionLock(sec) }, modifier = Modifier.size(30.dp)) {
                                Icon(
                                    if (sec.lockedByUser) Icons.Filled.Lock else Icons.Filled.LockOpen,
                                    contentDescription = "Toggle section lock",
                                    tint = if (sec.lockedByUser) sem.amber else sem.muted,
                                    modifier = Modifier.size(16.dp),
                                )
                            }
                        }

                        secBlocks.forEach { block ->
                            val cids = UrlAndTextEngine.decodeStringList(block.citationIdsJson)
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = sem.surface,
                                border = BorderStroke(1.dp, if (block.supportStatus.name == "NEEDS_SOURCE") sem.amber.copy(alpha = 0.6f) else sem.border),
                            ) {
                                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    if (editingBlockId == block.id) {
                                        OutlinedTextField(
                                            value = draftText,
                                            onValueChange = { draftText = it },
                                            modifier = Modifier.fillMaxWidth(),
                                            minLines = 2,
                                        )
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Button(onClick = {
                                                if (draftText.isNotBlank()) onUpdateBlock(block, draftText)
                                                editingBlockId = null
                                            }) { Text("Save & Lock", fontSize = 12.sp) }
                                            OutlinedButton(onClick = { editingBlockId = null }) { Text("Cancel", fontSize = 12.sp) }
                                        }
                                    } else {
                                        Text(
                                            block.text,
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = sem.ink,
                                            modifier = Modifier.clickable {
                                                editingBlockId = block.id
                                                draftText = block.text
                                            },
                                        )
                                        FlowRow(
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalArrangement = Arrangement.spacedBy(4.dp),
                                        ) {
                                            cids.forEach { pid ->
                                                val p = passagesById[pid]
                                                val sNum = p?.let { sourceNumById[it.sourceId] } ?: 0
                                                val label = if (p?.timestampMs != null) "$sNum·${UrlAndTextEngine.formatTimestamp(p.timestampMs)}" else "$sNum"
                                                CitationBadge(label = label, onClick = { onPeekCitation(pid) })
                                            }
                                            SupportBadge(block.supportStatus)
                                        }
                                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                                            IconButton(onClick = { onToggleBlockLock(block) }, modifier = Modifier.size(28.dp)) {
                                                Icon(
                                                    if (block.lockedByUser) Icons.Filled.Lock else Icons.Filled.LockOpen,
                                                    contentDescription = "Lock block",
                                                    tint = if (block.lockedByUser) sem.amber else sem.muted,
                                                    modifier = Modifier.size(14.dp),
                                                )
                                            }
                                            IconButton(onClick = { onDeleteBlock(block.id) }, modifier = Modifier.size(28.dp)) {
                                                Icon(Icons.Filled.Delete, contentDescription = "Delete block", tint = sem.muted, modifier = Modifier.size(14.dp))
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        if (addingSectionId == sec.id) {
                            OutlinedTextField(
                                value = newNote,
                                onValueChange = { newNote = it },
                                modifier = Modifier.fillMaxWidth(),
                                placeholder = { Text("Add claim or personal note…") },
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(onClick = {
                                    if (newNote.isNotBlank()) onAddBlock(newNote.trim(), emptyList(), sec.id)
                                    newNote = ""
                                    addingSectionId = null
                                }) { Text("Add", fontSize = 12.sp) }
                                OutlinedButton(onClick = { addingSectionId = null }) { Text("Cancel", fontSize = 12.sp) }
                            }
                        } else {
                            TextButton(onClick = { addingSectionId = sec.id }) {
                                Text("+ Add note to ${sec.heading}", fontSize = 12.sp)
                            }
                        }
                    }
                }
            }
        } else {
            // Mobile-Friendly Comparison Matrix with Sticky Attribute Column + "Compare 2" toggle
            val entities = remember(matrix) {
                matrix?.let { runCatching { matrixJson.decodeFromString<List<MatrixEntityDto>>(it.entitiesJson) }.getOrNull() }.orEmpty()
            }
            val rows = remember(matrix) {
                matrix?.let { runCatching { matrixJson.decodeFromString<List<MatrixRowDto>>(it.rowsJson) }.getOrNull() }.orEmpty()
            }
            val visibleEntities = if (compareTwoOnly && entities.size > 2) entities.take(2) else entities

            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                item {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(matrix?.title ?: "Comparison Matrix", style = MaterialTheme.typography.titleMedium, fontFamily = FontFamily.Serif, color = sem.ink)
                        if (entities.size > 2) {
                            OutlinedButton(onClick = { compareTwoOnly = !compareTwoOnly }) {
                                Text(if (compareTwoOnly) "Show All (${entities.size})" else "Compare 2", fontSize = 11.sp)
                            }
                        }
                    }
                }

                items(rows, key = { it.id }) { row ->
                    Surface(shape = RoundedCornerShape(12.dp), color = sem.surface, border = BorderStroke(1.dp, sem.border)) {
                        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(row.label.uppercase(), fontSize = 11.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = sem.teal)
                            Row(
                                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                visibleEntities.forEach { ent ->
                                    val cell = row.cells[ent.id]
                                    Surface(
                                        modifier = Modifier.width(152.dp).clickable { onToggleMatrixBest(row.id, ent.id) },
                                        shape = RoundedCornerShape(8.dp),
                                        color = if (cell?.isBest == true) sem.tealBg else sem.surfaceSubtle,
                                        border = BorderStroke(1.dp, if (cell?.isBest == true) sem.teal.copy(alpha = 0.55f) else sem.border),
                                    ) {
                                        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Text(ent.name, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = sem.muted)
                                                if (cell?.isBest == true) Icon(Icons.Filled.EmojiEvents, contentDescription = "Best", tint = sem.teal, modifier = Modifier.size(13.dp))
                                            }
                                            Text(cell?.value?.ifBlank { "—" } ?: "—", fontSize = 13.sp, fontWeight = if (cell?.isBest == true) FontWeight.Bold else FontWeight.Normal, color = sem.ink)
                                            if (cell != null && cell.citationIds.isNotEmpty()) {
                                                FlowRow(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                                    cell.citationIds.forEach { pid ->
                                                        val sNum = passagesById[pid]?.let { sourceNumById[it.sourceId] } ?: 0
                                                        CitationBadge(label = "$sNum", onClick = { onPeekCitation(pid) })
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
            }
        }
    }
}
