package com.threadmark.app

import com.threadmark.app.data.local.SeedData
import com.threadmark.app.data.local.SupportStatus
import com.threadmark.app.domain.CitationStyle
import com.threadmark.app.domain.ExportEngine
import com.threadmark.app.domain.UrlAndTextEngine
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ThreadmarkEngineTest {

    @Test
    fun canonicalizesUrlsAndStripsTrackingParams() {
        val raw = "https://www.Example.com/post/?utm_source=x&fbclid=123&id=42"
        val clean = UrlAndTextEngine.canonicalizeUrl(raw)
        assertEquals("https://www.example.com/post?id=42", clean)
    }

    @Test
    fun parsesTimestampedPassagesWithExactOffsets() {
        val raw = "[01:15] First idea about color gamut.\n\n[04:12] Second idea about RTX export."
        val passages = UrlAndTextEngine.parseIntoPassages("src-1", raw)
        assertEquals(2, passages.size)
        assertEquals(75_000L, passages[0].timestampMs)
        assertEquals(252_000L, passages[1].timestampMs)
        assertEquals("04:12", UrlAndTextEngine.formatTimestamp(passages[1].timestampMs!!))
    }

    @Test
    fun citationVerificationStripsInvalidIds() {
        val valid = setOf("p1", "p2")
        val (kept, status) = UrlAndTextEngine.verifyCitations(listOf("p1", "ghost"), valid)
        assertEquals(listOf("p1"), kept)
        assertEquals(SupportStatus.SUPPORTED, status)

        val (none, downgrade) = UrlAndTextEngine.verifyCitations(listOf("ghost"), valid)
        assertTrue(none.isEmpty())
        assertEquals(SupportStatus.NEEDS_SOURCE, downgrade)
    }

    @Test
    fun seedDataHasCompleteReferentialIntegrity() {
        val bundle = SeedData.createBundle()
        val passageIds = bundle.passages.map { it.id }.toSet()
        val sourceIds = bundle.sources.map { it.id }.toSet()

        bundle.blocks.forEach { block ->
            UrlAndTextEngine.decodeStringList(block.citationIdsJson).forEach { cid ->
                assertTrue("Missing citation $cid in ${block.id}", cid in passageIds)
            }
        }
        bundle.contradictions.forEach { con ->
            assertTrue(con.sourceAId in sourceIds)
            assertTrue(con.sourceBId in sourceIds)
            assertTrue(con.passageAId in passageIds)
            assertTrue(con.passageBId in passageIds)
        }
        bundle.diffs.forEach { d ->
            UrlAndTextEngine.decodeStringList(d.citationIdsJson).forEach { cid ->
                assertTrue(cid in passageIds)
            }
        }
        assertFalse(bundle.projects.none { it.isInbox })
    }

    @Test
    fun exportsMarkdownCsvCitationsAndBackupJsonRoundTrip() {
        val bundle = SeedData.createBundle()
        val proj = bundle.projects.first { it.id == "proj-laptops" }
        val sources = bundle.sources.filter { it.projectId == proj.id }
        val passages = bundle.passages.filter { p -> sources.any { it.id == p.sourceId } }
        val sections = bundle.sections.filter { it.projectId == proj.id }
        val blocks = bundle.blocks.filter { b -> sections.any { it.id == b.sectionId } }
        val matrix = bundle.matrices.firstOrNull { it.projectId == proj.id }

        val md = ExportEngine.buildMarkdown(proj, sections, blocks.groupBy { it.sectionId }, sources, passages.associateBy { it.id }, matrix)
        assertTrue(md.contains("# Best budget laptops"))
        assertTrue(md.contains("[^1]:"))

        assertNotNull(matrix)
        val csv = ExportEngine.buildMatrixCsv(matrix!!)
        assertTrue(csv.contains("IdeaPad Slim 5"))

        assertTrue(ExportEngine.formatCitation(sources.first(), CitationStyle.APA7).contains("("))
        assertTrue(ExportEngine.formatCitation(sources.first(), CitationStyle.MLA9).contains("\""))

        val jsonBackup = ExportEngine.buildBackupJson(proj, sources, passages, sections, blocks)
        val restored = ExportEngine.parseBackupJson(jsonBackup)
        assertNotNull(restored)
        assertEquals(proj.id, restored!!.project.id)
        assertEquals(sources.size, restored.sources.size)
    }
}
