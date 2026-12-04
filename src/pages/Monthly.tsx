import { useMemo } from "react";
import { useModel } from "../lib/useModel";
import { A, DataTable, Linked, PageHeader, PriorityBadge, SectionHead, Tabs, Tag } from "../components/ui";
import { fmtDate, monthLabelOf } from "../lib/content";
import { setQuery, useRoute } from "../lib/router";
import { CATEGORIES } from "../lib/curated";
import days from "../data/days.json";
import type { Article } from "../lib/types";
import { ArticleCard } from "../components/cards";

const FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export default function Monthly() {
  const m = useModel();
  const route = useRoute();
  const key = route.query.get("m") && m.months.includes(route.query.get("m")!) ? route.query.get("m")! : m.months[m.months.length - 1];
  const sec = m.sections.find((x) => x.lib === "current" && x.title === monthLabelOf(key));
  const items = useMemo(() => m.articles.filter((a) => a.monthKey === key).sort((a, b) => (a.iso || "~").localeCompare(b.iso || "~")), [m, key]);
  const byCat = useMemo(() => { const mp = new Map<string, Article[]>(); items.forEach((a) => mp.set(a.category, [...(mp.get(a.category) || []), a])); return CATEGORIES.filter((c) => mp.has(c)).map((c) => [c, mp.get(c)!] as const); }, [items]);
  const monthNum = Number(key.slice(5));
  const monthDays = (days as { m: number; d: number | null; name: string; star: boolean; when: string; verify: boolean }[]).filter((d) => d.m === monthNum).sort((a, b) => (a.d ?? 99) - (b.d ?? 99));
  const maxCat = Math.max(...byCat.map(([, l]) => l.length));
  return (
    <div>
      <PageHeader kicker="Monthly Current Affairs" title={monthLabelOf(key)} sub="Month digest: what to remember, by category, with the rapid-recall lines from the notes." />
      <Tabs value={key} onChange={(v) => setQuery("m", v)} tabs={m.months.map((x) => ({ id: x, label: monthLabelOf(x).split(" ")[0], count: m.articles.filter((a) => a.monthKey === x).length }))} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-8">
          {sec && sec.keyPoints.length > 0 && <section><SectionHead title="Month at a glance" sub="Key points as written in the notes" /><ul className="space-y-2">{sec.keyPoints.map((k, i) => <li key={i} className="flex gap-2.5 text-[0.9375rem] leading-relaxed"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" /><span><Linked text={k} /></span></li>)}</ul></section>}
          <section><SectionHead title="All updates in date order" sub={`${items.length} items · sorted by date; month-level items last`} />
            <DataTable stackBelow={700} headers={["Date", "Headline", "Category", "Priority"]} rows={items.map((a) => [a.iso ? fmtDate(a.iso).replace(/ \d{4}$/, "") : a.dateLabel || "Month", a.id, a.category, a.priority])}
              linkCell={(x) => { const a = m.articleMap.get(x); if (a) return <span className="inline-flex flex-wrap gap-1"><A to={`/article/${a.id}`} className="font-medium hover:text-accent hover:underline">{a.title}</A></span>; if (x === "high" || x === "medium" || x === "low") return <PriorityBadge p={x} />; return x; }}
              source="Priority is a rule-based estimate (category, figures, confirmation, topic weight). Correct it in the Content Manager." />
          </section>
          <section><SectionHead title="By category" />
            <div className="space-y-6">{byCat.map(([c, list]) => <div key={c}><h3 className="mb-2 font-sans text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{c} <span className="num text-faint">{list.length}</span></h3><div className="space-y-2">{list.map((a) => <ArticleCard key={a.id} a={a} summary={false} />)}</div></div>)}</div>
          </section>
          {sec && sec.rapid.length > 0 && <section><SectionHead title="Rapid recall" /><ul className="list-disc space-y-1 pl-5 text-[0.9rem]">{sec.rapid.map((x, i) => <li key={i}><Linked text={x} /></li>)}</ul></section>}
          {sec && sec.examNotes.length > 0 && <section><SectionHead title="Exam-focused note" /><p className="muted-card keep-border px-3 py-2 text-[0.9rem]">{sec.examNotes[0]}</p></section>}
        </div>
        <aside className="space-y-5">
          <div className="card keep-border p-4"><div className="mb-3 text-[0.9rem] font-semibold">Items by category</div>
            <ul className="space-y-2">{byCat.map(([c, l]) => <li key={c} className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-0.5 text-[0.75rem]"><span>{c}</span><span className="num font-semibold">{l.length}</span><div className="col-span-2 h-1.5 rounded bg-surface-2"><div className="h-full rounded bg-accent" style={{ width: `${(l.length / maxCat) * 100}%` }} /></div></li>)}</ul>
            <p className="mt-2 text-[0.6875rem] text-faint">Counts of articles in the dataset for this month.</p></div>
          <div className="card keep-border p-4"><div className="mb-2 flex items-center justify-between"><span className="text-[0.9rem] font-semibold">Important days in {FULL[monthNum - 1]}</span><A to="/static?tab=days" className="text-xs text-accent underline">Full calendar</A></div>
            <ul className="space-y-1.5 text-[0.8125rem]">{monthDays.map((d, i) => <li key={i} className="flex gap-2"><span className="num w-8 shrink-0 text-muted">{d.d ?? "—"}</span><span>{d.name}{d.star && <span className="ml-1 text-mid" title="Circled in the handwritten notes">★</span>}{d.verify && <Tag>verify</Tag>}{d.when && <span className="text-faint"> ({d.when})</span>}</span></li>)}</ul>
            <p className="mt-2 text-[0.6875rem] text-faint">From the handwritten “Most Important Days” notes; ★ = circled by the author.</p></div>
        </aside>
      </div>
    </div>
  );
}
