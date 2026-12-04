import { useMemo, useState, type ReactNode } from "react";
import { A, BookmarkButton, PriorityBadge, ReadToggle, StatusBadge, Tag, Linked } from "./ui";
import type { Article, Priority } from "../lib/types";
import { fmtDate, monthLabelOf, topicsOfArticle } from "../lib/content";
import { useModel } from "../lib/useModel";
import { useLearner } from "../lib/learner";
import { CATEGORIES } from "../lib/curated";
import Icon from "./Icon";

export function ArticleCard({ a, summary = true, actions = true, topics = true }: { a: Article; summary?: boolean; actions?: boolean; topics?: boolean }) {
  const m = useModel();
  const L = useLearner();
  const read = L.isRead(`a:${a.id}`);
  const tps = topics ? topicsOfArticle(m, a).slice(0, 4) : [];
  return (
    <article className={`card keep-border pad relative anim-in border-l-[5px] ${a.priority === "high" ? "!border-l-hi" : a.priority === "medium" ? "!border-l-mid" : "!border-l-line-strong"} ${read ? "opacity-[0.86]" : ""}`}>
      <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        <PriorityBadge p={a.priority} />
        <span className="text-xs font-medium text-muted">{a.category}</span>
        <span className="num text-xs text-faint">{a.iso ? fmtDate(a.iso) : a.dateLabel || a.monthLabel}</span>
        {a.status === "recheck" && <StatusBadge s="recheck" />}
        {a.origin === "import" && <Tag tone="accent">Imported</Tag>}{a.origin === "pib" && <Tag tone="accent">PIB</Tag>}
        {read && <span className="inline-flex items-center gap-1 text-xs text-ok"><Icon name="check" size={12} />Read</span>}
      </div>
      <h3 className="font-serif text-[1.1rem] font-bold leading-snug"><A to={`/article/${a.id}`} className="hover:text-accent hover:underline">{a.title}</A></h3>
      {summary && <p className="mt-1 line-clamp-3 text-[0.875rem] leading-relaxed text-muted"><Linked text={a.summary} /></p>}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {tps.map((t) => <A key={t.id} to={`/topic/${t.id}`} className="chip min-h-6 text-[0.6875rem] text-accent hover:border-accent">{t.name.replace(/\s*\(.*\)/, "")}</A>)}
        </div>
        {actions && <div className="flex items-center gap-1.5 no-print"><BookmarkButton id={`a:${a.id}`} /><ReadToggle id={`a:${a.id}`} /></div>}
      </div>
    </article>
  );
}

export interface Filters { month: string; category: string; priority: "" | Priority; status: "" | "unread" | "read"; q: string }
export const EMPTY_FILTERS: Filters = { month: "", category: "", priority: "", status: "", q: "" };

export function applyFilters(list: Article[], f: Filters, isRead: (id: string) => boolean): Article[] {
  const q = f.q.trim().toLowerCase();
  return list.filter((a) =>
    (!f.month || a.monthKey === f.month) && (!f.category || a.category === f.category) &&
    (!f.priority || a.priority === f.priority) &&
    (!f.status || (f.status === "read") === isRead(`a:${a.id}`)) &&
    (!q || (a.title + " " + a.summary).toLowerCase().includes(q)));
}
function Sel({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-0.5 text-[0.6875rem] font-semibold uppercase tracking-wide text-muted">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="min-h-9 rounded-md border border-line-strong bg-surface px-2 text-[0.8125rem] font-normal normal-case tracking-normal text-ink">{children}</select>
    </label>
  );
}
export function FilterBar({ f, set, hide = [] }: { f: Filters; set: (f: Filters) => void; hide?: (keyof Filters)[] }) {
  const m = useModel();
  const active = Object.entries(f).some(([k, v]) => v && !hide.includes(k as keyof Filters));
  return (
    <div className="mb-4 rounded-lg border border-line bg-surface p-3 no-print">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <label className="col-span-2 flex flex-col gap-0.5 text-[0.6875rem] font-semibold uppercase tracking-wide text-muted lg:col-span-2">Keyword
          <span className="relative"><Icon name="search" size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
            <input value={f.q} onChange={(e) => set({ ...f, q: e.target.value })} placeholder="Filter by keyword" className="min-h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-2 text-[0.8125rem] font-normal normal-case tracking-normal text-ink" /></span>
        </label>
        {!hide.includes("month") && <Sel label="Month" value={f.month} onChange={(v) => set({ ...f, month: v })}><option value="">All months</option>{m.months.map((x) => <option key={x} value={x}>{monthLabelOf(x)}</option>)}</Sel>}
        {!hide.includes("category") && <Sel label="Category" value={f.category} onChange={(v) => set({ ...f, category: v })}><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Sel>}
        {!hide.includes("priority") && <Sel label="Priority" value={f.priority} onChange={(v) => set({ ...f, priority: v as Filters["priority"] })}><option value="">Any priority</option><option value="high">High — Must Study</option><option value="medium">Medium — Important</option><option value="low">Low — Additional</option></Sel>}
        {!hide.includes("status") && <Sel label="Status" value={f.status} onChange={(v) => set({ ...f, status: v as Filters["status"] })}><option value="">Read & unread</option><option value="unread">Unread</option><option value="read">Read</option></Sel>}
      </div>
      {active && <button className="mt-2 text-xs text-accent underline" onClick={() => set({ ...EMPTY_FILTERS, month: hide.includes("month") ? f.month : "" })}>Clear filters</button>}
    </div>
  );
}
export function useFilters(initial: Partial<Filters> = {}) {
  const [f, set] = useState<Filters>({ ...EMPTY_FILTERS, ...initial });
  return [f, set] as const;
}
export function ArticleList({ items, empty, limit = 40 }: { items: Article[]; empty?: ReactNode; limit?: number }) {
  const [n, setN] = useState(limit);
  const shown = useMemo(() => items.slice(0, n), [items, n]);
  if (!items.length) return <>{empty ?? <p className="py-6 text-center text-sm text-muted">Nothing matches these filters.</p>}</>;
  return (
    <div className="space-y-2.5">
      {shown.map((a) => <ArticleCard key={a.id} a={a} />)}
      {items.length > n && <button className="btn w-full" onClick={() => setN(n + limit)}>Show more ({items.length - n} left)</button>}
    </div>
  );
}
