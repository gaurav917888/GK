import { bookmarksStore, notesStore, progressStore, readStore, recentStore, revisionStore, usePersisted, type Revision } from "./storage";

export const INTERVAL_DAYS = [1, 3, 7, 14, 30];
const DAY = 86400000;

export function nextDueAt(r: Revision | undefined, firstSeen?: number): number | null {
  if (r) return r.last + INTERVAL_DAYS[Math.min(r.count - 1, INTERVAL_DAYS.length - 1)] * DAY;
  if (firstSeen) return firstSeen + INTERVAL_DAYS[0] * DAY;
  return null;
}
export function relTime(ts: number): string {
  const d = Math.round((Date.now() - ts) / DAY);
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  return `${d} days ago`;
}
export function dueLabel(due: number): string {
  const d = Math.ceil((due - Date.now()) / DAY);
  if (d <= 0) return "due now";
  return d === 1 ? "due tomorrow" : `due in ${d} days`;
}

export function useLearner() {
  const [bookmarks, setBookmarks] = usePersisted(bookmarksStore);
  const [read, setRead] = usePersisted(readStore);
  const [notes, setNotes] = usePersisted(notesStore);
  const [revision, setRevision] = usePersisted(revisionStore);
  const [progress, setProgress] = usePersisted(progressStore);
  const [recent, setRecent] = usePersisted(recentStore);
  return {
    bookmarks, read, notes, revision, progress, recent,
    isBookmarked: (id: string) => id in bookmarks,
    toggleBookmark: (id: string) => setBookmarks((b) => { const n = { ...b }; if (id in n) delete n[id]; else n[id] = { at: Date.now(), collections: [] }; return n; }),
    setCollections: (id: string, collections: string[]) => setBookmarks((b) => ({ ...b, [id]: { at: b[id]?.at ?? Date.now(), collections } })),
    isRead: (id: string) => id in read,
    toggleRead: (id: string) => setRead((r) => { const n = { ...r }; if (id in n) delete n[id]; else n[id] = Date.now(); return n; }),
    markRead: (id: string) => setRead((r) => (id in r ? r : { ...r, [id]: Date.now() })),
    setNote: (id: string, text: string) => setNotes((n) => { const x = { ...n }; if (text.trim()) x[id] = { text, at: Date.now() }; else delete x[id]; return x; }),
    markRevised: (id: string) => setRevision((r) => ({ ...r, [id]: { count: (r[id]?.count ?? 0) + 1, last: Date.now() } })),
    resetRevision: (id: string) => setRevision((r) => { const n = { ...r }; delete n[id]; return n; }),
    setProgress: (id: string, v: number) => setProgress((p) => ({ ...p, [id]: v })),
    pushRecent: (id: string) => setRecent((r) => [id, ...r.filter((x) => x !== id)].slice(0, 30)),
  };
}
