package com.threadmark.app.domain

import com.threadmark.app.data.local.BriefBlockEntity
import com.threadmark.app.data.local.BriefSectionEntity
import com.threadmark.app.data.local.ComparisonMatrixEntity
import com.threadmark.app.data.local.MatrixEntityDto
import com.threadmark.app.data.local.MatrixRowDto
import com.threadmark.app.data.local.PassageEntity
import com.threadmark.app.data.local.ProjectEntity
import com.threadmark.app.data.local.SourceEntity
import com.threadmark.app.data.local.SupportStatus
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter

enum class CitationStyle { APA7, MLA9, CHICAGO, INLINE }

@Serializable
data class ThreadmarkBackupPayload(
    val schemaVersion: Int = 1,
    val exportedAt: String,
    val project: ProjectEntity,
    val sources: List<SourceEntity>,
    val passages: List<PassageEntity>,
    val sections: List<BriefSectionEntity>,
    val blocks: List<BriefBlockEntity>,
)

object ExportEngine {
    private val json = Json { prettyPrint = true; encodeDefaults = true; ignoreUnknownKeys = true }

    private fun yearOf(epochMs: Long?): String =
        epochMs?.let {
            Instant.ofEpochMilli(it).atOffset(ZoneOffset.UTC).year.toString()
        } ?: "n.d."

    fun formatCitation(source: SourceEntity, style: CitationStyle): String {
        val author = source.author?.ifBlank { null } ?: source.title
        val year = yearOf(source.publishedDate)
        val urlPart = source.canonicalUrl?.let { " $it" }.orEmpty()
        return when (style) {
            CitationStyle.APA7 -> "$author. ($year). ${source.title}.$urlPart".trim()
            CitationStyle.MLA9 -> "$author. \"${source.title}.\" $year.$urlPart".trim()
            CitationStyle.CHICAGO -> "$author. \"${source.title}.\" Published $year.$urlPart".trim()
            CitationStyle.INLINE -> if (source.canonicalUrl != null) "[${source.title}](${source.canonicalUrl})" else "${source.title} ($year)"
        }
    }

    fun buildMarkdown(
        project: ProjectEntity,
        sections: List<BriefSectionEntity>,
        blocksBySection: Map<String, List<BriefBlockEntity>>,
        sources: List<SourceEntity>,
        passagesById: Map<String, PassageEntity>,
        matrix: ComparisonMatrixEntity?,
    ): String {
        val sourceNumById = sources.mapIndexed { idx, s -> s.id to (idx + 1) }.toMap()
        val sb = StringBuilder()
        sb.appendLine("# ${project.title}")
        sb.appendLine()
        sb.appendLine("> ${project.researchQuestion}")
        sb.appendLine()
        sections.sortedBy { it.sortOrder }.forEach { sec ->
            sb.appendLine("## ${sec.heading}")
            val blocks = blocksBySection[sec.id].orEmpty().sortedBy { it.sortOrder }
            if (blocks.isEmpty()) {
                sb.appendLine("_No notes yet._")
            } else {
                blocks.forEach { b ->
                    val refs = UrlAndTextEngine.decodeStringList(b.citationIdsJson)
                        .mapNotNull { pid -> passagesById[pid]?.sourceId }
                        .mapNotNull { sid -> sourceNumById[sid] }
                        .distinct()
                        .joinToString("") { "[^$it]" }
                    val tag = when (b.supportStatus) {
                        SupportStatus.NEEDS_SOURCE -> " _(Needs source)_"
                        SupportStatus.INFERRED -> " _(Inferred)_"
                        else -> ""
                    }
                    sb.appendLine("- ${b.text}$refs$tag")
                }
            }
            sb.appendLine()
        }
        if (matrix != null) {
            val entities = runCatching { json.decodeFromString<List<MatrixEntityDto>>(matrix.entitiesJson) }.getOrDefault(emptyList())
            val rows = runCatching { json.decodeFromString<List<MatrixRowDto>>(matrix.rowsJson) }.getOrDefault(emptyList())
            if (entities.isNotEmpty() && rows.isNotEmpty()) {
                sb.appendLine("## ${matrix.title}")
                sb.appendLine("| Attribute | ${entities.joinToString(" | ") { it.name }} |")
                sb.appendLine("| --- | ${entities.joinToString(" | ") { "---" }} |")
                rows.forEach { r ->
                    val cols = entities.joinToString(" | ") { e ->
                        val cell = r.cells[e.id]
                        if (cell == null) "—" else if (cell.isBest) "**${cell.value}**" else cell.value
                    }
                    sb.appendLine("| ${r.label} | $cols |")
                }
                sb.appendLine()
            }
        }
        sb.appendLine("## Sources & Footnotes")
        sources.forEachIndexed { idx, s ->
            val u = s.canonicalUrl?.let { " — $it" }.orEmpty()
            sb.appendLine("[^${idx + 1}]: ${s.title} (${s.author ?: "Unknown"}, ${yearOf(s.publishedDate)})$u")
        }
        return sb.toString().trim()
    }

    fun buildMatrixCsv(matrix: ComparisonMatrixEntity): String {
        val entities = runCatching { json.decodeFromString<List<MatrixEntityDto>>(matrix.entitiesJson) }.getOrDefault(emptyList())
        val rows = runCatching { json.decodeFromString<List<MatrixRowDto>>(matrix.rowsJson) }.getOrDefault(emptyList())
        fun esc(v: String) = "\"${v.replace("\"", "\"\"")}\""
        val header = (listOf("Attribute") + entities.map { it.name }).joinToString(",") { esc(it) }
        val body = rows.map { r ->
            (listOf(r.label) + entities.map { e -> r.cells[e.id]?.value.orEmpty() }).joinToString(",") { esc(it) }
        }
        return (listOf(header) + body).joinToString("\n")
    }

    fun buildPrintableHtml(
        project: ProjectEntity,
        sections: List<BriefSectionEntity>,
        blocksBySection: Map<String, List<BriefBlockEntity>>,
        sources: List<SourceEntity>,
        passagesById: Map<String, PassageEntity>,
    ): String {
        fun esc(s: String) = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        val sourceNumById = sources.mapIndexed { idx, s -> s.id to (idx + 1) }.toMap()
        val secHtml = sections.sortedBy { it.sortOrder }.joinToString("") { sec ->
            val items = blocksBySection[sec.id].orEmpty().sortedBy { it.sortOrder }.joinToString("") { b ->
                val refs = UrlAndTextEngine.decodeStringList(b.citationIdsJson)
                    .mapNotNull { passagesById[it]?.sourceId }
                    .mapNotNull { sourceNumById[it] }
                    .distinct()
                    .joinToString("") { " <sup>[$it]</sup>" }
                "<li>${esc(b.text)}$refs</li>"
            }
            "<h2>${esc(sec.heading)}</h2><ul>${items.ifBlank { "<li><em>Empty section</em></li>" }}</ul>"
        }
        val bibHtml = sources.mapIndexed { i, s ->
            "<li>${esc(s.title)} — ${esc(s.author ?: "Unknown")} (${yearOf(s.publishedDate)}) ${s.canonicalUrl?.let { "<a href=\"${esc(it)}\">${esc(it)}</a>" }.orEmpty()}</li>"
        }.joinToString("")
        return """
            <!doctype html><html><head><meta charset="utf-8"><style>
              body{font-family:Georgia,serif;color:#17191E;max-width:720px;margin:24px auto;line-height:1.55;}
              h1{font-size:26px;margin-bottom:4px;} h2{font-size:17px;border-bottom:1px solid #ccc;padding-bottom:3px;margin-top:20px;}
              p.sub{color:#555;font-style:italic;margin-top:0;} li{margin-bottom:6px;font-family:sans-serif;font-size:13px;}
              .bib{page-break-before:always;}
            </style></head><body>
              <h1>${esc(project.title)}</h1><p class="sub">${esc(project.researchQuestion)}</p>
              $secHtml
              <div class="bib"><h2>Bibliography</h2><ol>$bibHtml</ol></div>
            </body></html>
        """.trimIndent()
    }

    fun buildBackupJson(
        project: ProjectEntity,
        sources: List<SourceEntity>,
        passages: List<PassageEntity>,
        sections: List<BriefSectionEntity>,
        blocks: List<BriefBlockEntity>,
    ): String {
        val payload = ThreadmarkBackupPayload(
            exportedAt = DateTimeFormatter.ISO_INSTANT.format(Instant.now()),
            project = project,
            sources = sources,
            passages = passages,
            sections = sections,
            blocks = blocks,
        )
        return json.encodeToString(payload)
    }

    fun parseBackupJson(raw: String): ThreadmarkBackupPayload? =
        runCatching { json.decodeFromString<ThreadmarkBackupPayload>(raw) }.getOrNull()
}
