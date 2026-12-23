# Threadmark

**A calm, proof-first research workspace** that replaces messy browser tabs and unsourced AI chat threads with a Living Brief, click-to-highlight exact citations, an Evidence Bank, a side-by-side Comparison Matrix, Contradiction & Freshness checks, and clean one-click exports.

Runs **100% locally in your browser** out of the box (IndexedDB with `localStorage` fallback) — zero signup walls, zero setup friction, and ready to use on Day 1 with two complete demo projects.

- **Live Web App:** https://altshahid786-debug.github.io/threadmark/ (now installable/offline-capable via Service Worker)
- **Android APK Download (v1.1.0):** https://github.com/altshahid786-debug/threadmark/releases/download/v1.1.0/threadmark-v1.1.0-debug.apk ([All Releases](https://github.com/altshahid786-debug/threadmark/releases))

---

## Core Features

- **Live Internet Search + Permanent Offline Search Vault (v1.1.0):**
  - **Web App:** Search Wikipedia, OpenAlex scholarly papers, Hacker News / live web discussions, and an optional custom SearXNG JSON endpoint straight from the Project Hub, Top Bar **Web** button, or Center Pane **Web Search** tab. Every searched query & snippet is saved automatically in IndexedDB (`cachedSearches`) — repeating a search or going offline loads saved results instantly with zero repeated lookups, plus fuzzy search across all past searches and 1-click full-text offline saving (`Save Offline`). Includes a same-origin Service Worker (`public/sw.js`) so the app itself opens offline after the first visit.
  - **Android App:** Direct CORS-free live web search across **DuckDuckGo HTML Web Search**, **Wikipedia**, **OpenAlex papers**, and **Hacker News**, persisted permanently inside Room v2 (`cached_searches` with safe `MIGRATION_1_2`) so every searched query works later in Airplane Mode. Tap **Save Offline** on any result to download full readable article text via `CaptureWorker` or Wikipedia extract API.

- **Project Hub & One-Box Starter:** Jump right back in with **Pick Up Where You Left Off** recap cards (concluded findings, source credibility mix, open questions), or type any research question with a Workspace Mode preset (`General`, `Student / Academic`, `Buyer / Comparison`, `Creator / Journalist`).
- **3-Pane Desktop / 5-Tab Mobile Workspace:**
  - **Sources & Evidence Bank:** Universal drop zone for URLs (with honest CORS/paywall fallback to paste text), `.txt`/`.md`/`.pdf` files, timestamped transcripts, quick notes, and voice dictation. Filter by `All`, `Unread`, `Flagged`, or `Quotes`, and search every saved highlight with personal notes.
  - **Clutter-Free Reader View:** Adjustable font size and reading width, scroll progress tracking, clickable YouTube timestamp badges (`[01:15]`, `[04:12]`), inline text-selection actions (`Save Quote`, `Send to Brief`, `Ask About This`), and smooth click-to-highlight passage jumps.
  - **Living Brief:** Editable, reorderable brief sections with lock toggles so automated updates never overwrite hand-edited lines. New sources emit non-destructive **Pending Updates** (`Accept`, `Reject`, `Accept All`) with a one-click **Undo merge** snapshot.
  - **Grounded Ask Sources Chat:** Strictly answers from your saved passages with clickable citations, an optional toggle separating unverified general knowledge, and one-click **Add to Brief**.
  - **Compare Matrix:** Editable, sortable side-by-side table with inline citation badges, winner highlights, row/column controls, and CSV export.
  - **Conflicts & Gaps:** Side-by-side Contradiction Cards with resolution states (`Prefer Newer / B`, `Keep Both`, `Dismiss`) plus Blind-Spot & Freshness alerts with 1-click search query copy.
- **Exports & Portability:** Live preview modal supporting **Markdown with footnotes**, **Rich HTML copy** (for Google Docs / Word), **Print-ready PDF** (`@media print`), **APA 7 / MLA 9 / Chicago / Inline** bibliography formatting, **CSV matrix**, and full **JSON backup import/export**.
- **Keyboard-First & Accessible:** `Cmd/Ctrl+K` quick search/capture palette, `N` drop note, `J`/`K` switch sources, `B` brief, `C` chat, `G` gaps, `E` export, `?` shortcuts modal, plus Light Paper (`#FAF9F6`) & Dark Slate (`#111318`) themes with `forced-colors` and `prefers-reduced-motion` support.
- **Quick-Capture Ready:** Includes a PWA Web Share Target manifest (`public/manifest.json`) and a bookmarklet snippet inside **Settings**.

---

## Included Demo Projects

1. **Best budget laptops for editing under ₹55,000** (`Buyer / Comparison`): 5 sources (official spec sheet, independent benchmarks, community thread, outdated 2024 commercial guide, timestamped YouTube transcript), 2 pre-seeded contradictions, 3 blind spots, a 6-row comparison matrix, and a locked recommendation block.
2. **Causes of the 2008 global financial crisis** (`Student / Academic`): 4 sources (FCIC report, BIS working paper, macro retrospective, seminar notes), competing causal hypotheses, and open research gaps.

---

## Local Development

```bash
npm install
npm run dev        # Start local dev server
npm run typecheck  # TypeScript check
npm test           # Run Vitest unit & referential-integrity tests
npm run lint       # Run Oxlint
npm run build      # Build production bundle into dist/
```

## Deploy

### Netlify
This repository includes [netlify.toml](netlify.toml) pre-configured with `npm run build`, `dist` publish directory, security headers, caching, and SPA redirects.

### GitHub Pages
[.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml) runs `typecheck`, `test`, and `build` and publishes `dist/` automatically. In GitHub, open **Settings → Pages → Source: GitHub Actions** to enable the live site.

---

## Architecture

```text
src/
├── config.ts                  # Single-constant brand swap (APP_NAME) + mode presets
├── types.ts                   # Strict relational schema
├── data/seedData.ts           # Realistic Day-1 demo projects with exact passage offsets
├── services/
│   ├── repository.ts          # Swappable IndexedDB + localStorage adapter
│   ├── researchEngine.ts      # Ingestion, passage offsets, citation verifier, diffs, QA, conflicts
│   └── exportEngine.ts        # Markdown footnotes, CSV, Rich HTML, citations, JSON backup
├── hooks/useWorkspace.ts      # State controller, undo snapshots, jump bus
└── components/                # Hub, TopBar, Sources, Reader, Matrix, Conflicts, Brief, Chat, Modals
```

## Privacy & Extensibility

- All projects, sources, highlights, and optional personal API keys stay inside your browser (`IndexedDB` / `localStorage`).
- Swap `localWorkspaceRepository` in [src/services/repository.ts](src/services/repository.ts) to connect a cloud database, authentication, or vector search without rewriting UI components.
- Add an optional OpenAI-compatible API endpoint/key inside **Settings** for custom LLM synthesis.

## Native Android Companion App (`android/`)

A dedicated **offline-first Kotlin + Jetpack Compose + Material 3** companion app lives in [`android/`](android/) and links directly with the web workspace:

- **Offline-First Storage:** Room (SQLite) + **SQLite FTS5** virtual table (`passages_fts`) + DataStore Preferences + internal snapshot storage via `FileProvider`.
- **System-Level Capture:** Translucent **Quick-Save Share Sheet** (`ACTION_SEND`, `ACTION_SEND_MULTIPLE`), in-place text selection **`ACTION_PROCESS_TEXT` ("Save to Threadmark")**, `ACTION_VIEW` for `.pdf` / `.md` / `.txt` / `.json`, and launcher app shortcuts (`New Question`, `Paste Link`, `Quick Note`).
- **Background Queue:** `WorkManager` (`CaptureWorker`) downloads shared URLs when online, strips clutter with Jsoup, and honestly flags paywalls/blocks as `Needs Manual Paste` without discarding the URL.
- **2 Pre-Seeded Offline Demo Projects** + Quick Inbox ready immediately in Airplane Mode.
- **Web ↔ Android Bridge:**
  - Deep links: `threadmark://open?project=<id>` and `https://altshahid786-debug.github.io/threadmark` (button inside Web **Settings → Companion Android App**).
  - Bidirectional JSON v1 backups (`ThreadmarkBackupPayload`): Web **Export → Android Export (.json)** imports directly on Android, and Android **Export → JSON Backup** imports directly into Web **Settings → Import Backup (.json)**.

### Build Android Locally

```bash
cd android
gradle testDebugUnitTest assembleDebug
# Debug APK output: android/app/build/outputs/apk/debug/app-debug.apk
```

Requires JDK 17/21, Gradle 8.8 (or Android Studio Ladybug+), and Android SDK API 35. Automated builds & APK artifacts run via [.github/workflows/android-build.yml](.github/workflows/android-build.yml).

## Completed Phase 2 Features (Web) & Next Android V2 Extensions

- **Shipped on Web:** Creator **Timeline View** builder (chronological beats & fact-check pills in `Conflicts & Gaps` when `mode === 'creator'`), plus bidirectional **Web ↔ Android** backup & deep-link bridge.
- **Next Android V2 extensions:** Native `PdfRenderer` text extraction, ML Kit on-device screenshot OCR, `MediaRecorder` voice notes, Jetpack Glance widget, Quick Settings Tile, and tablet multi-pane `NavigableListDetailPaneScaffold`.

