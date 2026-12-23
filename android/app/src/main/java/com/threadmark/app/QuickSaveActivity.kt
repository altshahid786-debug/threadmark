package com.threadmark.app

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.HapticFeedbackConstants
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.threadmark.app.config.BrandConfig
import com.threadmark.app.data.repository.ResearchRepository
import com.threadmark.app.domain.UrlAndTextEngine
import com.threadmark.app.ui.theme.LocalSemanticColors
import com.threadmark.app.ui.theme.ThreadmarkTheme
import kotlinx.coroutines.launch
import org.koin.android.ext.android.inject
import java.io.File

/**
 * Translucent Quick-Save Bottom Sheet Activity invoked via Android Share Sheet
 * (ACTION_SEND / ACTION_SEND_MULTIPLE) or in-place text selection (ACTION_PROCESS_TEXT).
 * Writes immediately to Room so the user stays right where they were reading.
 */
class QuickSaveActivity : ComponentActivity() {
    private val repo: ResearchRepository by inject()

    @OptIn(ExperimentalLayoutApi::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val captured = extractIncomingPayload(intent)
        if (captured.rawText.isBlank() && captured.uris.isEmpty()) {
            Toast.makeText(this, "Nothing to save", Toast.LENGTH_SHORT).show()
            finish()
            return
        }

        setContent {
            val projects by repo.observeProjects().collectAsState(initial = emptyList())
            val sem = LocalSemanticColors.current
            val scope = rememberCoroutineScope()
            val view = LocalView.current

            var selectedProjectId by remember(projects) {
                mutableStateOf(
                    projects.firstOrNull { !it.isInbox }?.id ?: BrandConfig.INBOX_PROJECT_ID
                )
            }
            var note by remember { mutableStateOf("") }
            var saving by remember { mutableStateOf(false) }

            val detectedType = remember(captured) {
                UrlAndTextEngine.inferSourceType(captured.rawText, captured.mimeType)
            }

            ThreadmarkTheme {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.01f))
                        .clickable { finish() },
                    contentAlignment = Alignment.BottomCenter,
                ) {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(enabled = false) {}
                            .imePadding()
                            .navigationBarsPadding(),
                        shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp),
                        color = sem.surface,
                        tonalElevation = 6.dp,
                    ) {
                        Column(
                            modifier = Modifier.padding(20.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = "Save to ${BrandConfig.APP_NAME}",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.SemiBold,
                                    color = sem.ink,
                                )
                                Text(
                                    text = detectedType.name.replace('_', ' '),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = sem.teal,
                                    modifier = Modifier
                                        .background(sem.tealBg, RoundedCornerShape(6.dp))
                                        .padding(horizontal = 8.dp, vertical = 4.dp),
                                )
                            }

                            Text(
                                text = captured.rawText.ifBlank { "${captured.uris.size} attached file(s)" },
                                style = MaterialTheme.typography.bodySmall,
                                color = sem.muted,
                                maxLines = 3,
                                overflow = TextOverflow.Ellipsis,
                            )

                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                projects.forEach { proj ->
                                    FilterChip(
                                        selected = selectedProjectId == proj.id,
                                        onClick = { selectedProjectId = proj.id },
                                        label = { Text(proj.title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                                    )
                                }
                            }

                            OutlinedTextField(
                                value = note,
                                onValueChange = { note = it },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                label = { Text("Optional 1-line note") },
                            )

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.End,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                TextButton(onClick = { finish() }) {
                                    Text("Cancel")
                                }
                                Spacer(Modifier.height(4.dp))
                                Button(
                                    enabled = !saving,
                                    onClick = {
                                        saving = true
                                        view.performHapticFeedback(
                                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                                                HapticFeedbackConstants.CONFIRM
                                            } else {
                                                HapticFeedbackConstants.VIRTUAL_KEY
                                            }
                                        )
                                        scope.launch {
                                            val savedFile = captured.uris.firstOrNull()?.let { copyUriToInternalStorage(it) }
                                            repo.captureSource(
                                                projectId = selectedProjectId,
                                                rawInput = captured.rawText.ifBlank { "Captured file: ${savedFile?.name ?: "Attachment"}" },
                                                titleOverride = captured.title,
                                                note = note.ifBlank { null },
                                                mimeType = captured.mimeType,
                                                localFilePath = savedFile?.absolutePath,
                                            )
                                            Toast.makeText(
                                                this@QuickSaveActivity,
                                                "Saved offline to ${BrandConfig.APP_NAME}",
                                                Toast.LENGTH_SHORT,
                                            ).show()
                                            finish()
                                        }
                                    },
                                ) {
                                    Text(if (saving) "Saving…" else "Save Offline")
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    private data class IncomingPayload(
        val rawText: String,
        val title: String?,
        val mimeType: String?,
        val uris: List<Uri>,
    )

    private fun extractIncomingPayload(intent: Intent?): IncomingPayload {
        if (intent == null) return IncomingPayload("", null, null, emptyList())
        return when (intent.action) {
            Intent.ACTION_PROCESS_TEXT -> {
                val sel = intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString().orEmpty()
                IncomingPayload(sel, "Saved Selection", "text/plain", emptyList())
            }
            Intent.ACTION_SEND -> {
                val text = intent.getStringExtra(Intent.EXTRA_TEXT).orEmpty()
                val title = intent.getStringExtra(Intent.EXTRA_SUBJECT)
                val uri: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableExtra(Intent.EXTRA_STREAM)
                }
                IncomingPayload(text, title, intent.type, listOfNotNull(uri))
            }
            Intent.ACTION_SEND_MULTIPLE -> {
                val list: List<Uri> = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java).orEmpty()
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM).orEmpty()
                }
                IncomingPayload("", "Shared Files (${list.size})", intent.type, list)
            }
            else -> IncomingPayload("", null, null, emptyList())
        }
    }

    private fun copyUriToInternalStorage(uri: Uri): File? = runCatching {
        val dir = File(filesDir, "snapshots").apply { mkdirs() }
        val ext = contentResolver.getType(uri)?.substringAfter("/")?.take(5) ?: "bin"
        val dest = File(dir, "cap_${System.currentTimeMillis()}.$ext")
        contentResolver.openInputStream(uri)?.use { input ->
            dest.outputStream().use { output -> input.copyTo(output) }
        }
        dest
    }.getOrNull()
}
