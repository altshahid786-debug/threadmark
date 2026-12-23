package com.threadmark.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.threadmark.app.data.local.ChatMessageEntity
import com.threadmark.app.data.local.PassageEntity
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.domain.UrlAndTextEngine
import com.threadmark.app.ui.components.CitationBadge
import com.threadmark.app.ui.components.StatusPill
import com.threadmark.app.ui.theme.LocalSemanticColors

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ChatTab(
    messages: List<ChatMessageEntity>,
    sources: List<SourceEntity>,
    passagesById: Map<String, PassageEntity>,
    onAsk: (String, Boolean) -> Unit,
    onPeekCitation: (String) -> Unit,
    onAddToBrief: (String, List<String>) -> Unit,
) {
    val sem = LocalSemanticColors.current
    var input by remember { mutableStateOf("") }
    var allowGeneral by remember { mutableStateOf(false) }
    val sourceNumById = remember(sources) { sources.mapIndexed { i, s -> s.id to (i + 1) }.toMap() }

    Column(modifier = Modifier.fillMaxSize().imePadding()) {
        // Offline Grounding Status Bar
        Surface(color = sem.surfaceSubtle, border = BorderStroke(0.5.dp, sem.border)) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                    Icon(Icons.Filled.Shield, contentDescription = null, tint = sem.teal, modifier = Modifier.size(14.dp))
                    Text("Offline source retrieval", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = sem.teal)
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = allowGeneral, onCheckedChange = { allowGeneral = it }, modifier = Modifier.size(24.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Allow general", fontSize = 11.sp, color = sem.muted)
                }
            }
        }

        LazyColumn(
            modifier = Modifier.weight(1f).fillMaxWidth(),
            contentPadding = PaddingValues(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (messages.isEmpty()) {
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Ask strictly across your saved offline passages.", color = sem.muted, style = MaterialTheme.typography.bodySmall)
                        listOf("Which option has the best benchmark?", "Summarize key conflicts or caveats.").forEach { q ->
                            OutlinedButton(onClick = { onAsk(q, allowGeneral) }, modifier = Modifier.fillMaxWidth()) {
                                Text(q, fontSize = 12.sp)
                            }
                        }
                    }
                }
            }

            items(messages, key = { it.id }) { msg ->
                val cids = UrlAndTextEngine.decodeStringList(msg.citationIdsJson)
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = when {
                        msg.isUser -> sem.ink
                        msg.usedGeneralKnowledge -> sem.indigoBg
                        else -> sem.surface
                    },
                    border = BorderStroke(1.dp, if (msg.isUser) sem.ink else sem.border),
                    modifier = Modifier.fillMaxWidth(if (msg.isUser) 0.88f else 0.96f),
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (!msg.isUser && msg.usedGeneralKnowledge) {
                            StatusPill("General Knowledge (Unverified)", sem.indigo, sem.indigoBg)
                        }
                        Text(
                            msg.content,
                            style = MaterialTheme.typography.bodyMedium,
                            color = if (msg.isUser) sem.paper else sem.ink,
                        )
                        if (!msg.isUser) {
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                cids.forEach { pid ->
                                    val sNum = passagesById[pid]?.let { sourceNumById[it.sourceId] } ?: 0
                                    CitationBadge(label = "$sNum", onClick = { onPeekCitation(pid) })
                                }
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    if (cids.isEmpty()) "Uncited" else "${cids.size} quote anchor(s)",
                                    fontSize = 10.5.sp,
                                    fontFamily = FontFamily.Monospace,
                                    color = sem.muted,
                                )
                                OutlinedButton(onClick = { onAddToBrief(msg.content, cids) }, contentPadding = PaddingValues(horizontal = 10.dp, vertical = 2.dp)) {
                                    Icon(Icons.Filled.Add, contentDescription = null, modifier = Modifier.size(13.dp))
                                    Text("Add to Brief", fontSize = 11.sp)
                                }
                            }
                        }
                    }
                }
            }
        }

        Surface(color = sem.surface, border = BorderStroke(0.5.dp, sem.border)) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedTextField(
                    value = input,
                    onValueChange = { input = it },
                    modifier = Modifier.weight(1f),
                    singleLine = true,
                    placeholder = { Text("Ask saved sources…") },
                )
                IconButton(
                    enabled = input.isNotBlank(),
                    onClick = {
                        onAsk(input.trim(), allowGeneral)
                        input = ""
                    },
                ) {
                    Icon(Icons.Filled.Send, contentDescription = "Send question", tint = if (input.isNotBlank()) sem.teal else sem.muted)
                }
            }
        }
    }
}
