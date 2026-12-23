package com.threadmark.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.threadmark.app.data.local.AppThemeMode
import com.threadmark.app.data.local.BriefBlockEntity
import com.threadmark.app.data.local.BriefSectionEntity
import com.threadmark.app.data.local.ComparisonMatrixEntity
import com.threadmark.app.data.local.PassageEntity
import com.threadmark.app.data.local.PendingBriefDiffEntity
import com.threadmark.app.data.local.ProjectEntity
import com.threadmark.app.data.local.ReaderTheme
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.data.preferences.UserSettings
import com.threadmark.app.domain.CitationStyle
import com.threadmark.app.domain.ExportEngine
import com.threadmark.app.domain.UrlAndTextEngine
import com.threadmark.app.ui.theme.LocalSemanticColors

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CitationPeekSheet(
    passage: PassageEntity,
    source: SourceEntity?,
    freshnessThresholdMonths: Int,
    onOpenInReader: () -> Unit,
    onDismiss: () -> Unit,
) {
    val sem = LocalSemanticColors.current
    val fresh = UrlAndTextEngine.freshness(source?.publishedDate, freshnessThresholdMonths)
    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = sem.surface) {
        Column(modifier = Modifier.padding(horizontal = 20.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                source?.let { CredibilityBadge(it.credibilityTier) }
                Text(fresh.label, fontSize = 11.sp, fontFamily = FontFamily.Monospace, color = if (fresh.isOutdated) sem.coral else sem.muted)
            }
            Text(source?.title ?: "Saved Source", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, color = sem.ink)
            Surface(shape = RoundedCornerShape(10.dp), color = sem.amberBg, border = BorderStroke(1.dp, sem.amber.copy(alpha = 0.45f))) {
                Text(
                    "\"${passage.text}\"",
                    fontFamily = FontFamily.Serif,
                    fontStyle = FontStyle.Italic,
                    style = MaterialTheme.typography.bodyMedium,
                    color = sem.ink,
                    modifier = Modifier.padding(12.dp),
                )
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                TextButton(onClick = onDismiss) { Text("Close") }
                Button(onClick = onOpenInReader) { Text("Open in Reader") }
            }
            Spacer(Modifier.height(12.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PendingDiffSheet(
    diffs: List<PendingBriefDiffEntity>,
    sections: List<BriefSectionEntity>,
    onAccept: (String) -> Unit,
    onReject: (String) -> Unit,
    onAcceptAll: () -> Unit,
    onDismiss: () -> Unit,
) {
    val sem = LocalSemanticColors.current
    val secMap = sections.associateBy { it.id }
    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = sem.surface) {
        Column(
            modifier = Modifier.padding(horizontal = 20.dp, vertical = 10.dp).verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Pending Brief Updates", style = MaterialTheme.typography.titleMedium, fontFamily = FontFamily.Serif, color = sem.ink)
                Button(onClick = { onAcceptAll(); onDismiss() }) { Text("Accept All", fontSize = 12.sp) }
            }
            diffs.forEach { d ->
                Surface(shape = RoundedCornerShape(12.dp), color = sem.surfaceSubtle, border = BorderStroke(1.dp, sem.border)) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            "${d.action.name} · ${secMap[d.sectionId]?.heading ?: "Brief"}",
                            fontSize = 10.5.sp,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Bold,
                            color = sem.teal,
                        )
                        Text(d.afterText, style = MaterialTheme.typography.bodySmall, color = sem.ink)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { onAccept(d.id) }) { Text("Accept", fontSize = 11.sp) }
                            OutlinedButton(onClick = { onReject(d.id) }) { Text("Reject", fontSize = 11.sp) }
                        }
                    }
                }
            }
            Spacer(Modifier.height(18.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ExportSheet(
    project: ProjectEntity,
    sections: List<BriefSectionEntity>,
    blocks: List<BriefBlockEntity>,
    sources: List<SourceEntity>,
    passages: List<PassageEntity>,
    matrix: ComparisonMatrixEntity?,
    onSaveMarkdownSaf: (String) -> Unit,
    onSaveCsvSaf: (String) -> Unit,
    onSaveJsonSaf: (String) -> Unit,
    onPrintPdf: (String) -> Unit,
    onCopyRichHtml: (String, String) -> Unit,
    onNotify: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val sem = LocalSemanticColors.current
    val clipboard = LocalClipboardManager.current
    var citStyle by remember { mutableStateOf(CitationStyle.APA7) }
    val blocksBySec = remember(blocks) { blocks.groupBy { it.sectionId } }
    val passagesById = remember(passages) { passages.associateBy { it.id } }

    val markdown = remember(project, sections, blocks, sources, matrix) {
        ExportEngine.buildMarkdown(project, sections, blocksBySec, sources, passagesById, matrix)
    }
    val printableHtml = remember(project, sections, blocks, sources) {
        ExportEngine.buildPrintableHtml(project, sections, blocksBySec, sources, passagesById)
    }
    val bib = remember(sources, citStyle) {
        sources.joinToString("\n\n") { ExportEngine.formatCitation(it, citStyle) }
    }

    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = sem.surface) {
        Column(
            modifier = Modifier.padding(horizontal = 20.dp, vertical = 10.dp).verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text("Export Deliverable", style = MaterialTheme.typography.titleLarge, fontFamily = FontFamily.Serif, color = sem.ink)

            Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = { onSaveMarkdownSaf(markdown) }) { Text("Save .md") }
                Button(onClick = { onPrintPdf(printableHtml); onDismiss() }) { Text("Print PDF") }
                OutlinedButton(onClick = { onCopyRichHtml(printableHtml, markdown); onDismiss() }) { Text("Copy Docs/Word") }
                matrix?.let { m ->
                    OutlinedButton(onClick = { onSaveCsvSaf(ExportEngine.buildMatrixCsv(m)) }) { Text("Save CSV") }
                }
                OutlinedButton(onClick = {
                    onSaveJsonSaf(ExportEngine.buildBackupJson(project, sources, passages, sections, blocks))
                }) { Text("JSON Backup") }
            }

            Text("Bibliography Formatter", style = MaterialTheme.typography.titleSmall, color = sem.ink)
            Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                CitationStyle.entries.forEach { st ->
                    FilterChip(selected = citStyle == st, onClick = { citStyle = st }, label = { Text(st.name, fontSize = 11.sp) })
                }
            }
            Text(
                bib,
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace,
                color = sem.ink,
                modifier = Modifier.fillMaxWidth().background(sem.surfaceSubtle, RoundedCornerShape(8.dp)).padding(10.dp),
            )
            OutlinedButton(onClick = {
                clipboard.setText(AnnotatedString(bib))
                onNotify("Bibliography copied (${citStyle.name})")
            }) { Text("Copy Bibliography") }

            Text("Markdown Preview", style = MaterialTheme.typography.titleSmall, color = sem.ink)
            Text(
                markdown.take(900),
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace,
                color = sem.muted,
                modifier = Modifier.fillMaxWidth().background(sem.surfaceSubtle, RoundedCornerShape(8.dp)).padding(10.dp),
            )
            Spacer(Modifier.height(20.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReaderSettingsSheet(
    settings: UserSettings,
    onSetReaderTheme: (ReaderTheme) -> Unit,
    onSetSerif: (Boolean) -> Unit,
    onSetFontSp: (Float) -> Unit,
    onSetKeepOn: (Boolean) -> Unit,
    onDismiss: () -> Unit,
) {
    val sem = LocalSemanticColors.current
    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = sem.surface) {
        Column(modifier = Modifier.padding(horizontal = 20.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Reader Settings", style = MaterialTheme.typography.titleMedium, fontFamily = FontFamily.Serif, color = sem.ink)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ReaderTheme.entries.forEach { t ->
                    FilterChip(selected = settings.readerTheme == t, onClick = { onSetReaderTheme(t) }, label = { Text(t.name) })
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(selected = settings.readerFontSerif, onClick = { onSetSerif(true) }, label = { Text("Editorial Serif") })
                FilterChip(selected = !settings.readerFontSerif, onClick = { onSetSerif(false) }, label = { Text("Clean Sans") })
            }
            Text("Font size: ${settings.readerFontSp.toInt()}sp", fontSize = 12.sp, color = sem.muted)
            Slider(value = settings.readerFontSp, onValueChange = onSetFontSp, valueRange = 13f..24f)
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Keep screen on while reading", color = sem.ink)
                Switch(checked = settings.keepScreenOn, onCheckedChange = onSetKeepOn)
            }
            Spacer(Modifier.height(16.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppSettingsSheet(
    settings: UserSettings,
    onSetTheme: (AppThemeMode) -> Unit,
    onSetDynamic: (Boolean) -> Unit,
    onImportJson: () -> Unit,
    onOpenWebCompanion: () -> Unit,
    onDismiss: () -> Unit,
) {
    val sem = LocalSemanticColors.current
    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = sem.surface) {
        Column(modifier = Modifier.padding(horizontal = 20.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Text("Settings & Web Sync", style = MaterialTheme.typography.titleMedium, fontFamily = FontFamily.Serif, color = sem.ink)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                AppThemeMode.entries.forEach { m ->
                    FilterChip(selected = settings.appTheme == m, onClick = { onSetTheme(m) }, label = { Text(m.name) })
                }
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Material You Dynamic Color", color = sem.ink)
                Switch(checked = settings.dynamicColors, onCheckedChange = onSetDynamic)
            }
            OutlinedButton(onClick = { onImportJson(); onDismiss() }, modifier = Modifier.fillMaxWidth()) {
                Text("Import Web/Android JSON Backup")
            }
            Button(onClick = { onOpenWebCompanion(); onDismiss() }, modifier = Modifier.fillMaxWidth()) {
                Text("Open Threadmark Web Companion")
            }
            Spacer(Modifier.height(16.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ManualPasteSheet(
    source: SourceEntity,
    onSave: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val sem = LocalSemanticColors.current
    var text by remember { mutableStateOf("") }
    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = sem.surface) {
        Column(modifier = Modifier.padding(horizontal = 20.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Paste Article Text", style = MaterialTheme.typography.titleMedium, fontFamily = FontFamily.Serif, color = sem.ink)
            Text(source.title, fontSize = 12.sp, color = sem.muted)
            OutlinedTextField(
                value = text,
                onValueChange = { text = it },
                modifier = Modifier.fillMaxWidth().height(180.dp),
                placeholder = { Text("Paste paragraphs separated by blank lines to index exact citations…") },
            )
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                TextButton(onClick = onDismiss) { Text("Cancel") }
                Button(enabled = text.isNotBlank(), onClick = { onSave(text); onDismiss() }) { Text("Index Passages") }
            }
            Spacer(Modifier.height(16.dp))
        }
    }
}
