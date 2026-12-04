export type Priority = "high" | "medium" | "low";
export type Level = "high" | "medium" | "low";
export type Verification = "confirmed" | "reported" | "recheck";

export interface RawTable {
  type: "table";
  caption: string;
  headers: string[];
  rows: string[][];
  notes: string[];
  bullets?: string[];
  sourceNote?: string;
  cmp?: boolean;
}
export interface RawText {
  type: "text";
  heading: string;
  paras: string[];
  bullets: string[];
  cmp?: boolean;
}
export type RawBlock = RawTable | RawText;

export interface NumberRow { k: string; v: string; n: string }
export interface Section {
  id: string;
  lib: "schemes" | "banking" | "insurance" | "static" | "current" | "lectures";
  title: string;
  group: string;
  overview: string;
  keyPoints: string[];
  numbers: NumberRow[];
  blocks: RawBlock[];
  tables: RawTable[];
  examNotes: string[];
  rapid: string[];
  recallIds: string[];
  schemeIds: string[];
}
export interface RecallPaper { paper: string; label: string; conf: string }
export interface Recall {
  id: string;
  q: string;
  a?: string;
  exp?: string;
  angle?: string;
  rel?: string;
  paper?: string;
  label?: string;
  conf?: string;
  papers: RecallPaper[];
  sectionId: string;
  alsoIn?: string[];
}
export interface Scheme {
  id: string;
  name: string;
  title: string;
  period: string;
  priority?: string;
  ministry?: string;
  minister?: string;
  agency?: string;
  objective?: string;
  benefit?: string;
  trap?: string;
  facts: string[];
  oneLook: Record<string, string>;
  sectionId: string;
  alsoIn?: string[];
}
export interface RawArticle {
  id: string;
  dateLabel: string;
  iso: string | null;
  month: string;
  category: string;
  title: string;
  body: string;
  flagged: boolean;
  static: boolean;
  extras: { q: string; label: string; conf: string; exp: string; angle: string; rel: string; a: string; sectionId: string }[];
  alsoIn: string[];
  origin: string;
  sectionId: string;
  sourceName?: string;
  sourceUrl?: string;
  pubDate?: string;
}
export interface ContentFile {
  sections: Section[];
  articles: RawArticle[];
  recall: Recall[];
  schemes: Scheme[];
  meta: { notesSnapshot: string; window: string; sources: string[]; pibFetchedOn?: string };
}

export interface Article {
  id: string;
  title: string;
  dateLabel: string;
  iso: string | null;
  monthKey: string; // 2026-06
  monthLabel: string; // June 2026
  category: string;
  summary: string;
  facts: string[];
  data: string[];
  angle: string[];
  extras: RawArticle["extras"];
  flagged: boolean;
  isStatic: boolean;
  status: Verification;
  priority: Priority;
  score: number;
  topicIds: string[];
  refTags: string[];
  cited: string[];
  sectionId: string;
  alsoIn: string[];
  origin: "dataset" | "import" | "pib";
  sourceName?: string;
  sourceUrl?: string;
  pubDate?: string;
  addedAt?: number;
}

export type TopicType =
  | "Regulator & Institution"
  | "Government Scheme"
  | "International Organisation"
  | "Concept"
  | "Report & Index"
  | "Static GK"
  | "Event & Award"
  | "Personality";

export interface TopicDef {
  id: string;
  name: string;
  type: TopicType;
  aliases: string[];
  intro?: string[];
  related?: string[];
  core?: boolean;
  hot?: boolean;
}

export type ChunkKind = "kp" | "num" | "row" | "bullet" | "exam" | "rapid" | "recall" | "scheme" | "article";
export interface Chunk {
  id: string;
  kind: ChunkKind;
  sectionId: string;
  text: string;
  ref?: string; // article/recall/scheme id
  tableKey?: string;
  rowIndex?: number;
  topicIds: string[];
}

export interface Topic extends Omit<TopicDef, "related"> {
  articleIds: string[];
  chunkIds: string[];
  mentions: number;
  related: { id: string; weight: number }[];
  hasPage: boolean;
  scheme?: Scheme;
  lastDate: string | null;
}
