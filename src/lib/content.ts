import topicDefs from "../data/topics.json";
import type {
  Article, Chunk, ChunkKind, ContentFile, Priority, RawArticle, Recall, Scheme, Section, Topic, TopicDef, Verification,
} from "./types";
import {
  CATEGORY_BASE, SCHEME_EXTRA_ALIASES, SCHEME_TOPIC_IDS,
} from "./curated";
import type { Cms } from "./storage";

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
export function monthLabelOf(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return `${MONTH_FULL[m - 1]} ${y}`;
}

// ---------------- topic matching ------------------------------------------------
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isAcronym = (a: string) => /^[A-Z0-9][A-Z0-9\-\. ]*$/.test(a) && /[A-Z]/.test(a) && a.length <= 8;
interface Matcher { cs: RegExp | null; ci: RegExp | null }
function buildMatcher(aliases: string[]): Matcher {
  const cs: string[] = [], ci: string[] = [];
  for (const a of aliases) {
    if (a.startsWith("re:")) { cs.push(a.slice(3)); continue; }
    const tailWord = /\w$/.test(a);
    const body = esc(a) + (tailWord && a.length > 4 && !isAcronym(a) ? "s?" : "");
    const src = `(?<![\\w-])${body}${tailWord ? "(?![\\w-])" : ""}`;
    (isAcronym(a) ? cs : ci).push(src);
  }
  return { cs: cs.length ? new RegExp(cs.join("|")) : null, ci: ci.length ? new RegExp(ci.join("|"), "i") : null };
}
const hit = (m: Matcher, t: string) => (m.cs && m.cs.test(t)) || (m.ci && m.ci.test(t)) || false;

// ---------------- model ---------------------------------------------------------
export interface SearchDoc { kind: "topic" | "article" | "fact" | "qa" | "scheme" | "section"; id: string; title: string; text: string; low: string; titleLow: string; ref: string; sectionId?: string; extra?: string }
export interface Model {
  meta: ContentFile["meta"];
  sections: Section[]; sectionMap: Map<string, Section>;
  articles: Article[]; articleMap: Map<string, Article>;
  recall: Recall[]; recallMap: Map<string, Recall>;
  schemes: Scheme[]; schemeMap: Map<string, Scheme>;
  topics: Topic[]; topicMap: Map<string, Topic>;
  chunks: Chunk[]; chunkMap: Map<string, Chunk>;
  months: string[]; dates: string[];
  searchDocs: SearchDoc[];
  topicsIn(text: string): string[];
  linker: { re: RegExp | null; lookup: (s: string) => string | undefined };
  categories: string[];
  version: number;
}

const FIG = [
  /(?:Rs\.?|USD|INR|₹)\s?[\d,]+(?:\.\d+)?(?:\s?(?:lakh crore|crore|lakh|million|billion|thousand|bn|mn))?(?:\s?(?:per quintal|a month|a year|\/year|per month))?/gi,
  /\b\d+(?:\.\d+)?\s?%/g,
  /\b\d{1,3}(?:st|nd|rd|th)\b(?:\s+(?:State\/UT|Navratna|Ramsar|UNESCO|site|CPSE|instalment))?/g,
  /\b[\d,]+(?:\.\d+)?\s?(?:crore|lakh|million|billion|MW|MWh|GW|medals|banks|countries|households|SHGs|passes|users|parks|ha|airports|wells)\b/gi,
];
export function extractData(text: string): string[] {
  const out: string[] = [];
  for (const r of FIG) for (const m of text.matchAll(r)) { const v = m[0].trim().replace(/\s+/g, " "); if (!out.some((o) => o.toLowerCase() === v.toLowerCase() || o.includes(v))) out.push(v); }
  return out.slice(0, 10);
}
const sentences = (t: string) =>
  t.split(/(?<!\b(?:Ltd|Rs|No|Dr|St|vs|approx|Mr|Mrs|Corp|Inc|Co|etc|i\.e|e\.g))(?<=[.!?])\s+(?=[A-Z0-9"'“(])/).map((x) => x.trim()).filter(Boolean);
const wc = (s: string) => s.split(/\s+/).filter(Boolean).length;

function composeSummary(a: RawArticle): { summary: string; facts: string[]; angle: string[] } {
  const base = sentences(a.body);
  const extra = a.extras.flatMap((e) => sentences(e.exp));
  const seen = new Set(base.map((s) => s.toLowerCase().replace(/[^a-z0-9]/g, "")));
  const add: string[] = [];
  for (const s of extra) {
    const k = s.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!seen.has(k) && !base.some((b) => k.includes(b.toLowerCase().replace(/[^a-z0-9]/g, "")) && b.length > 25)) { seen.add(k); add.push(s); }
  }
  let sum = [...base];
  for (const s of add) { if (wc(sum.join(" ")) >= 40) break; sum.push(s); }
  while (wc(sum.join(" ")) > 72 && sum.length > 1) sum.pop();
  const summary = sum.join(" ") || a.title;
  const sumKeys = new Set(sum.map((s) => s.toLowerCase().replace(/[^a-z0-9]/g, "")));
  const facts = [...base, ...add].filter((s) => s.length > 3);
  void sumKeys;
  const angle = a.extras.map((e) => e.angle).filter(Boolean).map((s) => s.replace(/\s*\[R[\d, R]+\]\s*$/, ""));
  return { summary, facts: Array.from(new Set(facts)), angle: Array.from(new Set(angle)) };
}

function sectionMonthKey(title: string): string | null {
  const m = title.match(/^(\w+)\s+(\d{4})$/);
  if (!m) return null;
  const i = MONTH_FULL.findIndex((x) => x.toLowerCase() === m[1].toLowerCase());
  return i < 0 ? null : `${m[2]}-${String(i + 1).padStart(2, "0")}`;
}
const REF_RE = /\[(R[\d]+(?:\s*,\s*R?[\d]+)*)\]/g;
const CITE = [/\bPIB\b/, /\bGazette\b/i, /\bCCEA\b/, /\bCabinet\b/i, /\bUNESCO\b/, /\bIMF\b/, /\bADB\b/, /\bIBPS recall\b/i, /\btranscript\b/i, /\bIRDAI\b/, /\bRBI\b/, /\bNITI Aayog\b/];

function buildArticle(a: RawArticle, sectionTitleOf: (id: string) => string, cms: Cms): Article {
  const { summary, facts, angle } = composeSummary(a);
  const textAll = `${a.title}. ${a.body} ${a.extras.map((e) => e.exp).join(" ")}`;
  const mk = a.iso ? a.iso.slice(0, 7) : null;
  const secKey = sectionMonthKey(a.month);
  const monthKey = secKey || mk || "unknown";
  const hasFig = /(?:Rs\.?|USD|₹)\s?[\d,]+|\d+(?:\.\d+)?\s?%|\b\d+(st|nd|rd|th)\b/.test(textAll);
  const confirmed = a.extras.some((e) => e.conf === "confirmed");
  const isStatic = a.static || a.category === "Important Days";
  const recheck = a.flagged || /\((recheck|recall)\)/i.test(a.title);
  const banky = /\b(bank|banking|RBI|SEBI|IRDAI|NPCI|UPI|loan|credit|insurance|MoU|financial inclusion)\b/i.test(`${a.title} ${a.body}`) && a.category !== "Banking & Finance";
  let score = (CATEGORY_BASE[a.category] ?? 1) + (banky ? 1 : 0) + (hasFig ? 1 : 0) + (confirmed ? 1 : 0) + (a.origin === "pib" ? 1 : 0) + (a.extras.length > 1 ? 1 : 0);
  if (isStatic) score = Math.min(score, 1);
  const priority: Priority = score >= 5 ? "high" : score >= 3 ? "medium" : "low";
  const status: Verification = recheck ? "recheck" : confirmed ? "confirmed" : "reported";
  const refs = new Set<string>();
  for (const e of a.extras) for (const t of `${e.angle} ${e.exp} ${e.rel}`.matchAll(REF_RE)) t[1].split(/\s*,\s*/).forEach((x) => refs.add(x.startsWith("R") ? x : "R" + x));
  const cited = CITE.filter((r) => r.test(textAll)).map((r) => r.source.replace(/\\b|\\/g, "").replace(/\(\?:.*\)/, ""));
  const art: Article = {
    id: a.id, title: a.title, dateLabel: a.dateLabel, iso: a.iso, monthKey, monthLabel: monthKey === "unknown" ? a.month : monthLabelOf(monthKey),
    category: a.category, summary, facts, data: extractData(`${a.title}. ${summary} ${a.body}`), angle, extras: a.extras, flagged: a.flagged,
    isStatic, status, priority, score,
    topicIds: [], refTags: Array.from(refs), cited: Array.from(new Set(cited.map((c) => c.replace(/\s+recall/i, " recall")))), sectionId: a.sectionId, alsoIn: a.alsoIn, origin: a.origin === "pib" ? "pib" : "dataset", sourceName: a.sourceName, sourceUrl: a.sourceUrl, pubDate: a.pubDate,
  };
  void sectionTitleOf; void cms;
  return art;
}

// ---------------- build -----------------------------------------------------
let versionCounter = 0;
export function buildModel(file: ContentFile, cms: Cms): Model {
  const sections = file.sections;
  const sectionMap = new Map(sections.map((s) => [s.id, s]));
  const recall = file.recall;
  const recallMap = new Map(recall.map((r) => [r.id, r]));
  const schemes = file.schemes;
  const schemeMap = new Map(schemes.map((s) => [s.id, s]));

  // topic definitions: curated + one per scheme record
  const defs: TopicDef[] = [...(topicDefs as TopicDef[])];
  const schemeTopic = new Map<string, string>();
  for (const s of schemes) {
    if (/\bvs\b/i.test(s.name)) continue;
    const id = SCHEME_TOPIC_IDS[s.id] || slugify(s.oneLook.name || s.name).replace(/^-+/, "");
    if (!id || defs.some((d) => d.id === id)) continue;
    const aliases = new Set<string>();
    const short = (s.oneLook.name || "").replace(/→/g, "").split(/\s*[\/+]\s*|\s{2,}/).map((x) => x.trim()).filter((x) => x.length > 2);
    short.forEach((x) => aliases.add(x));
    const colon = s.name.split(":")[0].trim(); if (colon.length > 2) aliases.add(colon.replace(/\s*\([^)]*\)\s*$/, ""));
    const par = s.name.match(/\(([A-Za-z0-9\-]{3,12})\)/); if (par) aliases.add(par[1]);
    (SCHEME_EXTRA_ALIASES[s.id] || []).forEach((x) => aliases.add(x));
    const nm = s.name.replace(/\s*\([A-Za-z0-9\-]{2,12}\)\s*$/, "");
    defs.push({ id, name: nm, type: "Government Scheme", aliases: Array.from(aliases).filter((x) => x.length > 2), core: true });
    schemeTopic.set(s.id, id);
  }
  const matchers = defs.map((d) => ({ d, m: buildMatcher(d.aliases) }));
  const topicsIn = (text: string): string[] => {
    const out: string[] = [];
    for (const { d, m } of matchers) if (hit(m, text)) out.push(d.id);
    return out;
  };

  // chunks ------------------------------------------------------------------
  const chunks: Chunk[] = [];
  let ci = 0;
  const addChunk = (kind: ChunkKind, sectionId: string, text: string, extra: Partial<Chunk> = {}) => {
    if (!text || text.length < 3) return;
    chunks.push({ id: `c${ci++}`, kind, sectionId, text, topicIds: [], ...extra });
  };
  for (const s of sections) {
    s.keyPoints.forEach((t) => addChunk("kp", s.id, t));
    s.numbers.forEach((n) => addChunk("num", s.id, `${n.k}${n.v ? ": " + n.v : ""}${n.n ? " — " + n.n : ""}`));
    s.examNotes.forEach((t) => addChunk("exam", s.id, t));
    s.rapid.forEach((t) => addChunk("rapid", s.id, t));
    s.blocks.forEach((b, bi) => {
      if (b.type === "text") { b.bullets.forEach((t) => addChunk("bullet", s.id, t)); b.paras.forEach((t) => addChunk("bullet", s.id, t)); }
      else {
        (b.bullets || []).forEach((t) => addChunk("bullet", s.id, t));
        b.rows.forEach((r, ri) => addChunk("row", s.id, r.join(" | "), { tableKey: `${s.id}#${bi}`, rowIndex: ri }));
      }
    });
  }
  for (const r of recall) addChunk("recall", r.sectionId, `${r.q} ${r.a || ""} ${r.exp || ""}`, { ref: r.id });
  for (const s of schemes) addChunk("scheme", s.sectionId, `${s.name} ${s.objective || ""} ${s.benefit || ""} ${s.facts.join(" ")}`, { ref: s.id });

  chunks.forEach((c) => (c.topicIds = topicsIn(c.text)));

  const articles: Article[] = file.articles.map((a) => buildArticle(a, (id) => sectionMap.get(id)?.title || "", cms));
  // imported & approved articles
  for (const imp of cms.imports) {
    if (imp.status !== "approved") continue;
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(imp.date) ? imp.date : null;
    const sents = sentences(imp.body);
    const text = `${imp.title}. ${imp.body}`;
    const priority = imp.priority;
    const isStatic = imp.category === "Important Days";
    articles.push({
      id: "imp-" + imp.id, title: imp.title, dateLabel: iso ? fmtDate(iso).replace(/ \d{4}$/, "") : "", iso, monthKey: iso ? iso.slice(0, 7) : "unknown",
      monthLabel: iso ? monthLabelOf(iso.slice(0, 7)) : "Undated", category: imp.category, summary: imp.body || imp.title, facts: sents, data: extractData(text), angle: [],
      extras: [], flagged: false, isStatic, status: "reported", priority, score: priority === "high" ? 6 : priority === "medium" ? 4 : 2, topicIds: imp.topics.slice(),
      refTags: [], cited: [], sectionId: "", alsoIn: [], origin: "import", sourceName: imp.source, sourceUrl: imp.url, addedAt: imp.addedAt,
    });
  }
  // topic ids per article (+ overrides)
  for (const a of articles) {
    const t = new Set([...topicsIn(`${a.title}. ${a.summary} ${a.extras.map((e) => e.q).join(" ")}`), ...a.topicIds]);
    const ov = cms.overrides[a.id];
    if (ov) {
      ov.addTopics?.forEach((x) => t.add(x)); ov.removeTopics?.forEach((x) => t.delete(x));
      if (ov.category) { a.category = ov.category; }
      if (ov.priority) a.priority = ov.priority;
    }
    a.topicIds = Array.from(t);
    if (a.origin !== "import" && !a.isStatic && a.topicIds.some((id) => defs.find((d) => d.id === id)?.hot)) a.score += 1;
    if (a.origin !== "import" && !ov?.priority) a.priority = a.score >= 5 ? "high" : a.score >= 3 ? "medium" : "low";
    addChunk("article", a.sectionId, `${a.title}. ${a.summary}`, { ref: a.id, topicIds: a.topicIds });
  }
  articles.sort((x, y) => (y.iso || y.monthKey + "-00").localeCompare(x.iso || x.monthKey + "-00") || y.score - x.score);
  const articleMap = new Map(articles.map((a) => [a.id, a]));
  const chunkMap = new Map(chunks.map((c) => [c.id, c]));

  // topics -------------------------------------------------------------------
  const curatedRel = new Map(defs.map((d) => [d.id, d.related || []]));
  const topics: Topic[] = defs.map((d) => ({
    ...d, articleIds: [], chunkIds: [], mentions: 0, related: [], hasPage: false, lastDate: null,
    scheme: undefined as Scheme | undefined,
  }));
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  for (const [sid, tid] of schemeTopic) topicMap.get(tid)!.scheme = schemeMap.get(sid);
  for (const [sid, tid] of Object.entries(SCHEME_TOPIC_IDS)) { const t = topicMap.get(tid); if (t && !t.scheme) t.scheme = schemeMap.get(sid); }
  for (const c of chunks) for (const id of c.topicIds) { const t = topicMap.get(id); if (t) { t.chunkIds.push(c.id); if (c.kind !== "article") t.mentions++; } }
  for (const a of articles) for (const id of a.topicIds) { const t = topicMap.get(id); if (t) { t.articleIds.push(a.id); if (a.iso && (!t.lastDate || a.iso > t.lastDate)) t.lastDate = a.iso; } }
  const pair = new Map<string, number>();
  for (const c of chunks) {
    const ids = c.topicIds;
    if (ids.length < 2 || ids.length > 6) continue;
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const k = ids[i] < ids[j] ? ids[i] + "|" + ids[j] : ids[j] + "|" + ids[i];
      pair.set(k, (pair.get(k) || 0) + 1);
    }
  }
  const rel = new Map<string, Map<string, number>>();
  const bump = (a: string, b: string, w: number) => { if (!rel.has(a)) rel.set(a, new Map()); rel.get(a)!.set(b, (rel.get(a)!.get(b) || 0) + w); };
  for (const [k, w] of pair) { const [a, b] = k.split("|"); bump(a, b, w); bump(b, a, w); }
  for (const t of topics) for (const r of curatedRel.get(t.id) || []) if (topicMap.has(r)) { bump(t.id, r, 40); bump(r, t.id, 40); }
  for (const t of topics) {
    t.related = Array.from(rel.get(t.id)?.entries() || []).filter(([id]) => id !== t.id && topicMap.has(id)).map(([id, weight]) => ({ id, weight })).sort((a, b) => b.weight - a.weight).slice(0, 10);
    t.hasPage = !!t.core || !!t.scheme || t.mentions + t.articleIds.length >= 4;
  }

  // linker (clickable keywords) ----------------------------------------------
  const pageTopics = topics.filter((t) => t.hasPage);
  const BLOCK = new Set(["MIS", "CDS", "DFS", "Repo", "WHO", "Strait", "Canal", "Gulf of", "Olympic", "Basel", "latitude", "Rabi", "Kharif", "PNB"]);
  const aliasList: { alias: string; id: string }[] = [];
  for (const t of pageTopics) {
    for (const a of t.aliases) if (!a.startsWith("re:") && a.length >= 3 && !BLOCK.has(a)) aliasList.push({ alias: a, id: t.id });
    if (t.id === "lic") aliasList.push({ alias: "LIC", id: "lic" });
  }
  aliasList.sort((x, y) => y.alias.length - x.alias.length);
  const seenAlias = new Set<string>();
  const uniq = aliasList.filter((x) => { const k = x.alias.toLowerCase(); if (seenAlias.has(k)) return false; seenAlias.add(k); return true; });
  const lookupMap = new Map(uniq.map((x) => [x.alias.toLowerCase(), x]));
  const linkRe = uniq.length ? new RegExp(`(?<![\\w-])(${uniq.map((x) => esc(x.alias)).join("|")})(?![\\w-])`, "gi") : null;

  // search docs ----------------------------------------------------------------
  const searchDocs: SearchDoc[] = [];
  const addDoc = (d: Omit<SearchDoc, "low" | "titleLow">) => searchDocs.push({ ...d, low: (d.title + " " + d.text).toLowerCase(), titleLow: d.title.toLowerCase() });
  for (const t of topics) if (t.hasPage) addDoc({ kind: "topic", id: t.id, title: t.name, text: `${t.aliases.join(" ")} ${(t.intro || []).join(" ")} ${t.type}`, ref: t.id });
  for (const a of articles) addDoc({ kind: "article", id: a.id, title: a.title, text: `${a.summary} ${a.facts.join(" ")} ${a.data.join(" ")} ${a.category} ${a.dateLabel}`, ref: a.id });
  for (const s of sections) addDoc({ kind: "section", id: s.id, title: s.title, text: `${s.group} ${s.overview}`, ref: s.id });
  for (const s of schemes) addDoc({ kind: "scheme", id: s.id, title: s.name, text: `${s.ministry || ""} ${s.objective || ""} ${s.benefit || ""} ${s.facts.join(" ")} ${s.period}`, ref: s.id, sectionId: s.sectionId });
  for (const r of recall) addDoc({ kind: "qa", id: r.id, title: r.q, text: `${r.a || ""} ${r.exp || ""} ${r.angle || ""}`, ref: r.id, sectionId: r.sectionId });
  for (const c of chunks) if (["kp", "num", "row", "bullet", "exam", "rapid"].includes(c.kind) && c.text.length > 8) {
    const s = sectionMap.get(c.sectionId);
    addDoc({ kind: "fact", id: c.id, title: c.text.length > 140 ? c.text.slice(0, 137) + "…" : c.text, text: c.text, ref: c.id, sectionId: c.sectionId, extra: s?.title });
  }

  const months = Array.from(new Set(articles.map((a) => a.monthKey).filter((m) => m !== "unknown"))).sort();
  const dates = Array.from(new Set(articles.map((a) => a.iso).filter(Boolean) as string[])).sort();
  const categories = Array.from(new Set(articles.map((a) => a.category))).sort((a, b) => (CATEGORY_BASE[b] ?? 0) - (CATEGORY_BASE[a] ?? 0));

  return {
    meta: file.meta, sections, sectionMap, articles, articleMap, recall, recallMap, schemes, schemeMap, topics, topicMap, chunks, chunkMap,
    months, dates, searchDocs, topicsIn, categories, version: ++versionCounter,
    linker: { re: linkRe, lookup: (s) => { const x = lookupMap.get(s.toLowerCase()); return x && (!isAcronym(x.alias) || x.alias === s) ? x.id : undefined; } },
  };
}

// ---------------- helpers used by pages -----------------------------------------
export function rankArticles(list: Article[], prefCats: string[] = []): Article[] {
  const w = (a: Article) => a.score * 10 + (prefCats.includes(a.category) ? 4 : 0) + (a.iso ? Number(a.iso.replace(/-/g, "")) / 1e9 : 0);
  return [...list].sort((x, y) => w(y) - w(x));
}
export function topicsOfArticle(m: Model, a: Article): Topic[] {
  return a.topicIds.map((id) => m.topicMap.get(id)).filter((t): t is Topic => !!t && t.hasPage);
}
export function search(m: Model, q: string, limitPer = 8) {
  const tokens = q.toLowerCase().split(/[^a-z0-9.\-₹%]+/).filter((t) => t.length > 0);
  const groups: Record<SearchDoc["kind"], { doc: SearchDoc; score: number }[]> = { topic: [], article: [], scheme: [], qa: [], fact: [], section: [] };
  if (!tokens.length) return { groups, total: 0, tokens };
  const full = q.toLowerCase().trim();
  let total = 0;
  for (const d of m.searchDocs) {
    if (!tokens.every((t) => d.low.includes(t))) continue;
    let s = 1;
    if (d.titleLow === full) s += 200;
    else if (d.titleLow.includes(full)) s += 60;
    for (const t of tokens) if (d.titleLow.includes(t)) s += 12;
    if (d.kind === "topic") {
      const tp = m.topicMap.get(d.id)!;
      if (tp.aliases.some((a) => a.toLowerCase() === full)) s += 300;
      s += 30 + Math.min(20, tp.mentions / 5);
    }
    if (d.kind === "article") s += 8;
    groups[d.kind].push({ doc: d, score: s }); total++;
  }
  for (const k of Object.keys(groups) as SearchDoc["kind"][]) { groups[k].sort((a, b) => b.score - a.score); groups[k] = groups[k].slice(0, k === "fact" ? limitPer * 2 : limitPer + (k === "topic" ? 4 : 0)); }
  return { groups, total, tokens };
}
export function suggestRelated(m: Model, q: string): string[] {
  const t = m.topicMap.get(m.topics.find((x) => x.aliases.some((a) => a.toLowerCase() === q.toLowerCase().trim()))?.id || "");
  return t ? t.related.slice(0, 6).map((r) => m.topicMap.get(r.id)!.name) : [];
}
export const MONTH_FULL_NAMES = MONTH_FULL;
