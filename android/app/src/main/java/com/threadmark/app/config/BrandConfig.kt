package com.threadmark.app.config

import com.threadmark.app.data.local.WorkspaceMode

/**
 * Single source of truth for brand identity, web companion URL, and workspace mode defaults.
 */
object BrandConfig {
    const val APP_NAME = "Threadmark"
    const val APP_TAGLINE = "Offline-first research workspace"
    const val WEB_COMPANION_URL = "https://altshahid786-debug.github.io/threadmark/"
    const val INBOX_PROJECT_ID = "proj-quick-inbox"
    const val DEFAULT_FRESHNESS_MONTHS = 18

    data class ModePreset(
        val label: String,
        val shortLabel: String,
        val description: String,
        val freshnessMonths: Int,
        val defaultHeadings: List<String>,
        val defaultAttributes: List<String>,
    )

    val MODE_PRESETS: Map<WorkspaceMode, ModePreset> = mapOf(
        WorkspaceMode.GENERAL to ModePreset(
            label = "General Research",
            shortLabel = "General",
            description = "Balanced brief, conflicts, and open questions.",
            freshnessMonths = 18,
            defaultHeadings = listOf("Executive Takeaway", "Key Findings", "Open Conflicts", "What's Still Unclear", "Next Steps"),
            defaultAttributes = listOf("Summary", "Strengths", "Limitations", "Best For"),
        ),
        WorkspaceMode.STUDENT to ModePreset(
            label = "Student / Academic",
            shortLabel = "Academic",
            description = "Emphasizes primary papers, citations, and counterarguments.",
            freshnessMonths = 60,
            defaultHeadings = listOf("Thesis & Takeaway", "Primary Evidence", "Counterarguments", "Unanswered Questions", "Study Summary"),
            defaultAttributes = listOf("Core Argument", "Evidence Quality", "Limitations", "Key Citation"),
        ),
        WorkspaceMode.BUYER to ModePreset(
            label = "Buyer / Comparison",
            shortLabel = "Buyer",
            description = "Spec matrix, community caveats, and 12-month price freshness.",
            freshnessMonths = 12,
            defaultHeadings = listOf("Bottom Line", "Real-World Findings", "Marketing vs. User Conflicts", "Gaps to Verify", "Decision Checklist"),
            defaultAttributes = listOf("Price", "Display / Spec", "Performance", "Battery", "Caveat"),
        ),
        WorkspaceMode.CREATOR to ModePreset(
            label = "Creator / Journalist",
            shortLabel = "Creator",
            description = "Timeline view, timestamped quotes, and fact-check flags.",
            freshnessMonths = 12,
            defaultHeadings = listOf("Hook & Core Angle", "Verified Facts & Quotes", "Disputed Claims", "Needs Fact-Check", "Script Outline"),
            defaultAttributes = listOf("Beat", "Verification", "Best Quote", "Source Type"),
        ),
    )
}
