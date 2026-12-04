import { useEffect, useMemo, useRef, useState, type ReactNode, type MouseEvent } from "react";
import Icon, { type IconName } from "./Icon";
import { navigate } from "../lib/router";
import { useModel } from "../lib/useModel";
import type { Priority, RawTable, Verification } from "../lib/types";
import { useLearner, dueLabel, nextDueAt, relTime } from "../lib/learner";
import { settingsStore, usePersisted } from "../lib/storage";

export function A({ to, children, className, title, onClick }: { to: string; children: ReactNode; className?: string; title?: string; onClick?: () => void }) {
  const href = "#" + to;
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.();
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
    e.preventDefault();
    navigate(to);
  };
  return <a href={href} onClick={go} className={className} title={title}>{children}</a>;
}

export function useMedia(q: string): boolean {
  const [m, setM] = useState(() => (typeof window !== "undefined" ? window.matchMedia(q).matches : false));
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setM(mq.matches);
    f(); mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, [q]);
  return m;
}

// ---------- badges ----------
const PRI: Record<Priority, { label: string; short: string; cls: string; dot: string }> = {
  high: { label: "High Priority — Must Study", short: "High", cls: "bg-hi-soft text-hi border-hi/30", dot: "bg-hi" },
  medium: { label: "Medium Priority — Important", short: "Medium", cls: "bg-mid-soft text-mid border-mid/30", dot: "bg-mid" },
  low: { label: "Low Priority — Additional Reading", short: "Low", cls: "bg-lo-soft text-lo border-lo/30", dot: "bg-lo" },
};
export function PriorityBadge({ p, long }: { p: Priority; long?: boolean }) {
  const x = PRI[p];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[0.6875rem] font-semibold leading-none ${x.cls}`} title={PRI[p].label}>
      <span className={`h-1.5 w-1.5 rounded-full ${x.dot}`} aria-hidden="true" />
      {long ? x.label : `${x.short} priority`}
    </span>
  );
}
export function StatusBadge({ s }: { s: Verification }) {
  const map = {
    confirmed: ["Confirmed in notes", "bg-ok-soft text-ok border-ok/30", "shield"],
    reported: ["Reported in notes", "bg-lo-soft text-lo border-lo/30", "info"],
    recheck: ["Recheck before use", "bg-warn-soft text-warn border-warn/40", "alert"],
  } as const;
  const [label, cls, icon] = map[s];
  return <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[0.6875rem] font-medium leading-none ${cls}`}><Icon name={icon as IconName} size={11} />{label}</span>;
}
export function Tag({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "accent" }) {
  return <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[0.6875rem] leading-none ${tone === "accent" ? "border-accent/30 bg-accent-soft text-accent" : "border-line-strong text-muted"}`}>{children}</span>;
}

// ---------- layout bits ----------
export function SectionHead({ title, kicker, action, id, sub }: { title: ReactNode; kicker?: string; action?: ReactNode; id?: string; sub?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2" id={id}>
      <div>
        {kicker && <div className="kicker mb-0.5">{kicker}</div>}
        <h2 className="border-l-[5px] border-hl pl-2.5 text-[1.2rem] font-extrabold leading-snug">{title}</h2>
        {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
export function PageHeader({ title, kicker, children, sub }: { title: ReactNode; kicker?: string; children?: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-5">
      {kicker && <div className="kicker mb-1">{kicker}</div>}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-[1.75rem] font-extrabold leading-tight sm:text-[2.1rem]"><span className="title-mark">{title}</span></h1>
        {children}
      </div>
      {sub && <p className="mt-1.5 max-w-3xl text-[0.9375rem] text-muted">{sub}</p>}
    </header>
  );
}
export function Empty({ title, children, icon = "info" }: { title: string; children?: ReactNode; icon?: IconName }) {
  return (
    <div className="muted-card flex flex-col items-center gap-1 px-4 py-8 text-center">
      <Icon name={icon} size={22} className="text-faint" />
      <p className="font-medium">{title}</p>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}
export function Notice({ tone = "info", children, title }: { tone?: "info" | "warn" | "ok"; children: ReactNode; title?: string }) {
  const c = tone === "warn" ? "border-warn/40 bg-warn-soft text-ink" : tone === "ok" ? "border-ok/30 bg-ok-soft text-ink" : "border-line bg-surface-2 text-ink";
  return (
    <div className={`flex gap-2.5 rounded-md border px-3 py-2.5 text-[0.8125rem] leading-relaxed ${c}`} role="note">
      <Icon name={tone === "warn" ? "alert" : tone === "ok" ? "shield" : "info"} size={16} className={`mt-0.5 shrink-0 ${tone === "warn" ? "text-warn" : tone === "ok" ? "text-ok" : "text-muted"}`} />
      <div>{title && <strong className="mr-1 font-semibold">{title}</strong>}{children}</div>
    </div>
  );
}
export function Segmented<T extends string>({ value, onChange, options, label, size = "md" }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; title?: string }[]; label: string; size?: "sm" | "md" }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex overflow-hidden rounded-md border border-line-strong bg-surface">
      {options.map((o, i) => (
        <button key={o.value} role="radio" aria-checked={value === o.value} title={o.title} onClick={() => onChange(o.value)}
          className={`${size === "sm" ? "min-h-8 px-2.5 text-xs" : "min-h-9 px-3 text-[0.8125rem]"} font-medium transition-colors ${i > 0 ? "border-l border-line-strong" : ""} ${value === o.value ? "bg-accent text-accent-ink" : "text-ink hover:bg-surface-2"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { id: T; label: string; count?: number }[] }) {
  return (
    <div role="tablist" className="no-scrollbar -mx-1 mb-4 flex gap-1 overflow-x-auto border-b border-line px-1">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={`relative shrink-0 whitespace-nowrap px-3 pb-2.5 pt-2 text-[0.8125rem] font-medium ${value === t.id ? "text-accent" : "text-muted hover:text-ink"}`}>
          {t.label}{t.count !== undefined && <span className="num ml-1.5 text-[0.6875rem] text-faint">{t.count}</span>}
          {value === t.id && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-accent" />}
        </button>
      ))}
    </div>
  );
}
export function Disclosure({ title, children, defaultOpen = false, meta }: { title: ReactNode; children: ReactNode; defaultOpen?: boolean; meta?: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="card keep-border overflow-hidden">
      <button className="flex min-h-11 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="text-[0.9rem] font-medium">{title}</span>
        <span className="flex items-center gap-2 text-faint">{meta}<Icon name={open ? "chevronUp" : "chevronDown"} size={16} /></span>
      </button>
      {open && <div className="border-t border-line px-3.5 py-3">{children}</div>}
    </div>
  );
}

// ---------- tables ----------
export function DataTable({ headers, rows, caption, source, stackBelow = 640, highlight, linkCell }: { headers: string[]; rows: string[][]; caption?: ReactNode; source?: ReactNode; stackBelow?: number; highlight?: (row: string[]) => boolean; linkCell?: (txt: string) => ReactNode }) {
  const narrow = useMedia(`(max-width: ${stackBelow}px)`);
  const cols = Math.max(headers.length, ...rows.map((r) => r.length));
  const cell = (t: string) => (linkCell ? linkCell(t) : t);
  const heads = headers.map((h, i) => h || (i === 0 ? "Item" : ""));
  return (
    <figure className="my-0">
      {caption && <figcaption className="mb-1.5 text-[0.8125rem] font-semibold text-ink">{caption}</figcaption>}
      {narrow && cols >= 3 ? (
        <ul className="space-y-2">
          {rows.map((r, i) => (
            <li key={i} className={`rounded-md border border-line bg-surface px-3 py-2 text-[0.8125rem] ${highlight?.(r) ? "border-accent/50 bg-accent-soft" : ""}`}>
              <div className="font-semibold">{cell(r[0])}</div>
              <dl className="mt-1 space-y-0.5">
                {r.slice(1).map((c, j) => (
                  <div key={j} className="grid grid-cols-[6.5rem_1fr] gap-2">
                    <dt className="text-[0.6875rem] font-semibold uppercase tracking-wide text-muted">{heads[j + 1]}</dt>
                    <dd>{cell(c)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      ) : (
        <div className="table-wrap scroll-thin" tabIndex={0} role="region" aria-label={typeof caption === "string" ? caption : "Data table"}>
          <table className="ga-table">
            <thead><tr>{heads.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i} className={highlight?.(r) ? "bg-accent-soft" : ""}>{Array.from({ length: cols }, (_, j) => <td key={j}>{cell(r[j] ?? "")}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
      {source && <div className="mt-1 text-[0.6875rem] text-faint">{source}</div>}
    </figure>
  );
}
export function RawTableView({ t, sectionTitle }: { t: RawTable; sectionTitle?: string }) {
  return (
    <div>
      {t.bullets && t.bullets.length > 0 && <ul className="mb-2 list-disc space-y-0.5 pl-5 text-[0.875rem]">{t.bullets.map((b, i) => <li key={i}><Linked text={b} /></li>)}</ul>}
      <DataTable headers={t.headers} rows={t.rows} caption={t.caption || undefined} linkCell={(x) => <Linked text={x} />} source={sectionTitle ? `Source: ${sectionTitle}${t.sourceNote ? " — " + t.sourceNote : ""}` : t.sourceNote} />
      {t.notes.length > 0 && <ul className="mt-1.5 space-y-0.5 text-[0.8125rem] text-muted">{t.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
    </div>
  );
}

// ---------- linked text ----------
const HL_RE = /(?:Rs\.?|USD|₹)\s?[\d,]+(?:\.\d+)?(?:\s?(?:lakh crore|crore|lakh|million|billion))?|\d+(?:\.\d+)?\s?%|\b\d{1,2}(?:st|nd|rd|th)?\s(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s\d{4})?\b|\b\d{1,3}(?:st|nd|rd|th)\b|\b\d[\d,]*(?:\.\d+)?\s(?:crore|lakh|million|billion|MW|MWh|GW|medals|banks|countries|households|bp)\b/gi;
/** Marker-highlights figures, amounts, percentages and dates inside running text. */
export function highlight(text: string, key = 0): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const x of text.matchAll(new RegExp(HL_RE.source, "gi"))) {
    if (x.index! > last) out.push(text.slice(last, x.index));
    out.push(<b key={`${key}-${x.index}`} className="hl num">{x[0]}</b>);
    last = x.index! + x[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
export function Linked({ text, exclude, className }: { text: string; exclude?: string; className?: string }) {
  const m = useModel();
  const parts = useMemo(() => {
    if (!m.linker.re || !text) return highlight(text || "");
    const re = new RegExp(m.linker.re.source, "gi");
    const out: ReactNode[] = [];
    const seen = new Set<string>();
    let last = 0;
    for (const x of text.matchAll(re)) {
      const id = m.linker.lookup(x[0]);
      if (!id || id === exclude || seen.has(id)) continue;
      seen.add(id);
      if (x.index! > last) out.push(...highlight(text.slice(last, x.index), last));
      out.push(<A key={x.index} to={`/topic/${id}`} className="topic-link" title={`Open topic: ${m.topicMap.get(id)?.name}`}>{x[0]}</A>);
      last = x.index! + x[0].length;
    }
    if (last < text.length) out.push(...highlight(text.slice(last), last));
    return out;
  }, [m, text, exclude]);
  return <span className={className}>{parts}</span>;
}

// ---------- learner tools ----------
export function BookmarkButton({ id, label = true, size = "sm" }: { id: string; label?: boolean; size?: "sm" | "md" }) {
  const L = useLearner();
  const on = L.isBookmarked(id);
  return (
    <button className={`btn ${size === "sm" ? "btn-sm" : ""} ${on ? "border-accent text-accent" : ""}`} aria-pressed={on} onClick={(e) => { e.preventDefault(); e.stopPropagation(); L.toggleBookmark(id); }} title={on ? "Remove bookmark" : "Bookmark"}>
      <Icon name="bookmark" size={14} fill={on} />{label && (on ? "Saved" : "Save")}
    </button>
  );
}
export function ReadToggle({ id, size = "sm" }: { id: string; size?: "sm" | "md" }) {
  const L = useLearner();
  const on = L.isRead(id);
  return (
    <button className={`btn ${size === "sm" ? "btn-sm" : ""} ${on ? "border-ok text-ok" : ""}`} aria-pressed={on} onClick={() => L.toggleRead(id)}>
      <Icon name={on ? "checkCircle" : "circle"} size={14} />{on ? "Read" : "Mark as read"}
    </button>
  );
}
export function RevisionControl({ id, compact }: { id: string; compact?: boolean }) {
  const L = useLearner();
  const r = L.revision[id];
  const first = L.read[id] || L.bookmarks[id]?.at;
  const due = nextDueAt(r, first);
  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? "" : "rounded-md border border-line bg-surface-2 px-3 py-2"}`}>
      <button className="btn btn-sm" onClick={() => L.markRevised(id)}><Icon name="refresh" size={14} />Mark revised</button>
      <span className="text-xs text-muted">
        {r ? <>Revised <b className="num">{r.count}</b>× · last {relTime(r.last)}{due ? ` · next ${dueLabel(due)}` : ""}</> : first ? <>Not revised yet · {due ? dueLabel(due) : ""}</> : "Not revised yet"}
      </span>
      {r && <button className="text-xs text-faint underline" onClick={() => L.resetRevision(id)}>Reset</button>}
    </div>
  );
}
export function NoteBox({ id, title = "Personal note" }: { id: string; title?: string }) {
  const L = useLearner();
  const saved = L.notes[id]?.text ?? "";
  const [val, setVal] = useState(saved);
  const [state, setState] = useState<"idle" | "saved">("idle");
  const first = useRef(true);
  useEffect(() => { setVal(L.notes[id]?.text ?? ""); first.current = true; }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => { L.setNote(id, val); setState("saved"); }, 500);
    return () => clearTimeout(t);
  }, [val]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <label htmlFor={`note-${id}`} className="kicker mb-1 flex items-center justify-between"><span>{title}</span>{state === "saved" && <span className="normal-case tracking-normal text-ok">Saved on this device</span>}</label>
      <textarea id={`note-${id}`} value={val} onChange={(e) => { setVal(e.target.value); setState("idle"); }} rows={3} maxLength={5000} placeholder="Write a short note, memory trick or doubt…"
        className="w-full resize-y rounded-md border border-line-strong bg-surface px-3 py-2 text-[0.875rem] outline-none focus:border-accent" />
    </div>
  );
}
export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "hi" | "accent" }) {
  return (
    <div className="min-w-0">
      <div className="kicker truncate">{label}</div>
      <div className={`num text-[1.6rem] font-semibold leading-tight ${tone === "hi" ? "text-hi" : tone === "accent" ? "text-accent" : ""}`}>{value}</div>
      {sub && <div className="truncate text-xs text-muted">{sub}</div>}
    </div>
  );
}
export function useSettings() { return usePersisted(settingsStore); }
