package com.threadmark.app.data.local

import com.threadmark.app.config.BrandConfig
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.time.Instant

object SeedData {
    private val json = Json { encodeDefaults = true }

    private fun ms(iso: String): Long = Instant.parse(iso).toEpochMilli()

    data class Bundle(
        val projects: List<ProjectEntity>,
        val sources: List<SourceEntity>,
        val passages: List<PassageEntity>,
        val sections: List<BriefSectionEntity>,
        val blocks: List<BriefBlockEntity>,
        val diffs: List<PendingBriefDiffEntity>,
        val contradictions: List<ContradictionEntity>,
        val blindSpots: List<BlindSpotEntity>,
        val matrices: List<ComparisonMatrixEntity>,
        val chats: List<ChatMessageEntity>,
    )

    private fun buildPassages(
        sourceId: String,
        items: List<Triple<String, String, Long?>>,
        starredIds: Set<String> = emptySet(),
        notes: Map<String, String> = emptyMap(),
        tags: Map<String, String> = emptyMap(),
    ): List<PassageEntity> {
        var cursor = 0
        return items.mapIndexed { idx, (id, text, ts) ->
            val start = cursor
            val end = start + text.length
            cursor = end + 2
            PassageEntity(
                id = id,
                sourceId = sourceId,
                orderIndex = idx,
                text = text,
                startOffset = start,
                endOffset = end,
                pageNumber = null,
                timestampMs = ts,
                ocrConfidence = null,
                isStarred = id in starredIds,
                highlightColorKey = if (id in starredIds) "amber" else null,
                userNote = notes[id],
                themeTag = tags[id],
            )
        }
    }

    fun createBundle(): Bundle {
        val now = ms("2026-12-22T10:00:00Z")

        val inboxProject = ProjectEntity(
            id = BrandConfig.INBOX_PROJECT_ID,
            title = "Quick Inbox",
            researchQuestion = "Fast-captured links, quotes, and notes waiting to be filed into a project.",
            mode = WorkspaceMode.GENERAL,
            freshnessThresholdMonths = 18,
            subQuestionsJson = json.encodeToString(listOf("Assign captured items to an active research project.")),
            recapConcludedJson = json.encodeToString(listOf("Default landing spot for Share Sheet captures.")),
            recapTopSourceIdsJson = json.encodeToString(emptyList<String>()),
            recapOpenQuestionsJson = json.encodeToString(emptyList<String>()),
            recapUpdatedAt = now,
            createdAt = now,
            updatedAt = now,
            isInbox = true,
        )

        val laptopProject = ProjectEntity(
            id = "proj-laptops",
            title = "Best budget laptops for editing under ₹55,000",
            researchQuestion = "Which laptop under ₹55,000 balances 100% sRGB accuracy, 4K export speed, and battery life best?",
            mode = WorkspaceMode.BUYER,
            freshnessThresholdMonths = 12,
            subQuestionsJson = json.encodeToString(
                listOf(
                    "Which models include true 100% sRGB screens under ₹55k?",
                    "How much faster is an RTX 2050 vs. Ryzen 7 integrated graphics?",
                    "Can RAM be upgraded beyond 16 GB later?",
                    "What fan noise or battery issues do long-term owners report?",
                )
            ),
            recapConcludedJson = json.encodeToString(
                listOf(
                    "IdeaPad Slim 5 leads for portable color-accurate editing (100% sRGB + SD slot + 6h 50m battery).",
                    "Vivobook 16X exports 4K timelines 34% faster, but needs an external monitor.",
                )
            ),
            recapTopSourceIdsJson = json.encodeToString(listOf("src-lap-bytebench", "src-lap-lenovo")),
            recapOpenQuestionsJson = json.encodeToString(
                listOf("Verify sustained 30-min fan dBA noise levels", "Confirm December Vivobook SKU price")
            ),
            recapUpdatedAt = ms("2026-12-21T12:00:00Z"),
            createdAt = ms("2026-12-17T19:00:00Z"),
            updatedAt = ms("2026-12-21T12:00:00Z"),
        )

        val gfcProject = ProjectEntity(
            id = "proj-2008",
            title = "Causes of the 2008 global financial crisis",
            researchQuestion = "What were the structural vulnerabilities versus immediate triggers of the 2008 crisis?",
            mode = WorkspaceMode.STUDENT,
            freshnessThresholdMonths = 60,
            subQuestionsJson = json.encodeToString(
                listOf(
                    "How did deregulation and OTC derivatives amplify risk?",
                    "Why did AAA credit ratings fail on mortgage tranches?",
                    "Did low 2002–2004 rates cause the boom or amplify weak oversight?",
                    "How did losses spill into European banks?",
                )
            ),
            recapConcludedJson = json.encodeToString(
                listOf(
                    "Root vulnerabilities (30:1 leverage + lax oversight) interacted with the acute repo-market run.",
                    "Debate remains active over monetary policy vs. regulatory failures.",
                )
            ),
            recapTopSourceIdsJson = json.encodeToString(listOf("src-gfc-fcic", "src-gfc-bis")),
            recapOpenQuestionsJson = json.encodeToString(listOf("Add primary evidence on European bank contagion")),
            recapUpdatedAt = ms("2026-12-21T18:00:00Z"),
            createdAt = ms("2026-12-16T09:00:00Z"),
            updatedAt = ms("2026-12-21T18:00:00Z"),
        )

        val sources = listOf(
            SourceEntity(
                id = "src-lap-lenovo",
                projectId = "proj-laptops",
                type = SourceType.ARTICLE,
                credibilityTier = CredibilityTier.OFFICIAL_DOCS,
                title = "Lenovo IdeaPad Slim 5 (16\", Ryzen 7 7730U) — Spec Sheet",
                author = "Lenovo Product Docs",
                canonicalUrl = "https://psref.example.com/ideapad-slim-5-gen8",
                publishedDate = ms("2026-04-12T00:00:00Z"),
                addedAt = ms("2026-12-18T10:15:00Z"),
                fetchStatus = FetchStatus.OFFLINE_READY,
                fetchErrorReason = null,
                localSnapshotPath = null,
                thumbnailPath = null,
                cachedSizeBytes = 14_200L,
                readProgress = 1f,
                lastScrollPassageId = "p-lap-1",
                lastScrollOffsetPx = 0,
                contentHash = "lenovo-gen8",
                themeGroup = "Specs & Hardware",
            ),
            SourceEntity(
                id = "src-lap-bytebench",
                projectId = "proj-laptops",
                type = SourceType.ARTICLE,
                credibilityTier = CredibilityTier.NEWS,
                title = "Sub-₹55k Creator Laptop Shootout: Real Editing Benchmarks",
                author = "Rohan Kulkarni, ByteBench India",
                canonicalUrl = "https://bytebench.example.in/budget-editing-laptops-2026",
                publishedDate = ms("2026-09-22T00:00:00Z"),
                addedAt = ms("2026-12-19T14:30:00Z"),
                fetchStatus = FetchStatus.OFFLINE_READY,
                fetchErrorReason = null,
                localSnapshotPath = null,
                thumbnailPath = null,
                cachedSizeBytes = 22_800L,
                readProgress = 0.85f,
                lastScrollPassageId = "p-lap-5",
                lastScrollOffsetPx = 0,
                contentHash = "bytebench-2026",
                themeGroup = "Independent Benchmarks",
            ),
            SourceEntity(
                id = "src-lap-reddit",
                projectId = "proj-laptops",
                type = SourceType.ARTICLE,
                credibilityTier = CredibilityTier.COMMUNITY,
                title = "6 Months Editing on Vivobook 16X vs IdeaPad Slim 5",
                author = "r/VideoEditing & r/IndianGaming Thread",
                canonicalUrl = "https://community.example.org/t/budget-editing-laptops",
                publishedDate = ms("2026-10-14T00:00:00Z"),
                addedAt = ms("2026-12-20T08:45:00Z"),
                fetchStatus = FetchStatus.OFFLINE_READY,
                fetchErrorReason = null,
                localSnapshotPath = null,
                thumbnailPath = null,
                cachedSizeBytes = 11_400L,
                readProgress = 0.65f,
                lastScrollPassageId = "p-lap-9",
                lastScrollOffsetPx = 0,
                contentHash = "reddit-oct26",
                themeGroup = "Community Feedback",
            ),
            SourceEntity(
                id = "src-lap-promo",
                projectId = "proj-laptops",
                type = SourceType.ARTICLE,
                credibilityTier = CredibilityTier.COMMERCIAL,
                title = "Top 5 Cheap Editing Laptops Under 50K! (2024 Guide)",
                author = "DealPulse Affiliate Desk",
                canonicalUrl = "https://dealpulse.example.net/best-editing-laptops-2024",
                publishedDate = ms("2024-03-11T00:00:00Z"),
                addedAt = ms("2026-12-17T19:10:00Z"),
                fetchStatus = FetchStatus.OFFLINE_READY,
                fetchErrorReason = null,
                localSnapshotPath = null,
                thumbnailPath = null,
                cachedSizeBytes = 9_600L,
                readProgress = 0.4f,
                lastScrollPassageId = null,
                lastScrollOffsetPx = 0,
                contentHash = "dealpulse-2024",
                themeGroup = "Pricing & Deals",
                isFlagged = true,
            ),
            SourceEntity(
                id = "src-lap-youtube",
                projectId = "proj-laptops",
                type = SourceType.YOUTUBE,
                credibilityTier = CredibilityTier.COMMUNITY,
                title = "Budget Creator Laptop Timeline Test (Transcript)",
                author = "FrameCraft Studio",
                canonicalUrl = "https://youtube.example.com/watch?v=framecraft55k",
                publishedDate = ms("2026-08-05T00:00:00Z"),
                addedAt = ms("2026-12-21T12:00:00Z"),
                fetchStatus = FetchStatus.OFFLINE_READY,
                fetchErrorReason = null,
                localSnapshotPath = null,
                thumbnailPath = null,
                cachedSizeBytes = 12_100L,
                readProgress = 0.5f,
                lastScrollPassageId = null,
                lastScrollOffsetPx = 0,
                contentHash = "yt-framecraft",
                themeGroup = "Independent Benchmarks",
            ),
            SourceEntity(
                id = "src-gfc-fcic",
                projectId = "proj-2008",
                type = SourceType.PDF,
                credibilityTier = CredibilityTier.PRIMARY,
                title = "FCIC Final Report — Key Conclusions",
                author = "U.S. Financial Crisis Inquiry Commission",
                canonicalUrl = "https://fcic.example.gov/final-report-excerpt",
                publishedDate = ms("2011-01-27T00:00:00Z"),
                addedAt = ms("2026-12-16T09:00:00Z"),
                fetchStatus = FetchStatus.OFFLINE_READY,
                fetchErrorReason = null,
                localSnapshotPath = null,
                thumbnailPath = null,
                cachedSizeBytes = 48_000L,
                readProgress = 1f,
                lastScrollPassageId = null,
                lastScrollOffsetPx = 0,
                contentHash = "fcic-2011",
                themeGroup = "Regulatory & Policy",
            ),
            SourceEntity(
                id = "src-gfc-bis",
                projectId = "proj-2008",
                type = SourceType.PDF,
                credibilityTier = CredibilityTier.PRIMARY,
                title = "Shadow Banking & Repo Runs (BIS Working Paper)",
                author = "Hyun Song Shin, BIS",
                canonicalUrl = "https://bis.example.org/publ/work-paper-318",
                publishedDate = ms("2010-08-19T00:00:00Z"),
                addedAt = ms("2026-12-17T11:20:00Z"),
                fetchStatus = FetchStatus.OFFLINE_READY,
                fetchErrorReason = null,
                localSnapshotPath = null,
                thumbnailPath = null,
                cachedSizeBytes = 52_300L,
                readProgress = 0.9f,
                lastScrollPassageId = null,
                lastScrollOffsetPx = 0,
                contentHash = "bis-318",
                themeGroup = "Shadow Banking",
            ),
            SourceEntity(
                id = "src-gfc-news",
                projectId = "proj-2008",
                type = SourceType.ARTICLE,
                credibilityTier = CredibilityTier.NEWS,
                title = "Revisiting 2008: Easy Money or Lax Rules?",
                author = "Elena Morales, Macro Dispatch",
                canonicalUrl = "https://macrodispatch.example.com/2008-revisited-2025",
                publishedDate = ms("2025-11-04T00:00:00Z"),
                addedAt = ms("2026-12-20T16:00:00Z"),
                fetchStatus = FetchStatus.OFFLINE_READY,
                fetchErrorReason = null,
                localSnapshotPath = null,
                thumbnailPath = null,
                cachedSizeBytes = 18_700L,
                readProgress = 1f,
                lastScrollPassageId = null,
                lastScrollOffsetPx = 0,
                contentHash = "macro-2025",
                themeGroup = "Macro Policy",
            ),
        )

        val passages = buildPassages(
            "src-lap-lenovo",
            listOf(
                Triple("p-lap-1", "The IdeaPad Slim 5 Gen 8 configures an AMD Ryzen 7 7730U (8 cores / 16 threads), 16 GB soldered LPDDR4x RAM, and a 512 GB PCIe Gen 4 SSD at ₹53,990.", null),
                Triple("p-lap-2", "Equipped with a 16-inch WUXGA (1920x1200) IPS panel rated at 300 nits with 100% sRGB color gamut coverage and an integrated full-size SD card reader.", null),
                Triple("p-lap-3", "Battery testing via local 1080p video playback achieves up to 14.5 hours on the 56.6 Wh cell with Rapid Charge Boost.", null),
            ),
            starredIds = setOf("p-lap-1", "p-lap-2"),
            notes = mapOf("p-lap-2" to "100% sRGB is vital for trustworthy skin tones."),
            tags = mapOf("p-lap-1" to "Specs", "p-lap-2" to "Display", "p-lap-3" to "Battery"),
        ) + buildPassages(
            "src-lap-bytebench",
            listOf(
                Triple("p-lap-5", "In a 10-minute 4K H.264 DaVinci Resolve 19 export, ASUS Vivobook 16X (RTX 2050) finished in 6m 42s, Acer Aspire 5 in 9m 18s, and IdeaPad Slim 5 in 10m 05s.", null),
                Triple("p-lap-6", "Unplugged active editing rundown at 200 nits drained IdeaPad Slim 5 in 6h 50m, Aspire 5 in 4h 45m, and Vivobook 16X in 3h 55m.", null),
                Triple("p-lap-7", "Street pricing in September 2026: IdeaPad Slim 5 at ₹53,990, Acer Aspire 5 i5-13500H at ₹51,490, and ASUS Vivobook 16X RTX 2050 at ₹54,490.", null),
                Triple("p-lap-8", "Acer Aspire 5 and base Vivobook 16X both ship with 45% NTSC panels that undersaturate reds and skin tones compared to 100% sRGB screens.", null),
            ),
            starredIds = setOf("p-lap-5", "p-lap-6", "p-lap-8"),
            tags = mapOf("p-lap-5" to "Export", "p-lap-6" to "Battery", "p-lap-8" to "Display"),
        ) + buildPassages(
            "src-lap-reddit",
            listOf(
                Triple("p-lap-9", "Long-term Vivobook 16X owners report distracting fan noise during back-to-back exports and warmth above the function keys after 20 minutes.", null),
                Triple("p-lap-10", "IdeaPad Slim 5 stays quiet on shoots, but 16 GB RAM is soldered and cannot be upgraded past factory spec.", null),
                Triple("p-lap-11", "Acer Aspire 5 offers dual SO-DIMM slots enabling cheap 32 GB upgrades under ₹3,500.", null),
            ),
            starredIds = setOf("p-lap-10"),
            tags = mapOf("p-lap-10" to "Upgradability", "p-lap-11" to "Upgradability"),
        ) + buildPassages(
            "src-lap-promo",
            listOf(
                Triple("p-lap-12", "Grab the ASUS Vivobook 16X RTX 2050 for as low as ₹48,990 with bank cashback offers — unbeatable GPU value for beginners.", null),
            ),
            tags = mapOf("p-lap-12" to "Pricing"),
        ) + buildPassages(
            "src-lap-youtube",
            listOf(
                Triple("p-lap-14", "For YouTube and Reels with basic LUTs, color accuracy matters more than shaving three minutes off an overnight export.", 75_000L),
                Triple("p-lap-15", "Scrubbing 10-bit proxy clips on IdeaPad Slim 5 stays smooth; Vivobook RTX 2050 accelerates heavy blur transitions faster.", 252_000L),
                Triple("p-lap-16", "IdeaPad includes a full-size SD slot on the left edge, whereas Aspire 5 needs a card reader dongle.", 468_000L),
            ),
            starredIds = setOf("p-lap-15"),
            tags = mapOf("p-lap-15" to "Performance", "p-lap-16" to "Ports"),
        ) + buildPassages(
            "src-gfc-fcic",
            listOf(
                Triple("p-gfc-1", "We conclude this financial crisis was avoidable — the result of human action and inaction, not computer models gone haywire.", null),
                Triple("p-gfc-2", "Widespread failures in regulation and supervision proved devastating, notably the exemption of OTC derivatives from oversight.", null),
                Triple("p-gfc-3", "Leverage ratios at major investment institutions exceeded 30-to-1 while corporate governance broke down.", null),
            ),
            starredIds = setOf("p-gfc-1", "p-gfc-2"),
            tags = mapOf("p-gfc-1" to "Thesis", "p-gfc-2" to "Regulation"),
        ) + buildPassages(
            "src-gfc-bis",
            listOf(
                Triple("p-gfc-4", "The immediate panic was a classic bank run in the short-term wholesale repo market where haircuts jumped from 2% to over 40%.", null),
                Triple("p-gfc-5", "Global trade-surplus capital inflows suppressed safe Treasury yields, fueling demand for AAA structured mortgage tranches.", null),
            ),
            starredIds = setOf("p-gfc-4"),
            tags = mapOf("p-gfc-4" to "Liquidity"),
        ) + buildPassages(
            "src-gfc-news",
            listOf(
                Triple("p-gfc-7", "Economists emphasizing monetary policy argue low 2002–2004 short-term interest rates inflated housing demand beyond income growth.", null),
                Triple("p-gfc-8", "Regulatory scholars counter that peer nations with lower rates avoided collapse where stricter underwriting prevailed.", null),
            ),
            starredIds = setOf("p-gfc-8"),
            tags = mapOf("p-gfc-8" to "Counterargument"),
        )

        val sections = listOf(
            BriefSectionEntity("bs-lap-1", "proj-laptops", "Bottom Line", 0, lockedByUser = true),
            BriefSectionEntity("bs-lap-2", "proj-laptops", "Real-World Findings", 1, lockedByUser = false),
            BriefSectionEntity("bs-lap-3", "proj-laptops", "Decision Checklist", 2, lockedByUser = false),
            BriefSectionEntity("bs-gfc-1", "proj-2008", "Thesis & Takeaway", 0, lockedByUser = false),
            BriefSectionEntity("bs-gfc-2", "proj-2008", "Primary Evidence", 1, lockedByUser = false),
            BriefSectionEntity("bs-gfc-3", "proj-2008", "Counterarguments", 2, lockedByUser = false),
        )

        val blocks = listOf(
            BriefBlockEntity(
                "blk-lap-1", "bs-lap-1", 0,
                "For solo creators editing directly on the laptop screen, Lenovo IdeaPad Slim 5 (Ryzen 7, ₹53,990) is the safest pick thanks to 100% sRGB accuracy, full-size SD slot, and 6h 50m real battery.",
                SupportStatus.SUPPORTED, json.encodeToString(listOf("p-lap-1", "p-lap-2", "p-lap-6", "p-lap-16")), lockedByUser = true,
            ),
            BriefBlockEntity(
                "blk-lap-2", "bs-lap-1", 1,
                "If using an external calibrated monitor, ASUS Vivobook 16X (RTX 2050) trims a 4K Resolve export from 10m 05s down to 6m 42s.",
                SupportStatus.SUPPORTED, json.encodeToString(listOf("p-lap-5", "p-lap-8")), lockedByUser = false,
            ),
            BriefBlockEntity(
                "blk-lap-3", "bs-lap-2", 0,
                "Display gamut is the sharpest split under ₹55k: Acer Aspire 5 and base Vivobook 16X use 45% NTSC panels.",
                SupportStatus.SUPPORTED, json.encodeToString(listOf("p-lap-8", "p-lap-14")), lockedByUser = false,
            ),
            BriefBlockEntity(
                "blk-lap-4", "bs-lap-2", 1,
                "Expect mild thermal throttling during 40-minute continuous color grading sessions on thin ultrabooks.",
                SupportStatus.NEEDS_SOURCE, json.encodeToString(emptyList<String>()), lockedByUser = false,
            ),
            BriefBlockEntity(
                "blk-lap-5", "bs-lap-3", 0,
                "Verify exact panel SKU (100% sRGB vs. 45% NTSC) on invoice before checkout.",
                SupportStatus.INFERRED, json.encodeToString(listOf("p-lap-2", "p-lap-8")), lockedByUser = false,
            ),
            BriefBlockEntity(
                "blk-gfc-1", "bs-gfc-1", 0,
                "The 2008 crisis stemmed from 30:1 leverage and lax OTC derivatives oversight, ignited by a wholesale repo run where haircuts jumped from 2% to over 40%.",
                SupportStatus.SUPPORTED, json.encodeToString(listOf("p-gfc-2", "p-gfc-3", "p-gfc-4")), lockedByUser = false,
            ),
            BriefBlockEntity(
                "blk-gfc-2", "bs-gfc-2", 0,
                "Global surplus capital flows compressed Treasury yields and drove demand for AAA structured mortgage tranches.",
                SupportStatus.SUPPORTED, json.encodeToString(listOf("p-gfc-5")), lockedByUser = false,
            ),
            BriefBlockEntity(
                "blk-gfc-3", "bs-gfc-3", 0,
                "Low 2002–2004 rates remain debated against regulatory supervision failures in cross-country comparisons.",
                SupportStatus.SUPPORTED, json.encodeToString(listOf("p-gfc-7", "p-gfc-8")), lockedByUser = false,
            ),
        )

        val diffs = listOf(
            PendingBriefDiffEntity(
                id = "diff-gfc-demo",
                projectId = "proj-2008",
                sectionId = "bs-gfc-3",
                targetBlockId = null,
                triggerSourceId = "src-gfc-news",
                action = DiffAction.ADD,
                beforeText = null,
                afterText = "Macro Dispatch retrospective notes peer countries with lower rates avoided systemic collapse when strict underwriting rules remained enforced.",
                citationIdsJson = json.encodeToString(listOf("p-gfc-8")),
                status = DiffStatus.PENDING,
            ),
        )

        val contradictions = listOf(
            ContradictionEntity(
                "con-lap-1", "proj-laptops", "IdeaPad Slim 5 Battery Life",
                "src-lap-lenovo", "p-lap-3", "Official spec claims up to 14.5 hours of local 1080p video playback.",
                "src-lap-bytebench", "p-lap-6", "Active DaVinci Resolve editing drained the battery in 6h 50m.",
                "Lab video playback loop vs. continuous timeline scrubbing at 200 nits.",
                ConflictResolution.UNRESOLVED,
            ),
            ContradictionEntity(
                "con-lap-2", "proj-laptops", "ASUS Vivobook 16X Price",
                "src-lap-promo", "p-lap-12", "2024 affiliate article quotes ₹48,990 with bank cashback.",
                "src-lap-bytebench", "p-lap-7", "September 2026 review reports ₹54,490 street price.",
                "Outdated 2024 promo article vs. standard 2026 retail pricing.",
                ConflictResolution.UNRESOLVED,
            ),
            ContradictionEntity(
                "con-gfc-1", "proj-2008", "Primary Root Cause: Easy Money vs. Regulation",
                "src-gfc-fcic", "p-gfc-2", "FCIC cites devastating failures in regulation and OTC oversight.",
                "src-gfc-news", "p-gfc-7", "Monetary-policy camp points to low 2002–2004 rates fueling demand.",
                "Institutional supervision lens vs. macroeconomic rate cycle lens.",
                ConflictResolution.UNRESOLVED,
            ),
        )

        val blindSpots = listOf(
            BlindSpotEntity(
                "bspt-lap-1", "proj-laptops", BlindSpotCategory.OUTDATED,
                "Commercial guide is 2.7 years old",
                "DealPulse 2024 buying guide exceeds your 12-month Buyer freshness limit.",
                "ASUS Vivobook 16X RTX 2050 India price 2026", "src-lap-promo", false,
            ),
            BlindSpotEntity(
                "bspt-lap-2", "proj-laptops", BlindSpotCategory.SINGLE_SOURCE,
                "No lab fan-noise (dBA) measurement saved",
                "Thermal complaints currently rely solely on community forum anecdotes.",
                "Vivobook 16X vs IdeaPad Slim 5 fan noise dBA test", "src-lap-reddit", false,
            ),
            BlindSpotEntity(
                "bspt-gfc-1", "proj-2008", BlindSpotCategory.UNANSWERED_QUESTION,
                "Missing European bank contagion source",
                "Add a primary paper covering Northern Rock, Dexia, or UBS dollar funding stress.",
                "European bank contagion 2008 dollar funding BIS paper", null, false,
            ),
        )

        val laptopMatrix = ComparisonMatrixEntity(
            id = "mat-laptops",
            projectId = "proj-laptops",
            title = "Sub-₹55k Editing Laptop Specs",
            entitiesJson = json.encodeToString(
                listOf(
                    MatrixEntityDto("ent-lenovo", "IdeaPad Slim 5"),
                    MatrixEntityDto("ent-acer", "Acer Aspire 5"),
                    MatrixEntityDto("ent-asus", "Vivobook 16X"),
                )
            ),
            rowsJson = json.encodeToString(
                listOf(
                    MatrixRowDto(
                        "r-price", "Price (2026)",
                        mapOf(
                            "ent-lenovo" to MatrixCellDto("₹53,990", listOf("p-lap-1", "p-lap-7")),
                            "ent-acer" to MatrixCellDto("₹51,490", listOf("p-lap-7"), isBest = true),
                            "ent-asus" to MatrixCellDto("₹54,490", listOf("p-lap-7")),
                        ),
                    ),
                    MatrixRowDto(
                        "r-display", "Color Gamut",
                        mapOf(
                            "ent-lenovo" to MatrixCellDto("100% sRGB IPS", listOf("p-lap-2"), isBest = true),
                            "ent-acer" to MatrixCellDto("45% NTSC", listOf("p-lap-8")),
                            "ent-asus" to MatrixCellDto("45% NTSC (base)", listOf("p-lap-8")),
                        ),
                    ),
                    MatrixRowDto(
                        "r-export", "4K Export",
                        mapOf(
                            "ent-lenovo" to MatrixCellDto("10m 05s", listOf("p-lap-5")),
                            "ent-acer" to MatrixCellDto("9m 18s", listOf("p-lap-5")),
                            "ent-asus" to MatrixCellDto("6m 42s (RTX)", listOf("p-lap-5"), isBest = true),
                        ),
                    ),
                    MatrixRowDto(
                        "r-battery", "Editing Battery",
                        mapOf(
                            "ent-lenovo" to MatrixCellDto("6h 50m", listOf("p-lap-6"), isBest = true),
                            "ent-acer" to MatrixCellDto("4h 45m", listOf("p-lap-6")),
                            "ent-asus" to MatrixCellDto("3h 55m", listOf("p-lap-6")),
                        ),
                    ),
                    MatrixRowDto(
                        "r-ram", "RAM Upgrade",
                        mapOf(
                            "ent-lenovo" to MatrixCellDto("Soldered 16 GB", listOf("p-lap-10")),
                            "ent-acer" to MatrixCellDto("Dual slot (32 GB+)", listOf("p-lap-11"), isBest = true),
                            "ent-asus" to MatrixCellDto("Verify SKU"),
                        ),
                    ),
                )
            ),
        )

        val chats = listOf(
            ChatMessageEntity(
                "msg-lap-1", "proj-laptops", isUser = true,
                "Which laptop has the best screen without an external monitor?",
                json.encodeToString(emptyList<String>()), SupportStatus.SUPPORTED, false, ms("2026-12-20T10:00:00Z"),
            ),
            ChatMessageEntity(
                "msg-lap-2", "proj-laptops", isUser = false,
                "Lenovo IdeaPad Slim 5 leads clearly: official specs list a 100% sRGB IPS panel, while ByteBench testing confirmed both Aspire 5 and base Vivobook 16X use 45% NTSC panels.",
                json.encodeToString(listOf("p-lap-2", "p-lap-8")), SupportStatus.SUPPORTED, false, ms("2026-12-20T10:00:04Z"),
            ),
        )

        return Bundle(
            projects = listOf(laptopProject, gfcProject, inboxProject),
            sources = sources,
            passages = passages,
            sections = sections,
            blocks = blocks,
            diffs = diffs,
            contradictions = contradictions,
            blindSpots = blindSpots,
            matrices = listOf(laptopMatrix),
            chats = chats,
        )
    }

    suspend fun populate(dao: ThreadmarkDao) {
        if (dao.countProjects() > 0) return
        val b = createBundle()
        dao.upsertProjects(b.projects)
        dao.upsertSources(b.sources)
        dao.upsertPassages(b.passages)
        dao.upsertBriefSections(b.sections)
        dao.upsertBriefBlocks(b.blocks)
        dao.upsertPendingDiffs(b.diffs)
        dao.upsertContradictions(b.contradictions)
        dao.upsertBlindSpots(b.blindSpots)
        dao.upsertMatrices(b.matrices)
        dao.upsertChatMessages(b.chats)
    }
}
