import { useSyncExternalStore } from "react";

/** Versioned, namespaced localStorage keys. Only app preferences and learner data live here -
 *  the original dataset is bundled in src/data/content.json and is never written to. */
export const NS = "ga.v1.";
const listeners = new Map<string, Set<() => void>>();
const cache = new Map<string, unknown>();

function safeGet(key: string): string | null {
  try { return localStorage.getItem(NS + key); } catch { return null; }
}
function safeSet(key: string, value: string): boolean {
  try { localStorage.setItem(NS + key, value); return true; } catch { return false; }
}

export interface Persisted<T> {
  key: string;
  get(): T;
  set(v: T | ((p: T) => T)): void;
  reset(): void;
  subscribe(cb: () => void): () => void;
}

export function persisted<T>(key: string, fallback: T, validate: (raw: unknown) => T): Persisted<T> {
  function read(): T {
    if (cache.has(key)) return cache.get(key) as T;
    let v: T = fallback;
    const s = safeGet(key);
    if (s) {
      try { v = validate(JSON.parse(s)); } catch { v = fallback; }
    }
    cache.set(key, v);
    return v;
  }
  const api: Persisted<T> = {
    key,
    get: read,
    set(next) {
      const cur = read();
      const v = typeof next === "function" ? (next as (p: T) => T)(cur) : next;
      cache.set(key, v);
      safeSet(key, JSON.stringify(v));
      listeners.get(key)?.forEach((f) => f());
    },
    reset() {
      cache.set(key, fallback);
      try { localStorage.removeItem(NS + key); } catch { /* ignore */ }
      listeners.get(key)?.forEach((f) => f());
    },
    subscribe(cb) {
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key)!.add(cb);
      return () => listeners.get(key)!.delete(cb);
    },
  };
  return api;
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (!e.key || !e.key.startsWith(NS)) return;
    const k = e.key.slice(NS.length);
    cache.delete(k);
    listeners.get(k)?.forEach((f) => f());
  });
}

export function usePersisted<T>(p: Persisted<T>): [T, Persisted<T>["set"]] {
  const v = useSyncExternalStore(p.subscribe, p.get, p.get);
  return [v, p.set];
}

// ---- validators -----------------------------------------------------------
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const oneOf = <T extends string>(v: unknown, opts: readonly T[], d: T): T => (opts.includes(v as T) ? (v as T) : d);
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const strArr = (v: unknown, max = 200): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max) : []);
function rec<T>(v: unknown, f: (x: unknown) => T | null, max = 5000): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObj(v)) return out;
  let n = 0;
  for (const [k, x] of Object.entries(v)) {
    if (n++ >= max) break;
    const r = f(x);
    if (r !== null) out[k] = r;
  }
  return out;
}

export interface Settings {
  viewMode: "normal" | "reading";
  theme: "light" | "dark" | "system";
  fontSize: number; // px, 14-22
  readingWidth: "narrow" | "medium" | "wide";
  readingBg: "auto" | "light" | "dark";
  density: "comfortable" | "compact";
  categories: string[];
  animations: "on" | "reduced" | "system";
  sidebarCollapsed: boolean;
}
export const DEFAULT_SETTINGS: Settings = {
  viewMode: "normal", theme: "system", fontSize: 16, readingWidth: "medium", readingBg: "auto",
  density: "comfortable", categories: [], animations: "system", sidebarCollapsed: false,
};
export const settingsStore = persisted<Settings>("settings", DEFAULT_SETTINGS, (r) => {
  const o = isObj(r) ? r : {};
  return {
    viewMode: oneOf(o.viewMode, ["normal", "reading"], "normal"),
    theme: oneOf(o.theme, ["light", "dark", "system"], "system"),
    fontSize: num(o.fontSize, 14, 22, 16),
    readingWidth: oneOf(o.readingWidth, ["narrow", "medium", "wide"], "medium"),
    readingBg: oneOf(o.readingBg, ["auto", "light", "dark"], "auto"),
    density: oneOf(o.density, ["comfortable", "compact"], "comfortable"),
    categories: strArr(o.categories, 20),
    animations: oneOf(o.animations, ["on", "reduced", "system"], "system"),
    sidebarCollapsed: o.sidebarCollapsed === true,
  };
});

export interface Bookmark { at: number; collections: string[] }
export const bookmarksStore = persisted<Record<string, Bookmark>>("bookmarks", {}, (r) =>
  rec(r, (x) => (isObj(x) && typeof x.at === "number" ? { at: x.at, collections: strArr(x.collections, 20) } : null)));
export const readStore = persisted<Record<string, number>>("read", {}, (r) => rec(r, (x) => (typeof x === "number" ? x : null), 20000));
export interface Note { text: string; at: number }
export const notesStore = persisted<Record<string, Note>>("notes", {}, (r) =>
  rec(r, (x) => (isObj(x) && typeof x.text === "string" ? { text: x.text.slice(0, 5000), at: num(x.at, 0, 9e15, Date.now()) } : null)));
export interface Revision { count: number; last: number }
export const revisionStore = persisted<Record<string, Revision>>("revision", {}, (r) =>
  rec(r, (x) => (isObj(x) && typeof x.last === "number" ? { count: num(x.count, 0, 9999, 1), last: x.last } : null)));
export const collectionsStore = persisted<string[]>("collections", [], (r) => strArr(r, 30));
export const progressStore = persisted<Record<string, number>>("progress", {}, (r) => rec(r, (x) => (typeof x === "number" ? Math.min(1, Math.max(0, x)) : null), 5000));
export const recentStore = persisted<string[]>("recent", [], (r) => strArr(r, 40));
export const sidebarSeenStore = persisted<boolean>("welcome", false, (r) => r === true);
export const topicRequestsStore = persisted<{ term: string; at: number }[]>("topicRequests", [], (r) =>
  Array.isArray(r) ? r.filter((x) => isObj(x) && typeof x.term === "string").map((x) => ({ term: String((x as any).term).slice(0, 80), at: num((x as any).at, 0, 9e15, Date.now()) })).slice(0, 100) : []);

// ---- content-manager overlay (never touches the original dataset) ----------
export interface ImportRow {
  id: string;
  title: string;
  date: string; // ISO yyyy-mm-dd or ""
  category: string;
  body: string;
  source: string;
  url: string;
  priority: "high" | "medium" | "low";
  topics: string[]; // approved topic links (ids)
  status: "pending" | "approved" | "rejected";
  dupOf: string; // existing article id if flagged duplicate
  addedAt: number;
  batch: string;
}
export interface Cms {
  imports: ImportRow[];
  overrides: Record<string, { category?: string; priority?: Priority; addTopics?: string[]; removeTopics?: string[] }>;
}
type Priority = "high" | "medium" | "low";
export const cmsStore = persisted<Cms>("cms", { imports: [], overrides: {} }, (r) => {
  const o = isObj(r) ? r : {};
  const imports = Array.isArray(o.imports)
    ? o.imports.filter((x): x is Record<string, unknown> => isObj(x) && typeof x.id === "string" && typeof x.title === "string").slice(0, 3000).map((x) => ({
        id: String(x.id), title: String(x.title).slice(0, 300), date: typeof x.date === "string" ? x.date : "",
        category: typeof x.category === "string" ? x.category : "Other Developments", body: typeof x.body === "string" ? x.body.slice(0, 6000) : "",
        source: typeof x.source === "string" ? x.source.slice(0, 300) : "", url: typeof x.url === "string" ? x.url.slice(0, 500) : "",
        priority: oneOf(x.priority, ["high", "medium", "low"], "medium"), topics: strArr(x.topics, 30),
        status: oneOf(x.status, ["pending", "approved", "rejected"], "pending"), dupOf: typeof x.dupOf === "string" ? x.dupOf : "",
        addedAt: num(x.addedAt, 0, 9e15, Date.now()), batch: typeof x.batch === "string" ? x.batch : "",
      }))
    : [];
  const overrides = rec(o.overrides, (x) => {
    if (!isObj(x)) return null;
    return {
      category: typeof x.category === "string" ? x.category : undefined,
      priority: x.priority === undefined ? undefined : oneOf(x.priority, ["high", "medium", "low"], "medium"),
      addTopics: strArr(x.addTopics, 30), removeTopics: strArr(x.removeTopics, 30),
    };
  });
  return { imports, overrides };
});

export const ALL_STORES = {
  settings: settingsStore, bookmarks: bookmarksStore, read: readStore, notes: notesStore, revision: revisionStore,
  collections: collectionsStore, progress: progressStore, recent: recentStore, topicRequests: topicRequestsStore, cms: cmsStore,
} as const;

export function exportUserData() {
  const data: Record<string, unknown> = {};
  for (const [k, s] of Object.entries(ALL_STORES)) data[k] = (s as Persisted<unknown>).get();
  return { app: "ga-banking-mains", schema: 1, exportedAt: new Date().toISOString(), note: "User data only. The original content dataset is not included.", data };
}
export function importUserData(json: unknown, mode: "merge" | "replace" = "merge"): { ok: boolean; message: string } {
  if (!isObj(json) || json.app !== "ga-banking-mains" || !isObj(json.data)) return { ok: false, message: "Not a valid backup file for this app." };
  const d = json.data as Record<string, unknown>;
  const applied: string[] = [];
  for (const [k, s] of Object.entries(ALL_STORES)) {
    if (!(k in d)) continue;
    const store = s as Persisted<any>;
    try {
      // values are re-validated by each store's validator the next time they are read
      const incoming = d[k];
      if (mode === "replace" || k === "settings") {
        safeSet(k, JSON.stringify(incoming)); cache.delete(k);
      } else if (Array.isArray(incoming)) {
        const cur = store.get();
        const merged = Array.isArray(cur) ? Array.from(new Set([...(cur as unknown[]), ...incoming].map((x) => JSON.stringify(x)))).map((x) => JSON.parse(x)) : incoming;
        safeSet(k, JSON.stringify(merged)); cache.delete(k);
      } else if (isObj(incoming)) {
        if (k === "cms") {
          const cur = store.get() as Cms; const inc = incoming as unknown as Cms;
          const ids = new Set(cur.imports.map((i) => i.id));
          const next = { imports: [...cur.imports, ...(Array.isArray(inc.imports) ? inc.imports.filter((i) => !ids.has(i.id)) : [])], overrides: { ...(inc.overrides || {}), ...cur.overrides } };
          safeSet(k, JSON.stringify(next)); cache.delete(k);
        } else {
          safeSet(k, JSON.stringify({ ...incoming, ...store.get() })); cache.delete(k);
        }
      }
      listeners.get(k)?.forEach((f) => f());
      applied.push(k);
    } catch { /* skip bad part */ }
  }
  // re-read through validators
  for (const k of applied) { cache.delete(k); listeners.get(k)?.forEach((f) => f()); }
  return { ok: applied.length > 0, message: applied.length ? `Restored: ${applied.join(", ")}.` : "The file contained no recognised data." };
}
export function clearUserData() {
  for (const s of Object.values(ALL_STORES)) (s as Persisted<unknown>).reset();
}
