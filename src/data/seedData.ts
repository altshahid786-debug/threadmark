import type { Passage, Source, WorkspaceState } from '../types';

function makePassages(
  sourceId: string,
  items: Array<{ id: string; text: string; timestamp?: string | null; isStarred?: boolean; userNote?: string | null; themeTag?: string | null }>
): { rawContent: string; passages: Passage[] } {
  const parts: string[] = [];
  const passages: Passage[] = [];
  let cursor = 0;
  for (const item of items) {
    const startOffset = cursor;
    const endOffset = startOffset + item.text.length;
    passages.push({
      id: item.id,
      sourceId,
      text: item.text,
      startOffset,
      endOffset,
      timestamp: item.timestamp ?? null,
      isStarred: Boolean(item.isStarred),
      userNote: item.userNote ?? null,
      themeTag: item.themeTag ?? null,
    });
    parts.push(item.text);
    cursor = endOffset + 2; // "\n\n"
  }
  return { rawContent: parts.join('\n\n'), passages };
}

function buildSource(
  meta: Omit<Source, 'rawContent' | 'passages'>,
  items: Array<{ id: string; text: string; timestamp?: string | null; isStarred?: boolean; userNote?: string | null; themeTag?: string | null }>
): Source {
  const { rawContent, passages } = makePassages(meta.id, items);
  return { ...meta, rawContent, passages };
}

// ============================================================================
// PROJECT 1: Buyer / Comparison — Budget Editing Laptops Under ₹55,000
// ============================================================================
const laptopSrc1 = buildSource(
  {
    id: 'src-lap-lenovo',
    projectId: 'proj-laptops',
    type: 'article',
    credibilityTier: 'official_docs',
    title: 'Lenovo IdeaPad Slim 5 (16", Ryzen 7 7730U) — Spec Sheet',
    author: 'Lenovo Product Docs',
    url: 'https://psref.example.com/ideapad-slim-5-gen8',
    publishedDate: '2026-04-12',
    addedAt: '2026-12-18T10:15:00Z',
    fetchStatus: 'offline_cached',
    readProgress: 100,
    topicGroup: 'Specs & Hardware',
  },
  [
    {
      id: 'p-lap-1',
      text: 'The IdeaPad Slim 5 Gen 8 configures an AMD Ryzen 7 7730U (8 cores / 16 threads), 16 GB soldered LPDDR4x-4266 RAM, and a 512 GB PCIe Gen 4 SSD at a typical India retail price of ₹53,990.',
      isStarred: true,
      themeTag: 'Specs',
    },
    {
      id: 'p-lap-2',
      text: 'Equipped with a 16-inch WUXGA (1920x1200) IPS panel rated at 300 nits with 100% sRGB color gamut coverage and an integrated full-size SD card reader.',
      isStarred: true,
      userNote: '100% sRGB matters hugely for reliable color grading.',
      themeTag: 'Display',
    },
    {
      id: 'p-lap-3',
      text: 'Battery testing via local 1080p video playback achieves up to 14.5 hours on the 56.6 Wh cell with Rapid Charge Boost (2 hours playback in 15 minutes).',
      themeTag: 'Battery',
    },
    {
      id: 'p-lap-4',
      text: 'Integrated AMD Radeon Vega 8 graphics handle 1080p multi-cam timelines cleanly, though heavy GPU-accelerated Fusion or Noise Reduction renders require significantly longer export times than discrete GPUs.',
      themeTag: 'Performance',
    },
  ]
);

const laptopSrc2 = buildSource(
  {
    id: 'src-lap-bytebench',
    projectId: 'proj-laptops',
    type: 'article',
    credibilityTier: 'news',
    title: 'Sub-₹55k Creator Laptop Shootout: Real Editing Benchmarks',
    author: 'Rohan Kulkarni, ByteBench India',
    url: 'https://bytebench.example.in/budget-editing-laptops-2026',
    publishedDate: '2026-09-22',
    addedAt: '2026-12-19T14:30:00Z',
    fetchStatus: 'parsed',
    readProgress: 85,
    topicGroup: 'Independent Benchmarks',
  },
  [
    {
      id: 'p-lap-5',
      text: 'In our standardized 10-minute 4K H.264 timeline export inside DaVinci Resolve 19, the ASUS Vivobook 16X (RTX 2050 4 GB) finished in 6m 42s, Acer Aspire 5 (i5-13500H) in 9m 18s, and Lenovo IdeaPad Slim 5 (Ryzen 7 7730U) in 10m 05s.',
      isStarred: true,
      themeTag: 'Performance',
    },
    {
      id: 'p-lap-6',
      text: 'Unplugged active editing rundown (screen at 200 nits, Resolve timeline scrubbing) drained the IdeaPad Slim 5 in 6 hours 50 minutes, the Aspire 5 in 4 hours 45 minutes, and the Vivobook 16X in 3 hours 55 minutes.',
      isStarred: true,
      themeTag: 'Battery',
    },
    {
      id: 'p-lap-7',
      text: 'Current street pricing in September 2026 places the IdeaPad Slim 5 at ₹53,990, the Acer Aspire 5 i5-13500H at ₹51,490, and the ASUS Vivobook 16X RTX 2050 at ₹54,490 during festival sales.',
      themeTag: 'Pricing',
    },
    {
      id: 'p-lap-8',
      text: 'Warning on displays: the Acer Aspire 5 and base Vivobook 16X both ship with 45% NTSC panels that noticeably undersaturate reds and skin tones compared to the IdeaPad Slim 5 100% sRGB screen.',
      isStarred: true,
      userNote: 'Dealbreaker unless editing on an external calibrated monitor.',
      themeTag: 'Display',
    },
  ]
);

const laptopSrc3 = buildSource(
  {
    id: 'src-lap-reddit',
    projectId: 'proj-laptops',
    type: 'article',
    credibilityTier: 'community',
    title: '6 Months Editing on Vivobook 16X vs IdeaPad Slim 5 (User Thread)',
    author: 'Community Compilation (r/VideoEditing & r/IndianGaming)',
    url: 'https://community.example.org/t/budget-editing-laptops-india',
    publishedDate: '2026-10-14',
    addedAt: '2026-12-20T08:45:00Z',
    fetchStatus: 'parsed',
    readProgress: 70,
    topicGroup: 'Community Feedback',
  },
  [
    {
      id: 'p-lap-9',
      text: 'Three long-term Vivobook 16X owners reported fan noise hitting distracting levels during back-to-back exports, plus a slight warm spot above the function keys after 20 minutes of rendering.',
      themeTag: 'Thermals',
    },
    {
      id: 'p-lap-10',
      text: 'IdeaPad Slim 5 users praise the quiet acoustics and keyboard travel for travel editing, but flag that RAM is completely soldered—16 GB cannot be upgraded later when Premiere Pro projects grow past 25 tracks.',
      isStarred: true,
      themeTag: 'Upgradability',
    },
    {
      id: 'p-lap-11',
      text: 'Acer Aspire 5 buyers highlight dual SO-DIMM slots enabling cheap 32 GB upgrades under ₹3,500, though most recommend budgeting for an external monitor due to the washed-out screen.',
      themeTag: 'Upgradability',
    },
  ]
);

const laptopSrc4 = buildSource(
  {
    id: 'src-lap-promo',
    projectId: 'proj-laptops',
    type: 'article',
    credibilityTier: 'commercial',
    title: 'Top 5 Cheap Editing Laptops Under 50K! (2024 Buying Guide)',
    author: 'DealPulse Affiliate Desk',
    url: 'https://dealpulse.example.net/best-editing-laptops-2024',
    publishedDate: '2024-03-11',
    addedAt: '2026-12-17T19:10:00Z',
    fetchStatus: 'offline_cached',
    readProgress: 40,
    isFlagged: true,
    topicGroup: 'Pricing & Deals',
  },
  [
    {
      id: 'p-lap-12',
      text: 'Grab the ASUS Vivobook 16X with RTX 2050 for as low as ₹48,990 using bank cashback offers — unbeatable GPU editing value for every beginner creator.',
      themeTag: 'Pricing',
    },
    {
      id: 'p-lap-13',
      text: 'Note: this guide ranks models using vendor-provided benchmark graphics without colorimeter measurements or sustained thermal logging.',
      themeTag: 'Caveat',
    },
  ]
);

const laptopSrc5 = buildSource(
  {
    id: 'src-lap-youtube',
    projectId: 'proj-laptops',
    type: 'youtube',
    credibilityTier: 'community',
    title: 'Budget Creator Laptop Tear-Down & Timeline Test (Video Transcript)',
    author: 'FrameCraft Studio (YouTube)',
    url: 'https://youtube.example.com/watch?v=framecraft55k',
    publishedDate: '2026-08-05',
    addedAt: '2026-12-21T12:00:00Z',
    fetchStatus: 'parsed',
    readProgress: 60,
    topicGroup: 'Independent Benchmarks',
  },
  [
    {
      id: 'p-lap-14',
      text: 'If you edit mainly for YouTube and Reels with basic LUTs, color accuracy matters more than shaving three minutes off an overnight export.',
      timestamp: '01:15',
      themeTag: 'Display',
    },
    {
      id: 'p-lap-15',
      text: 'Here is the real test: scrubbing 10-bit 4:2:2 proxy clips on the IdeaPad Slim 5 stays buttery smooth, while the Vivobook RTX 2050 accelerates heavy blur transitions noticeably faster.',
      timestamp: '04:12',
      isStarred: true,
      themeTag: 'Performance',
    },
    {
      id: 'p-lap-16',
      text: 'Also check the ports before buying—the IdeaPad includes a full-size SD card slot on the left edge, whereas the Aspire 5 forces you to carry a dongle on shoots.',
      timestamp: '07:48',
      themeTag: 'Ports',
    },
  ]
);

// ============================================================================
// PROJECT 2: Student / Academic — Causes of the 2008 Global Financial Crisis
// ============================================================================
const gfcSrc1 = buildSource(
  {
    id: 'src-gfc-fcic',
    projectId: 'proj-2008',
    type: 'pdf',
    credibilityTier: 'primary',
    title: 'Financial Crisis Inquiry Commission (FCIC) Final Report — Key Conclusions',
    author: 'U.S. Financial Crisis Inquiry Commission',
    url: 'https://fcic.example.gov/final-report-excerpt',
    publishedDate: '2011-01-27',
    addedAt: '2026-12-16T09:00:00Z',
    fetchStatus: 'offline_cached',
    readProgress: 100,
    topicGroup: 'Regulatory & Policy',
  },
  [
    {
      id: 'p-gfc-1',
      text: 'We conclude this financial crisis was avoidable. The crisis was the result of human action and inaction, not of Mother Nature or computer models gone haywire.',
      isStarred: true,
      userNote: 'Anchor thesis statement for the essay introduction.',
      themeTag: 'Thesis',
    },
    {
      id: 'p-gfc-2',
      text: 'Widespread failures in financial regulation and supervision proved devastating to the stability of the nation’s financial markets, particularly the exemption of over-the-counter derivatives from oversight.',
      isStarred: true,
      themeTag: 'Regulation',
    },
    {
      id: 'p-gfc-3',
      text: 'Dramatic breakdowns in corporate governance and risk management occurred at too many systemically important financial institutions, where leverage ratios surpassed 30-to-1.',
      themeTag: 'Leverage',
    },
  ]
);

const gfcSrc2 = buildSource(
  {
    id: 'src-gfc-bis',
    projectId: 'proj-2008',
    type: 'pdf',
    credibilityTier: 'primary',
    title: 'Shadow Banking, Repo Runs & Global Liquidity Fragility (BIS Paper)',
    author: 'Hyun Song Shin, Bank for International Settlements',
    url: 'https://bis.example.org/publ/work-paper-318',
    publishedDate: '2010-08-19',
    addedAt: '2026-12-17T11:20:00Z',
    fetchStatus: 'offline_cached',
    readProgress: 90,
    topicGroup: 'Shadow Banking',
  },
  [
    {
      id: 'p-gfc-4',
      text: 'The immediate trigger of the panic was not subprime mortgage losses alone, but a classic institutional bank run in the short-term wholesale repo market where haircuts spiked from 2% to over 40%.',
      isStarred: true,
      themeTag: 'Liquidity',
    },
    {
      id: 'p-gfc-5',
      text: 'Capital inflows from global trade-surplus economies suppressed long-term Treasury yields, fueling demand for AAA-rated structured mortgage securities created through securitization.',
      isStarred: true,
      themeTag: 'Global Flows',
    },
    {
      id: 'p-gfc-6',
      text: 'Credit rating agencies faced acute issuer-pays conflicts of interest, awarding AAA ratings to senior tranches bundled from fragile subprime collateral.',
      themeTag: 'Incentives',
    },
  ]
);

const gfcSrc3 = buildSource(
  {
    id: 'src-gfc-news',
    projectId: 'proj-2008',
    type: 'article',
    credibilityTier: 'news',
    title: 'Revisiting 2008: Did Easy Money or Lax Rules Break the System?',
    author: 'Elena Morales, Macro Dispatch',
    url: 'https://macrodispatch.example.com/2008-revisited-2025',
    publishedDate: '2025-11-04',
    addedAt: '2026-12-20T16:00:00Z',
    fetchStatus: 'parsed',
    readProgress: 100,
    topicGroup: 'Macro Policy',
  },
  [
    {
      id: 'p-gfc-7',
      text: 'Economists aligned with the monetary-policy view argue that keeping short-term interest rates too low between 2002 and 2004 inflated housing demand far faster than income growth.',
      themeTag: 'Monetary Policy',
    },
    {
      id: 'p-gfc-8',
      text: 'By contrast, regulatory scholars counter that peer economies with even lower interest rates avoided catastrophic banking collapses where stricter underwriting and capital buffers remained enforced.',
      isStarred: true,
      themeTag: 'Regulation',
    },
  ]
);

const gfcSrc4 = buildSource(
  {
    id: 'src-gfc-notes',
    projectId: 'proj-2008',
    type: 'note',
    credibilityTier: 'community',
    title: 'Seminar Discussion Notes — Historiography of 2008',
    author: 'Personal Lecture Notes',
    url: null,
    publishedDate: '2026-11-18',
    addedAt: '2026-12-21T18:10:00Z',
    fetchStatus: 'parsed',
    readProgress: 50,
    topicGroup: 'Synthesis Notes',
  },
  [
    {
      id: 'p-gfc-9',
      text: 'Important exam nuance: distinguish between the underlying vulnerability (leverage + subprime underwriting) and the acute accelerant (Lehman collapse + wholesale repo freeze).',
      isStarred: true,
      themeTag: 'Thesis',
    },
  ]
);

export function createSeedState(): WorkspaceState {
  return {
    projects: [
      {
        id: 'proj-laptops',
        title: 'Best budget laptops for editing under ₹55,000',
        researchQuestion: 'Which laptop under ₹55,000 offers the best balance of color accuracy, export speed, and battery life for 1080p/4K editing?',
        mode: 'buyer',
        freshnessThresholdMonths: 12,
        subQuestions: [
          'Which models actually include 100% sRGB displays under ₹55k?',
          'How much faster is a budget RTX 2050 vs. Ryzen 7 integrated graphics in DaVinci Resolve?',
          'Can RAM be upgraded later beyond 16 GB?',
          'What real-world battery and fan noise complaints do long-term owners report?',
        ],
        recap: {
          concluded: [
            'IdeaPad Slim 5 wins for portable color-accurate editing (100% sRGB + SD slot + ~6h50m editing battery).',
            'Vivobook 16X exports 4K timelines ~34% faster, but needs an external monitor and louder fans.',
          ],
          topSourceIds: ['src-lap-bytebench', 'src-lap-lenovo', 'src-lap-reddit'],
          openQuestions: [
            'Sustained fan dBA measurements during 30-min exports',
            'Check current December street price for Vivobook 16X',
          ],
          updatedAt: '2026-12-21T12:00:00Z',
        },
        createdAt: '2026-12-17T19:00:00Z',
        updatedAt: '2026-12-21T12:00:00Z',
      },
      {
        id: 'proj-2008',
        title: 'Causes of the 2008 global financial crisis',
        researchQuestion: 'What were the primary structural causes versus immediate triggers of the 2008 financial crisis?',
        mode: 'student',
        freshnessThresholdMonths: 60,
        subQuestions: [
          'How did deregulation and shadow banking amplify housing risk?',
          'What role did rating agency conflicts and leverage play?',
          'Was low interest-rate policy the root cause or a contributing factor?',
          'How did U.S. subprime losses spill into European banks?',
        ],
        recap: {
          concluded: [
            'Separating root vulnerabilities (leverage, lax oversight, AAA rating flaws) from the trigger (wholesale repo run) builds the strongest thesis.',
            'Economists still debate how heavily low 2002–2004 rates weighed vs. regulatory gaps.',
          ],
          topSourceIds: ['src-gfc-fcic', 'src-gfc-bis', 'src-gfc-news'],
          openQuestions: [
            'Add a dedicated primary source covering European bank contagion (e.g., Northern Rock / Dexia).',
          ],
          updatedAt: '2026-12-21T18:10:00Z',
        },
        createdAt: '2026-12-16T08:50:00Z',
        updatedAt: '2026-12-21T18:10:00Z',
      },
    ],
    sources: [
      laptopSrc1,
      laptopSrc2,
      laptopSrc3,
      laptopSrc4,
      laptopSrc5,
      gfcSrc1,
      gfcSrc2,
      gfcSrc3,
      gfcSrc4,
    ],
    briefSections: [
      // Project 1 brief
      {
        id: 'bs-lap-1',
        projectId: 'proj-laptops',
        heading: 'Bottom Line Recommendation',
        order: 0,
        lockedByUser: true,
        blocks: [
          {
            id: 'blk-lap-1',
            text: 'For solo creators editing on the laptop screen itself, the Lenovo IdeaPad Slim 5 (Ryzen 7 7730U, ₹53,990) is the safest overall pick thanks to its 100% sRGB display, SD card slot, and 6h 50m real editing battery.',
            supportStatus: 'supported',
            citationIds: ['p-lap-1', 'p-lap-2', 'p-lap-6', 'p-lap-16'],
            lockedByUser: true,
            factCheckStatus: 'verified',
          },
          {
            id: 'blk-lap-2',
            text: 'If you already own an external color-accurate monitor and prioritize raw render speed, the ASUS Vivobook 16X (RTX 2050) trims a 10-minute 4K export from 10m 05s down to 6m 42s.',
            supportStatus: 'supported',
            citationIds: ['p-lap-5', 'p-lap-8'],
            factCheckStatus: 'verified',
          },
        ],
      },
      {
        id: 'bs-lap-2',
        projectId: 'proj-laptops',
        heading: 'Real-World Findings',
        order: 1,
        lockedByUser: false,
        blocks: [
          {
            id: 'blk-lap-3',
            text: 'Display gamut is the sharpest divider below ₹55,000: both the Acer Aspire 5 and base Vivobook 16X ship with 45% NTSC panels that undersaturate skin tones.',
            supportStatus: 'supported',
            citationIds: ['p-lap-8', 'p-lap-14'],
            factCheckStatus: 'verified',
          },
          {
            id: 'blk-lap-4',
            text: 'Long-term RAM headroom favors the Acer Aspire 5 (upgradable to 32 GB cheaply), whereas the IdeaPad Slim 5 RAM is soldered at 16 GB.',
            supportStatus: 'supported',
            citationIds: ['p-lap-10', 'p-lap-11'],
            factCheckStatus: 'verified',
          },
          {
            id: 'blk-lap-5',
            text: 'Expect mild thermal throttling after 40 minutes of continuous color-grading on compact ultrabooks.',
            supportStatus: 'needs_source',
            citationIds: [],
            factCheckStatus: 'needs_source',
          },
        ],
      },
      {
        id: 'bs-lap-3',
        projectId: 'proj-laptops',
        heading: 'Decision Checklist',
        order: 2,
        lockedByUser: false,
        blocks: [
          {
            id: 'blk-lap-6',
            text: 'Verify exact SKU panel rating (100% sRGB vs. 45% NTSC) in the checkout invoice before ordering.',
            supportStatus: 'inferred',
            citationIds: ['p-lap-2', 'p-lap-8'],
          },
        ],
      },
      // Project 2 brief
      {
        id: 'bs-gfc-1',
        projectId: 'proj-2008',
        heading: 'Thesis & Takeaway',
        order: 0,
        lockedByUser: false,
        blocks: [
          {
            id: 'blk-gfc-1',
            text: 'The 2008 crisis resulted from interacting structural failures — extreme 30:1 leverage, opaque OTC derivatives, and conflicted AAA credit ratings — detonated by an acute run in the short-term wholesale repo market.',
            supportStatus: 'supported',
            citationIds: ['p-gfc-1', 'p-gfc-3', 'p-gfc-4', 'p-gfc-6'],
            factCheckStatus: 'verified',
          },
        ],
      },
      {
        id: 'bs-gfc-2',
        projectId: 'proj-2008',
        heading: 'Primary Evidence',
        order: 1,
        lockedByUser: false,
        blocks: [
          {
            id: 'blk-gfc-2',
            text: 'Global trade-surplus capital inflows suppressed safe-asset yields, creating intense demand for AAA-rated mortgage-backed securities engineered through securitization.',
            supportStatus: 'supported',
            citationIds: ['p-gfc-5'],
          },
          {
            id: 'blk-gfc-3',
            text: 'Wholesale repo haircuts spiked from 2% to over 40%, freezing funding for investment banks far beyond initial subprime losses.',
            supportStatus: 'supported',
            citationIds: ['p-gfc-4'],
          },
        ],
      },
      {
        id: 'bs-gfc-3',
        projectId: 'proj-2008',
        heading: 'Counterarguments & Debates',
        order: 2,
        lockedByUser: false,
        blocks: [
          {
            id: 'blk-gfc-4',
            text: 'One camp blames overly accommodative 2002–2004 U.S. interest rates for inflating housing prices, while regulatory scholars note countries with lower rates avoided collapse where underwriting remained strict.',
            supportStatus: 'supported',
            citationIds: ['p-gfc-7', 'p-gfc-8'],
            factCheckStatus: 'disputed',
          },
        ],
      },
    ],
    pendingDiffs: [],
    contradictions: [
      {
        id: 'con-lap-1',
        projectId: 'proj-laptops',
        topic: 'IdeaPad Slim 5 Battery Life',
        sourceA: {
          sourceId: 'src-lap-lenovo',
          passageId: 'p-lap-3',
          claimSummary: 'Official spec claims up to 14.5 hours of local 1080p video playback.',
        },
        sourceB: {
          sourceId: 'src-lap-bytebench',
          passageId: 'p-lap-6',
          claimSummary: 'Independent active editing test drained the battery in 6 hours 50 minutes.',
        },
        likelyReason: 'Lab video playback loop (low brightness, minimal CPU load) vs. continuous DaVinci Resolve timeline scrubbing at 200 nits.',
        resolution: 'unresolved',
      },
      {
        id: 'con-lap-2',
        projectId: 'proj-laptops',
        topic: 'ASUS Vivobook 16X Street Price',
        sourceA: {
          sourceId: 'src-lap-promo',
          passageId: 'p-lap-12',
          claimSummary: 'Commercial 2024 buying guide quotes ₹48,990 with bank cashback.',
        },
        sourceB: {
          sourceId: 'src-lap-bytebench',
          passageId: 'p-lap-7',
          claimSummary: 'September 2026 review reports ₹54,490 typical festival street price.',
        },
        likelyReason: 'Outdated 2024 affiliate article (33 months old) combined with promotional bank cashback versus standard 2026 retail pricing.',
        resolution: 'unresolved',
      },
      {
        id: 'con-gfc-1',
        projectId: 'proj-2008',
        topic: 'Primary Root Cause: Monetary Policy vs. Deregulation',
        sourceA: {
          sourceId: 'src-gfc-fcic',
          passageId: 'p-gfc-2',
          claimSummary: 'FCIC attributes primary blame to widespread failures in regulation and OTC derivatives oversight.',
        },
        sourceB: {
          sourceId: 'src-gfc-news',
          passageId: 'p-gfc-7',
          claimSummary: 'Monetary-policy camp argues 2002–2004 low interest rates fueled the unsustainable housing boom.',
        },
        likelyReason: 'Different analytical lenses: institutional supervision failures vs. macroeconomic liquidity cycles; both likely interacted.',
        resolution: 'unresolved',
      },
    ],
    blindSpots: [
      {
        id: 'bspt-lap-1',
        projectId: 'proj-laptops',
        category: 'outdated',
        title: 'Commercial guide is over 2.5 years old',
        description: 'DealPulse affiliate guide was published in March 2024, exceeding your 12-month buyer freshness limit.',
        suggestedQuery: 'ASUS Vivobook 16X RTX 2050 India price December 2026',
        relatedSourceId: 'src-lap-promo',
        dismissed: false,
      },
      {
        id: 'bspt-lap-2',
        projectId: 'proj-laptops',
        category: 'single_source',
        title: 'Thermal & fan noise rely only on forum anecdotes',
        description: 'No lab decibel (dBA) or chassis temperature measurements are saved yet for sustained 30-minute exports.',
        suggestedQuery: 'Vivobook 16X vs IdeaPad Slim 5 sustained thermal fan noise dBA test',
        relatedSourceId: 'src-lap-reddit',
        dismissed: false,
      },
      {
        id: 'bspt-lap-3',
        projectId: 'proj-laptops',
        category: 'missing_angle',
        title: 'Unchecked: After-sales warranty & hinge durability',
        description: 'Budget 16-inch chassis often trade hinge reinforcement for price — check local service coverage before buying.',
        suggestedQuery: 'Lenovo IdeaPad Slim 5 vs Acer Aspire 5 hinge reliability India warranty',
        relatedSourceId: null,
        dismissed: false,
      },
      {
        id: 'bspt-gfc-1',
        projectId: 'proj-2008',
        category: 'unanswered_question',
        title: 'Unanswered sub-question: European contagion',
        description: 'None of your saved sources detail how U.S. MBS exposure spread directly to European banks (Northern Rock, Dexia, UBS).',
        suggestedQuery: 'European bank contagion 2008 dollar funding shortage BIS paper',
        relatedSourceId: null,
        dismissed: false,
      },
      {
        id: 'bspt-gfc-2',
        projectId: 'proj-2008',
        category: 'missing_angle',
        title: 'Add borrower-level & housing supply evidence',
        description: 'Current sources focus heavily on institutional finance; adding household debt / regional zoning data balances the argument.',
        suggestedQuery: 'subprime mortgage household debt growth 2001 2007 Federal Reserve data',
        relatedSourceId: null,
        dismissed: false,
      },
    ],
    matrices: [
      {
        id: 'mat-laptops',
        projectId: 'proj-laptops',
        entities: [
          { id: 'ent-lenovo', name: 'IdeaPad Slim 5' },
          { id: 'ent-acer', name: 'Acer Aspire 5' },
          { id: 'ent-asus', name: 'Vivobook 16X' },
        ],
        attributes: [
          {
            id: 'attr-price',
            label: 'Street Price (2026)',
            cells: {
              'ent-lenovo': { value: '₹53,990', citationIds: ['p-lap-1', 'p-lap-7'], isBest: false },
              'ent-acer': { value: '₹51,490', citationIds: ['p-lap-7'], isBest: true },
              'ent-asus': { value: '₹54,490', citationIds: ['p-lap-7'], isBest: false },
            },
          },
          {
            id: 'attr-display',
            label: 'Display Color Gamut',
            cells: {
              'ent-lenovo': { value: '100% sRGB IPS (300 nits)', citationIds: ['p-lap-2'], isBest: true },
              'ent-acer': { value: '45% NTSC', citationIds: ['p-lap-8'], isBest: false },
              'ent-asus': { value: '45% NTSC (base SKU)', citationIds: ['p-lap-8'], isBest: false },
            },
          },
          {
            id: 'attr-export',
            label: '4K Resolve Export',
            cells: {
              'ent-lenovo': { value: '10m 05s', citationIds: ['p-lap-5'], isBest: false },
              'ent-acer': { value: '9m 18s', citationIds: ['p-lap-5'], isBest: false },
              'ent-asus': { value: '6m 42s (RTX 2050)', citationIds: ['p-lap-5'], isBest: true },
            },
          },
          {
            id: 'attr-battery',
            label: 'Editing Battery',
            cells: {
              'ent-lenovo': { value: '6h 50m', citationIds: ['p-lap-6'], isBest: true },
              'ent-acer': { value: '4h 45m', citationIds: ['p-lap-6'], isBest: false },
              'ent-asus': { value: '3h 55m', citationIds: ['p-lap-6'], isBest: false },
            },
          },
          {
            id: 'attr-ram',
            label: 'RAM Upgradability',
            cells: {
              'ent-lenovo': { value: 'Soldered (16 GB max)', citationIds: ['p-lap-10'], isBest: false },
              'ent-acer': { value: 'Dual SO-DIMM (32 GB+)', citationIds: ['p-lap-11'], isBest: true },
              'ent-asus': { value: 'Verify SKU slot', citationIds: [], isBest: false },
            },
          },
          {
            id: 'attr-sd',
            label: 'Full-Size SD Slot',
            cells: {
              'ent-lenovo': { value: 'Yes (left edge)', citationIds: ['p-lap-2', 'p-lap-16'], isBest: true },
              'ent-acer': { value: 'No (needs dongle)', citationIds: ['p-lap-16'], isBest: false },
              'ent-asus': { value: 'Check SKU spec', citationIds: [], isBest: false },
            },
          },
        ],
      },
      {
        id: 'mat-2008',
        projectId: 'proj-2008',
        entities: [
          { id: 'ent-reg', name: 'Regulatory Failure' },
          { id: 'ent-repo', name: 'Shadow Bank Run' },
          { id: 'ent-mon', name: 'Low Rates & Flows' },
        ],
        attributes: [
          {
            id: 'attr-mech',
            label: 'Core Mechanism',
            cells: {
              'ent-reg': { value: 'Exempt OTC derivatives & weak oversight', citationIds: ['p-gfc-2'], isBest: false },
              'ent-repo': { value: 'Repo haircuts spiked 2% → 40%+', citationIds: ['p-gfc-4'], isBest: true },
              'ent-mon': { value: '2002–04 low rates + surplus inflows', citationIds: ['p-gfc-5', 'p-gfc-7'], isBest: false },
            },
          },
          {
            id: 'attr-role',
            label: 'Role in Timeline',
            cells: {
              'ent-reg': { value: 'Structural vulnerability', citationIds: ['p-gfc-1', 'p-gfc-2'], isBest: true },
              'ent-repo': { value: 'Acute crisis accelerant', citationIds: ['p-gfc-4', 'p-gfc-9'], isBest: false },
              'ent-mon': { value: 'Demand-fueling backdrop', citationIds: ['p-gfc-5', 'p-gfc-7'], isBest: false },
            },
          },
          {
            id: 'attr-critique',
            label: 'Key Counterpoint',
            cells: {
              'ent-reg': { value: 'Interacts with capital inflows', citationIds: ['p-gfc-5'], isBest: false },
              'ent-repo': { value: 'Wouldn’t trigger without weak assets', citationIds: ['p-gfc-6'], isBest: false },
              'ent-mon': { value: 'Peer nations avoided collapse', citationIds: ['p-gfc-8'], isBest: true },
            },
          },
        ],
      },
    ],
    chatMessages: [
      {
        id: 'msg-lap-1',
        projectId: 'proj-laptops',
        role: 'user',
        content: 'Which laptop has the best screen for color grading without an external monitor?',
        citationIds: [],
        supportStatus: 'supported',
        usedGeneralKnowledge: false,
        createdAt: '2026-12-20T10:00:00Z',
      },
      {
        id: 'msg-lap-2',
        projectId: 'proj-laptops',
        role: 'assistant',
        content:
          'The Lenovo IdeaPad Slim 5 (16", Ryzen 7 7730U) is the clear winner on screen quality: Lenovo lists a 100% sRGB, 300-nit IPS panel, whereas independent testing confirmed both the Acer Aspire 5 and base Vivobook 16X ship with 45% NTSC panels that undersaturate skin tones.',
        citationIds: ['p-lap-2', 'p-lap-8', 'p-lap-14'],
        supportStatus: 'supported',
        usedGeneralKnowledge: false,
        createdAt: '2026-12-20T10:00:05Z',
      },
      {
        id: 'msg-gfc-1',
        projectId: 'proj-2008',
        role: 'user',
        content: 'Was the crisis triggered mainly by subprime mortgages?',
        citationIds: [],
        supportStatus: 'supported',
        usedGeneralKnowledge: false,
        createdAt: '2026-12-20T16:15:00Z',
      },
      {
        id: 'msg-gfc-2',
        projectId: 'proj-2008',
        role: 'assistant',
        content:
          'Not by subprime losses alone. Research from the BIS emphasizes that the immediate panic came from a wholesale run in the short-term repo market — where haircuts jumped from 2% to over 40% — layered atop 30:1 institutional leverage and conflicted AAA ratings.',
        citationIds: ['p-gfc-3', 'p-gfc-4', 'p-gfc-6'],
        supportStatus: 'supported',
        usedGeneralKnowledge: false,
        createdAt: '2026-12-20T16:15:04Z',
      },
    ],
    briefSnapshots: {},
    activeProjectId: null, // Opens Project Hub on first load
    settings: {
      theme: 'system',
      readerFontSize: 'md',
      readerWidth: 'standard',
      aiEndpoint: '',
      aiApiKey: '',
    },
  };
}
