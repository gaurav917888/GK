import { useMemo, useRef, useEffect } from "react";
import { useModel } from "../lib/useModel";
import { A, Empty, Notice, PageHeader, SectionHead } from "../components/ui";
import { ArticleCard, FilterBar, applyFilters, useFilters, EMPTY_FILTERS } from "../components/cards";
import { fmtDate } from "../lib/content";
import { navigate, setQuery, useRoute } from "../lib/router";
import { useLearner } from "../lib/learner";
import Icon from "../components/Icon";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export default function Daily() {
  const m = useModel();
  const route = useRoute();
  const L = useLearner();
  const [f, setF] = useFilters();
  const filtering = Object.entries(f).some(([k, v]) => v && k !== "month") || !!f.month;
  const sel = route.query.get("d") && m.dates.includes(route.query.get("d")!) ? route.query.get("d")! : m.dates[m.dates.length - 1];
  const idx = m.dates.indexOf(sel);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => { strip.current?.querySelector('[aria-current="date"]')?.scrollIntoView({ inline: "center", block: "nearest" }); }, [sel]);
  const byDate = useMemo(() => { const mp = new Map<string, typeof m.articles>(); m.articles.forEach((a) => a.iso && mp.set(a.iso, [...(mp.get(a.iso) || []), a])); return mp; }, [m]);
  const monthKey = sel.slice(0, 7);
  const dayItems = (byDate.get(sel) || []).slice().sort((a, b) => b.score - a.score);
  const monthLevel = m.articles.filter((a) => !a.iso && a.monthKey === monthKey);
  const filtered = useMemo(() => applyFilters(m.articles, f, L.isRead), [m, f, L.isRead]);
  const go = (d: string) => setQuery("d", d);
  return (
    <div>
      <PageHeader kicker="Daily Current Affairs" title="Day-by-day updates" sub="Pick a date on the strip. Each date lists its updates in priority order; undated items are shown under their month." />
      <FilterBar f={f} set={setF} />
      {filtering ? (
        <section>
          <SectionHead title={`${filtered.length} matching ${filtered.length === 1 ? "item" : "items"}`} action={<button className="btn btn-sm" onClick={() => setF(EMPTY_FILTERS)}>Back to day view</button>} />
          <div className="space-y-2.5">{filtered.slice(0, 60).map((a) => <ArticleCard key={a.id} a={a} />)}{!filtered.length && <Empty title="No items match these filters" icon="filter" />}</div>
        </section>
      ) : (
        <>
          <div className="mb-4 flex items-center gap-2">
            <button className="btn btn-icon" disabled={idx <= 0} onClick={() => go(m.dates[idx - 1])} aria-label="Previous day with updates"><Icon name="chevronLeft" /></button>
            <div ref={strip} className="no-scrollbar flex flex-1 gap-1.5 overflow-x-auto py-1" role="listbox" aria-label="Dates with updates">
              {m.dates.map((d) => {
                const items = byDate.get(d)!; const hi = items.some((a) => a.priority === "high"); const [, mo, da] = d.split("-").map(Number);
                return (
                  <button key={d} role="option" aria-selected={d === sel} aria-current={d === sel ? "date" : undefined} onClick={() => go(d)}
                    className={`relative flex min-h-14 w-12 shrink-0 flex-col items-center justify-center rounded-md border text-center ${d === sel ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface hover:border-line-strong"}`}>
                    <span className="text-[0.625rem] font-semibold uppercase opacity-75">{MON[mo - 1]}</span>
                    <span className="num text-[1.05rem] font-semibold leading-none">{da}</span>
                    <span className="num mt-0.5 text-[0.625rem] opacity-75">{items.length}</span>
                    {hi && <span className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${d === sel ? "bg-accent-ink" : "bg-hi"}`} aria-label="has high-priority item" />}
                  </button>
                );
              })}
            </div>
            <button className="btn btn-icon" disabled={idx >= m.dates.length - 1} onClick={() => go(m.dates[idx + 1])} aria-label="Next day with updates"><Icon name="chevronRight" /></button>
          </div>
          <SectionHead title={fmtDate(sel)} kicker={`${dayItems.length} update${dayItems.length === 1 ? "" : "s"}`} sub="Dots on the strip mark dates that contain a high-priority item. Only dates that exist in the dataset are shown." />
          <div className="space-y-2.5">{dayItems.map((a) => <ArticleCard key={a.id} a={a} />)}</div>
          {monthLevel.length > 0 && <div className="mt-8"><SectionHead title="Month-level items" sub={`The notes give only the month for these ${monthLevel.length} ${m.articles.find((a) => a.monthKey === monthKey)?.monthLabel} updates.`} action={<A to={`/monthly?m=${monthKey}`} className="btn btn-sm">Open month</A>} />
            <div className="space-y-2.5">{monthLevel.map((a) => <ArticleCard key={a.id} a={a} summary={false} />)}</div></div>}
          <div className="mt-6"><Notice>Dates are event dates taken from the supplied notes. Publication dates and per-item verification dates were not supplied, and the notes snapshot is {m.meta.notesSnapshot}.</Notice></div>
        </>
      )}
    </div>
  );
}
