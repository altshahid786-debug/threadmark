export type WorkspaceMode = 'general' | 'student' | 'buyer' | 'creator';

export type SourceType = 'article' | 'pdf' | 'youtube' | 'image_ocr' | 'note' | 'transcript';

export type CredibilityTier =
  | 'primary'
  | 'official_docs'
  | 'news'
  | 'community'
  | 'commercial'
  | 'unknown';

export type FetchStatus = 'parsed' | 'offline_cached' | 'needs_manual_paste' | 'failed';

export type SupportStatus = 'supported' | 'inferred' | 'needs_source';

export type ConflictResolution = 'unresolved' | 'prefer_a' | 'prefer_b' | 'keep_both' | 'dismissed';

export type BlindSpotCategory = 'missing_angle' | 'single_source' | 'outdated' | 'unanswered_question';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface Passage {
  id: string;
  sourceId: string;
  text: string;
  startOffset: number;
  endOffset: number;
  timestamp: string | null; // e.g., "04:12"
  isStarred: boolean;
  userNote: string | null;
  themeTag: string | null;
}

export interface Source {
  id: string;
  projectId: string;
  type: SourceType;
  credibilityTier: CredibilityTier;
  title: string;
  author: string | null;
  url: string | null;
  publishedDate: string | null; // ISO date
  addedAt: string; // ISO date
  fetchStatus: FetchStatus;
  readProgress: number; // 0..100
  rawContent: string;
  passages: Passage[];
  topicGroup?: string;
  isFlagged?: boolean;
  fetchNote?: string | null;
}

export interface BriefBlock {
  id: string;
  text: string;
  supportStatus: SupportStatus;
  citationIds: string[];
  lockedByUser?: boolean;
  factCheckStatus?: 'verified' | 'disputed' | 'needs_source';
}

export interface BriefSection {
  id: string;
  projectId: string;
  heading: string;
  order: number;
  lockedByUser: boolean;
  blocks: BriefBlock[];
}

export interface PendingBriefDiff {
  id: string;
  projectId: string;
  sectionId: string;
  triggerSourceId: string;
  action: 'add' | 'update' | 'conflict_flag';
  beforeText: string | null;
  afterText: string;
  citationIds: string[];
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
}

export interface Contradiction {
  id: string;
  projectId: string;
  topic: string;
  sourceA: { sourceId: string; passageId: string; claimSummary: string };
  sourceB: { sourceId: string; passageId: string; claimSummary: string };
  likelyReason: string;
  resolution: ConflictResolution;
}

export interface BlindSpot {
  id: string;
  projectId: string;
  category: BlindSpotCategory;
  title: string;
  description: string;
  suggestedQuery: string;
  relatedSourceId: string | null;
  dismissed: boolean;
}

export interface MatrixCell {
  value: string;
  citationIds: string[];
  isBest: boolean;
}

export interface ComparisonMatrix {
  id: string;
  projectId: string;
  entities: Array<{ id: string; name: string }>;
  attributes: Array<{
    id: string;
    label: string;
    cells: Record<string, MatrixCell>;
  }>;
}

export interface ProjectRecap {
  concluded: string[];
  topSourceIds: string[];
  openQuestions: string[];
  updatedAt: string;
}

export interface Project {
  id: string;
  title: string;
  researchQuestion: string;
  mode: WorkspaceMode;
  freshnessThresholdMonths: number;
  subQuestions: string[];
  recap: ProjectRecap;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  projectId: string;
  role: 'user' | 'assistant';
  content: string;
  citationIds: string[];
  supportStatus: SupportStatus;
  usedGeneralKnowledge: boolean;
  createdAt: string;
}

export interface BriefSnapshot {
  projectId: string;
  sections: BriefSection[];
  savedAt: string;
  label: string;
}

export type OnlineSearchProvider = 'wikipedia' | 'openalex' | 'hackernews' | 'duckduckgo' | 'custom';

export interface OnlineSearchResult {
  id: string;
  title: string;
  url: string;
  snippet: string;
  fullText?: string | null;
  provider: OnlineSearchProvider;
  domain: string;
  credibilityTier: CredibilityTier;
  publishedDate: string | null;
  author: string | null;
}

export interface CachedSearchRecord {
  normalizedQuery: string;
  displayQuery: string;
  results: OnlineSearchResult[];
  providerSummary: string;
  searchedAt: string;
  lastOpenedAt: string;
}

export interface WorkspaceState {
  projects: Project[];
  sources: Source[];
  briefSections: BriefSection[];
  pendingDiffs: PendingBriefDiff[];
  contradictions: Contradiction[];
  blindSpots: BlindSpot[];
  matrices: ComparisonMatrix[];
  chatMessages: ChatMessage[];
  briefSnapshots: Record<string, BriefSnapshot>;
  cachedSearches?: CachedSearchRecord[];
  activeProjectId: string | null;
  settings: {
    theme: ThemePreference;
    readerFontSize: 'sm' | 'md' | 'lg';
    readerWidth: 'narrow' | 'standard' | 'wide';
    aiEndpoint: string;
    aiApiKey: string;
    customSearchEndpoint?: string;
  };
}

export interface HighlightJumpTarget {
  sourceId: string;
  passageId: string;
  fromPane: 'brief' | 'chat' | 'matrix' | 'conflicts' | 'evidence';
  nonce: number;
}
