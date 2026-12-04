import type { Model } from "./content";
import { nextDueAt } from "./learner";
import type { Bookmark, Revision } from "./storage";

export interface ItemInfo { id: string; kind: "article" | "topic" | "section" | "qa" | "scheme"; title: string; to: string; sub?: string }
export function describeItem(m: Model, id: string): ItemInfo | null {
  const [p, ...rest] = id.split(":");
  const key = rest.join(":");
  if (p === "a") { const a = m.articleMap.get(key); return a ? { id, kind: "article", title: a.title, to: `/article/${a.id}`, sub: a.category } : null; }
  if (p === "t") { const t = m.topicMap.get(key); return t ? { id, kind: "topic", title: t.name, to: `/topic/${t.id}`, sub: t.type } : null; }
  if (p === "s") { const s = m.sectionMap.get(key); return s ? { id, kind: "section", title: s.title, to: `/section/${s.id}`, sub: s.group } : null; }
  if (p === "f") { const r = m.recallMap.get(key); return r ? { id, kind: "qa", title: r.q, to: `/section/${r.sectionId}`, sub: r.a } : null; }
  if (p === "c") { const t = m.topics.find((x) => x.scheme?.id === key); return t ? { id, kind: "scheme", title: t.name, to: `/topic/${t.id}`, sub: "Scheme" } : null; }
  return null;
}
export function dueItems(m: Model, read: Record<string, number>, bookmarks: Record<string, Bookmark>, revision: Record<string, Revision>) {
  const ids = new Set([...Object.keys(read), ...Object.keys(bookmarks), ...Object.keys(revision)]);
  const now = Date.now();
  const out: { info: ItemInfo; due: number; revised: number }[] = [];
  for (const id of ids) {
    const info = describeItem(m, id);
    if (!info) continue;
    const due = nextDueAt(revision[id], read[id] || bookmarks[id]?.at);
    if (due !== null && due <= now) out.push({ info, due, revised: revision[id]?.count ?? 0 });
  }
  return out.sort((a, b) => a.due - b.due);
}
export function findTable(m: Model, sectionPrefix: string, captionIncludes: string) {
  for (const s of m.sections) if (s.id.startsWith(sectionPrefix)) for (const t of s.tables) if (t.caption.toLowerCase().includes(captionIncludes.toLowerCase())) return { t, s };
  return null;
}
