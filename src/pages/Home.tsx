import { useMemo, useState, useEffect, type ReactNode } from "react";
import { useModel } from "../lib/useModel";
import { A, DataTable, Notice, PriorityBadge, SectionHead, Stat, Tabs, Linked } from "../components/ui";
import { settingsStore, usePersisted } from "../lib/storage";
import { rankArticles, fmtDate, monthLabelOf } from "../lib/content";
import { ArticleCard } from "../components/cards";
import { useLearner } from "../lib/learner";
import { describeItem, dueItems, findTable } from "../lib/items";
import { CHARTS, FLOWS } from "../lib/curated";
import { Chart } from "../components/charts";
import { MapView, Timeline, Flow } from "../components/visuals";
import Icon from "../components/Icon";

export default function Home() {
  const m = useModel();
  const [s] = usePersisted(settingsStore);
  const L = useLearner();

  const dated = useMemo(() => m.articles.filter((a) => !a.isStatic), [m]);
  const latestIso = m.dates[m.dates.length - 1];
  const latestMonth = m.months[m.months.length - 1];
  const inLatest = useMemo(() => m.articles.filter((a) => a.monthKey === latestMonth), [m, latestMonth]);
  const ranked = useMemo(() => rankArticles(dated, s.categories), [dated, s.categories]);
  const high = ranked.filter((a) => a.priority === "high").slice(0, 6);
  const medium = ranked.filter((a) => a.priority === "medium" && !high.includes(a)).slice(0, 5);
  const due = useMemo(() => dueItems(m, L.read, L.bookmarks, L.revision), [m, L.read, L.bookmarks, L.revision]);
  const newestTopics = useMemo(() => {
    const cnt = new Map<string, number>();
    inLatest.forEach((a) => a.topicIds.forEach((t) => cnt.set(t, (cnt.get(t) || 0) + 1)));
    return [...cnt.entries()].map(([id, n]) => ({ t: m.topicMap.get(id)!, n })).filter((x) => x.t?.hasPage).sort((a, b) => b.n - a.n).slice(0, 5);
  }, [m, inLatest]);
  const recentlyUpdated = useMemo(() => [...m.articles].filter((a) => a.iso).sort((a, b) => (b.iso! > a.iso! ? 1 : -1)).slice(0, 3), [m]);
  const imported = m.articles.filter((a) => a.origin === "import").length;

  return (
    <div className="space-y-8">
      <section aria-labelledby="overview-h">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="kicker mb-0.5">Study dashboard</div>
            <h1 id="overview-h" className="text-[1.75rem] font-extrabold leading-tight sm:text-[2.1rem]"><span className="title-mark">Today's Study Overview</span></h1>
            <p className="mt-0.5 text-sm text-muted">Measured against the newest item in your dataset ({fmtDate(latestIso)}), not today's calendar date. Dataset window: {m.meta.window}.</p>
          </div>
        </div>
        <div className="card keep-border grid grid-cols-2 gap-x-5 gap-y-4 p-4 lg:grid-cols-5">
          <Stat label={`New in ${monthLabelOf(latestMonth).split(" ")[0]}`} value={inLatest.length} sub={`${m.articles.length} articles in total${imported ? `, ${imported} imported` : ""}`} />
          <Stat label="High priority" value={dated.filter((a) => a.priority === "high").length} tone="hi" sub="must-study items" />
          <Stat label="Due for revision" value={due.length} tone={due.length ? "accent" : undefined} sub={due.length ? "see Quick Revision" : "nothing scheduled yet"} />
          <div className="min-w-0"><div className="kicker">Recently added topics</div><ul className="mt-1 space-y-0.5 text-[0.8125rem]">{newestTopics.slice(0, 3).map(({ t }) => <li key={t.id} className="truncate"><A to={`/topic/${t.id}`} className="topic-link">{t.name.replace(/\s*\(.*\)/, "")}</A></li>)}</ul></div>
          <div className="min-w-0"><div className="kicker">Recently updated</div><ul className="mt-1 space-y-0.5 text-[0.8125rem]">{recentlyUpdated.map((a) => <li key={a.id} className="truncate"><A to={`/article/${a.id}`} className="hover:text-accent hover:underline" title={a.title}>{a.title}</A></li>)}</ul></div>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="hp-h">
            <SectionHead id="hp-h" kicker="Most important first" title="High-priority news" action={<A to="/daily" className="btn btn-sm">Daily Current Affairs<Icon name="arrowRight" size={14} /></A>}
              sub="Only the most useful updates are listed here. The rest live in Daily and Monthly Current Affairs." />
            <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted"><PriorityBadge p="high" long /><PriorityBadge p="medium" long /><PriorityBadge p="low" long /></div>
            <div className="space-y-2.5">{high.map((a) => <ArticleCard key={a.id} a={a} />)}</div>
            {medium.length > 0 && (
              <details className="mt-4 group">
                <summary className="btn w-fit list-none"><Icon name="chevronDown" size={14} />Medium priority — Important ({medium.length} more)</summary>
                <div className="mt-2.5 space-y-2.5">{medium.map((a) => <ArticleCard key={a.id} a={a} summary={false} />)}</div>
              </details>
            )}
            <div className="mt-3"><Notice>Priority is a rule-based estimate from category, figures, confirmation tags and topic weight. Everything in the notes is worth studying; priority only suggests an order. Correct it in the Content Manager.</Notice></div>
          </section>

          <section aria-labelledby="vis-h">
            <SectionHead id="vis-h" kicker="Data & visuals" title="Figures worth remembering" sub="Every chart uses values copied from the supplied notes; open a chart's data table to check them." />
            <HomeVisuals />
          </section>

          <section aria-labelledby="chain-h">
            <SectionHead id="chain-h" kicker="Knowledge network" title="How topics connect" sub="Click any step to open its topic page." />
            <div className="grid gap-3 md:grid-cols-2"><Flow f={FLOWS[0]} /><Flow f={FLOWS[1]} /></div>
          </section>

          <section aria-labelledby="tl-h">
            <SectionHead id="tl-h" kicker="Timeline" title="Highest-priority events, in date order" />
            <div className="card keep-border p-4"><Timeline items={ranked.filter((a) => a.iso && a.priority !== "low").sort((a, b) => (a.iso! > b.iso! ? 1 : -1)).map((a) => ({ key: a.id, date: fmtDate(a.iso), sortKey: a.iso!, title: a.title, sub: a.category, to: `/article/${a.id}`, tone: a.priority === "high" ? "hi" : "mid" }))} max={10} dense /></div>
          </section>
        </div>

        <aside className="min-w-0 space-y-5" aria-label="Quick revision">
          <QuickRevision due={due} />
        </aside>
      </div>
    </div>
  );
}

function HomeVisuals() {
  const m = useModel();
  const [tab, setTab] = useState<"imf" | "outlays" | "medals" | "ramsar" | "map">("imf");
  const tbl = findTable(m, "schemes-scheme-comparisons", "Solar scheme trio") || findTable(m, "schemes-renewable", "Solar scheme trio");
  const pick = (id: string) => CHARTS.find((c) => c.id === id)!;
  return (
    <div className="space-y-4">
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "imf", label: "IMF forecast" }, { id: "outlays", label: "Scheme outlays" }, { id: "medals", label: "Medal tally" }, { id: "ramsar", label: "Ramsar tally" }, { id: "map", label: "Map" }]} />
      {tab === "imf" && <Chart spec={pick("imf-weo")} />}
      {tab === "outlays" && <Chart spec={pick("outlays")} />}
      {tab === "medals" && <Chart spec={pick("medals")} />}
      {tab === "ramsar" && <Chart spec={pick("ramsar")} />}
      {tab === "map" && <MapView />}
      {tbl && <div className="card keep-border p-4"><DataTable caption="Comparison: the three solar schemes that are easy to confuse" headers={tbl.t.headers} rows={tbl.t.rows} linkCell={(x) => <Linked text={x} />} source={<>Source: {tbl.s.title} · <A to={`/section/${tbl.s.id}`} className="underline">open chapter</A></>} /></div>}
    </div>
  );
}

function OneMinute({ items }: { items: string[] }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left === null) return;
    if (left <= 0) { setLeft(null); return; }
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs text-muted">Read each line, then cover it and recall.</span>
        <button className="btn btn-sm" onClick={() => setLeft(left === null ? 60 : null)}><Icon name="clock" size={14} />{left === null ? "Start 60 s" : `${left}s · stop`}</button>
      </div>
      <ol className="list-decimal space-y-1.5 pl-5 text-[0.8125rem] leading-snug marker:text-faint">{items.map((x, i) => <li key={i}><Linked text={x} /></li>)}</ol>
    </div>
  );
}

function QuickRevision({ due }: { due: ReturnType<typeof dueItems> }) {
  const m = useModel();
  const L = useLearner();
  const day = Math.floor(Date.now() / 86400000);
  const facts = useMemo(() => {
    const pool = m.chunks.filter((c) => c.kind === "num" && /\d/.test(c.text) && c.text.length < 120 && !c.sectionId.startsWith("static"));
    return [0, 1, 2].map((i) => pool[(day * 7 + i * 31) % pool.length]).filter(Boolean);
  }, [m, day]);
  const oneMin = useMemo(() => {
    const sec = m.sectionMap.get(`current-${m.months[m.months.length - 1] ? "october" : "october"}-2026`) || m.sections.filter((x) => x.lib === "current").pop();
    return (sec?.rapid || []).slice(0, 5);
  }, [m]);
  const figs = useMemo(() => {
    const pool = m.chunks.filter((c) => c.kind === "num" && (c.sectionId.startsWith("lectures") || c.sectionId.startsWith("banking-rbi") || c.sectionId.startsWith("banking-economy")) && c.text.length < 90);
    return [0, 1, 2, 3, 4, 5].map((i) => pool[(day * 3 + i * 5) % Math.max(1, pool.length)]).filter(Boolean);
  }, [m, day]);
  const recent = L.recent.map((id) => describeItem(m, id)).filter(Boolean).slice(0, 5);
  const saved = Object.entries(L.bookmarks).sort((a, b) => b[1].at - a[1].at).map(([id]) => describeItem(m, id)).filter((x) => x && x.kind === "article").slice(0, 4);
  const suggestions = useMemo(() => m.topics.filter((t) => t.hot && t.hasPage).slice(0, 5), [m]);
  return (
    <>
      <Panel title="Important facts of the day" icon="zap" note="Rotates daily from the notes' “numbers to remember”">
        <ul className="space-y-2">{facts.map((c) => <li key={c.id} className="text-[0.8125rem] leading-snug"><span className="num font-medium"><Linked text={c.text} /></span><A to={`/section/${c.sectionId}`} className="ml-1 text-[0.6875rem] text-faint underline">source</A></li>)}</ul>
      </Panel>
      <Panel title="One-minute revision" icon="clock" note="Latest month's rapid-recall lines"><OneMinute items={oneMin} /></Panel>
      <Panel title="Topics due for revision" icon="refresh" note="Spaced at 1, 3, 7, 14, 30 days after you read or revise">
        {due.length ? <ul className="space-y-1.5">{due.slice(0, 5).map(({ info, revised }) => <li key={info.id} className="flex items-start justify-between gap-2 text-[0.8125rem]"><A to={info.to} className="min-w-0 leading-snug hover:text-accent hover:underline">{info.title}</A><span className="shrink-0 text-[0.6875rem] text-faint">{revised ? `${revised}× revised` : "new"}</span></li>)}</ul>
          : <><p className="mb-2 text-xs text-muted">Nothing is due. Mark items as read or revised and they will return here on schedule. Suggested starting topics:</p><ul className="flex flex-wrap gap-1.5">{suggestions.map((t) => <li key={t.id}><A to={`/topic/${t.id}`} className="chip hover:border-accent">{t.name.replace(/\s*\(.*\)/, "")}</A></li>)}</ul></>}
        {due.length > 5 && <A to="/revision" className="mt-2 inline-block text-xs text-accent underline">All {due.length} due items</A>}
      </Panel>
      <Panel title="Recently studied" icon="history">
        {recent.length ? <ul className="space-y-1.5">{recent.map((i) => <li key={i!.id} className="truncate text-[0.8125rem]"><A to={i!.to} className="hover:text-accent hover:underline">{i!.title}</A></li>)}</ul> : <p className="text-xs text-muted">Pages you open will be listed here.</p>}
      </Panel>
      <Panel title="Bookmarked news" icon="bookmark" action={<A to="/bookmarks" className="text-xs text-accent underline">All</A>}>
        {saved.length ? <ul className="space-y-1.5">{saved.map((i) => <li key={i!.id} className="truncate text-[0.8125rem]"><A to={i!.to} className="hover:text-accent hover:underline">{i!.title}</A></li>)}</ul> : <p className="text-xs text-muted">Use “Save” on any article to collect it here.</p>}
      </Panel>
      <Panel title="Important figures and data" icon="target">
        <ul className="divide-y divide-line text-[0.8125rem]">{figs.map((c) => <li key={c.id} className="py-1.5 num leading-snug">{c.text}</li>)}</ul>
      </Panel>
    </>
  );
}
function Panel({ title, icon, children, note, action }: { title: string; icon: Parameters<typeof Icon>[0]["name"]; children: ReactNode; note?: string; action?: ReactNode }) {
  return (
    <section className="card keep-border pad" aria-label={title}>
      <div className="mb-2 flex items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-sans text-[0.8125rem] font-semibold"><Icon name={icon} size={15} className="text-accent" />{title}</h3>{action}</div>
      {note && <p className="-mt-1 mb-2 text-[0.6875rem] text-faint">{note}</p>}
      {children}
    </section>
  );
}
