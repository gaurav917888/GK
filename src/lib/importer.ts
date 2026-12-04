import { CATEGORIES, CATEGORY_BASE } from "./curated";
import { extractData, type Model } from "./content";
import type { ImportRow } from "./storage";
import type { Priority } from "./types";

export function parseCSV(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cur = ""; let q = false;
  const t = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === "," || c === "\t") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cur); cur = ""; if (row.some((x) => x.trim())) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}
const FIELD: Record<string, string[]> = {
  title: ["title", "headline", "heading", "news", "topic"], date: ["date", "event date", "published", "dated", "day"],
  category: ["category", "type", "section", "tag"], body: ["body", "summary", "description", "content", "text", "details", "notes"],
  source: ["source", "publisher", "reference"], url: ["url", "link"],
};
export type RawRow = Record<string, string>;
export function rowsFromTable(rows: string[][]): RawRow[] {
  if (rows.length < 2) return [];
  const heads = rows[0].map((h) => h.trim().toLowerCase());
  const idx: Record<string, number> = {};
  for (const [k, names] of Object.entries(FIELD)) idx[k] = heads.findIndex((h) => names.includes(h));
  return rows.slice(1).map((r) => { const o: RawRow = {}; for (const k of Object.keys(FIELD)) o[k] = idx[k] >= 0 ? (r[idx[k]] || "").trim() : ""; return o; });
}
export function rowsFromJSON(j: unknown): RawRow[] {
  const arr = Array.isArray(j) ? j : j && typeof j === "object" && Array.isArray((j as any).articles) ? (j as any).articles : [];
  return arr.filter((x: unknown) => x && typeof x === "object").map((x: Record<string, unknown>) => {
    const lower: Record<string, string> = {}; for (const [k, v] of Object.entries(x)) lower[k.toLowerCase()] = Array.isArray(v) ? v.join(", ") : String(v ?? "");
    const o: RawRow = {};
    for (const [k, names] of Object.entries(FIELD)) o[k] = (names.map((n) => lower[n]).find((v) => v) || "").trim();
    return o;
  });
}
const MON: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
export function parseDate(s: string): string {
  const t = s.trim(); if (!t) return "";
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})$/); if (m && MON[m[2].toLowerCase()]) return `${m[3]}-${String(MON[m[2].toLowerCase()]).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = t.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/); if (m && MON[m[1].toLowerCase()]) return `${m[3]}-${String(MON[m[1].toLowerCase()]).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  return "";
}
const RULES: [RegExp, string][] = [
  [/\b(appointed|takes? charge|assumes? charge|new (?:CEO|chairman|governor|chief)|MD & CEO)\b/i, "Appointments"],
  [/\b(RBI|bank|banking|NPCI|UPI|loan|credit|insurance|IRDAI|SEBI|NABARD|repo|NBFC|fintech|CBDC)\b/i, "Banking & Finance"],
  [/\b(scheme|yojana|mission|Cabinet approves?|outlay|subsidy)\b/i, "Government Schemes"],
  [/\b(index|report|ranking|ranks?|survey|outlook)\b/i, "Reports & Rankings"],
  [/\b(GDP|inflation|budget|GST|tax|MSP|fiscal|trade deficit|exports?)\b/i, "Economy"],
  [/\b(award|prize|honou?r|Bharat Ratna|Padma|Nobel)\b/i, "Awards & Honours"],
  [/\b(MoU|agreement|summit|UN|IMF|World Bank|ADB|BRICS|G20|bilateral)\b/i, "International Affairs"],
  [/\b(Games|medal|cricket|tournament|championship|Olympic|FIFA)\b/i, "Sports"],
  [/\b(ISRO|satellite|AI\b|missile|defence|DRDO|space|launch)\b/i, "Science & Technology"],
  [/\b(Day\b|Diwas)/, "Important Days"],
];
export function suggestCategory(given: string, text: string): string {
  const g = CATEGORIES.find((c) => c.toLowerCase() === given.toLowerCase()); if (g) return g;
  for (const [re, c] of RULES) if (re.test(text)) return c;
  return "Other Developments";
}
const toks = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2));
export function findDuplicate(m: Model, title: string, date: string, others: ImportRow[]): string {
  const t = toks(title); if (!t.size) return "";
  const cands: { id: string; title: string; date: string | null }[] = [...m.articles.map((a) => ({ id: a.id, title: a.title, date: a.iso })), ...others.map((o) => ({ id: "imp-" + o.id, title: o.title, date: o.date }))];
  for (const c of cands) {
    const u = toks(c.title); let inter = 0; t.forEach((w) => u.has(w) && inter++);
    const j = inter / (t.size + u.size - inter);
    if (j >= 0.6 || (j >= 0.45 && date && c.date === date)) return c.id;
  }
  return "";
}
export function analyse(m: Model, raw: RawRow[], batch: string, existing: ImportRow[]): { rows: ImportRow[]; skipped: number } {
  const out: ImportRow[] = []; let skipped = 0;
  raw.forEach((r, i) => {
    const title = r.title.slice(0, 300);
    if (!title) { skipped++; return; }
    const date = parseDate(r.date);
    const text = `${title}. ${r.body}`;
    const category = suggestCategory(r.category, text);
    const fig = extractData(text).length > 0;
    const score = (CATEGORY_BASE[category] ?? 1) + (fig ? 1 : 0);
    const priority: Priority = score >= 5 ? "high" : score >= 3 ? "medium" : "low";
    const topics = m.topicsIn(text).filter((id) => m.topicMap.get(id)?.hasPage);
    const id = `${Date.now().toString(36)}${i}${Math.random().toString(36).slice(2, 5)}`;
    const dupOf = findDuplicate(m, title, date, [...existing, ...out]);
    out.push({ id, title, date, category, body: r.body.slice(0, 6000), source: r.source, url: r.url, priority, topics, status: "pending", dupOf, addedAt: Date.now(), batch });
  });
  return { rows: out, skipped };
}
export const TEMPLATE_CSV = `title,date,category,summary,source,url\n"RBI announces sample policy change","2026-11-05","Banking & Finance","One or two factual sentences. Keep figures, dates and names exactly as published.","PIB","https://example.org/release"\n`;
