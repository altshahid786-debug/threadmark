/**
 * Single source of truth for brand identity and sensible workspace defaults.
 * Swap APP_NAME here to rebrand the entire application cleanly.
 */
export const APP_CONFIG = {
  APP_NAME: 'Threadmark',
  APP_TAGLINE: 'Proof-first research workspace',
  STORAGE_KEY: 'threadmark-workspace-v1',
  IDB_NAME: 'threadmark-db',
  IDB_STORE: 'state',
  SCHEME_KEY: 'threadmark-color-scheme',
  DEFAULT_FRESHNESS_MONTHS: 18,
  MODE_PRESETS: {
    general: {
      label: 'General Research',
      shortLabel: 'General',
      description: 'Balanced brief, conflicts, and open questions.',
      freshnessMonths: 18,
      defaultHeadings: [
        'Executive Takeaway',
        'Key Findings',
        'Open Conflicts',
        "What's Still Unclear",
        'Next Steps / Decision',
      ],
      defaultAttributes: ['Summary', 'Strengths', 'Limitations', 'Best For'],
    },
    student: {
      label: 'Student / Academic',
      shortLabel: 'Academic',
      description: 'Emphasizes primary papers, citations, and counterarguments.',
      freshnessMonths: 60,
      defaultHeadings: [
        'Thesis & Takeaway',
        'Primary Evidence',
        'Counterarguments & Debates',
        'Unanswered Questions',
        'Study Summary',
      ],
      defaultAttributes: ['Core Argument', 'Evidence Quality', 'Limitations', 'Key Citation'],
    },
    buyer: {
      label: 'Buyer / Comparison',
      shortLabel: 'Buyer',
      description: 'Spec matrices, community sentiment, and 12-month price freshness.',
      freshnessMonths: 12,
      defaultHeadings: [
        'Bottom Line Recommendation',
        'Real-World Findings',
        'Marketing vs. User Conflicts',
        'Gaps to Verify Before Buying',
        'Decision Checklist',
      ],
      defaultAttributes: ['Price', 'Display / Key Spec', 'Performance', 'Battery / Build', 'Community Caveat', 'Verdict'],
    },
    creator: {
      label: 'Creator / Journalist',
      shortLabel: 'Creator',
      description: 'Timeline clarity, timestamped quotes, and fact-check flags.',
      freshnessMonths: 12,
      defaultHeadings: [
        'Hook & Core Angle',
        'Verified Facts & Quotes',
        'Disputed Claims',
        'Needs Fact-Check',
        'Script Outline',
      ],
      defaultAttributes: ['Claim / Beat', 'Verification Status', 'Best Quote', 'Source Type'],
    },
  },
} as const;
