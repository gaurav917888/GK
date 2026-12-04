import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useModel } from "../lib/useModel";
import { A, BookmarkButton, DataTable, Disclosure, Empty, Linked, NoteBox, Notice, PriorityBadge, RawTableView, ReadToggle, RevisionControl, SectionHead, Tag, useSettings } from "../components/ui";
import { fmtDate } from "../lib/content";
import { CHARTS, FLOWS, PEOPLE, PINS } from "../lib/curated";
import { Chart } from "../components/charts";
import { Flow, MapView, Timeline, TopicGraph, type TLItem } from "../components/visuals";
import { ArticleCard } from "../components/cards";
import { useLearner } from "../lib/learner";
import { findTable } from "../lib/items";
import type { Chunk, RawTable, Section } from "../lib/types";
import Icon from "../components/Icon";

function splitNum(text: string): string[] {
  const [head, note] = text.split(" — ");
  const i = head.indexOf(": ");
  return i > 0 ? [head.slice(0, i), head.slice(i + 2), note || ""] : [head, "", note || ""];
}

export default function TopicPage({ id }: { id: string }) {
  const m = useModel();
  const L = useLearner();
  const [s] = useSettings();
  const reading = s.viewMode === "reading";
  const t = m.topicMap.get(id);
  const key = `t:${id}`;
  useEffect(() => { if (t) L.pushRecent(key); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = useMemo(() => {
    if (!t) return null;
    const ch = t.chunkIds.map((c) => m.chunkMap.get(c)!).filter(Boolean);
    const seen = new Set<string>();
    const dedupe = (c: Chunk) => { const k = c.text.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 80); if (seen.has(k)) return false; seen.add(k); return true; };
    const score = (c: Chunk) => (c.kind === "kp" ? 4 : c.kind === "rapid" ? 1 : 2) + (c.topicIds.length <= 2 ? 3 : c.topicIds.length <= 4 ? 1 : -2) + (t.aliases.some((a) => c.text.toLowerCase().startsWith(a.toLowerCase())) ? 3 : 0);
    const facts = ch.filter((c) => ["kp", "bullet", "rapid", "exam"].includes(c.kind) && !/^Source note/.test(c.text) && !/lectures-|current-/.test(c.sectionId)).sort((a, b) => score(b) - score(a)).filter(dedupe);
    const recent = ch.filter((c) => ["kp", "bullet"].includes(c.kind) && /^(lectures-|current-)/.test(c.sectionId) && !/^Source note/.test(c.text)).filter(dedupe);
    const nums = ch.filter((c) => c.kind === "num").filter(dedupe);
    const recall = ch.filter((c) => c.kind === "recall").map((c) => m.recallMap.get(c.ref!)!).filter(Boolean);
    const rows = ch.filter((c) => c.kind === "row");
    const tables = new Map<string, { section: Section; table: RawTable; rows: number[] }>();
    for (const r of rows) {
      const [sid, bi] = r.tableKey!.split("#");
      const section = m.sectionMap.get(sid)!;
      const b = section.blocks[Number(bi)];
      if (b?.type !== "table") continue;
      const e = tables.get(r.tableKey!) || { section, table: b, rows: [] };
      e.rows.push(r.rowIndex!); tables.set(r.tableKey!, e);
    }
    const timeline: TLItem[] = [];
    for (const [, e] of tables) if (/year|date/i.test(e.table.headers[0] || "")) for (const ri of e.rows) { const r = e.table.rows[ri]; timeline.push({ key: `${e.section.id}-${ri}-${r[0]}`, date: r[0], sortKey: r[0], title: r.slice(1).join(" — "), sub: e.section.title, to: `/section/${e.section.id}` }); }
    const arts = t.articleIds.map((x) => m.articleMap.get(x)!).filter(Boolean);
    for (const a of arts) if (a.iso) timeline.push({ key: "a" + a.id, date: fmtDate(a.iso), sortKey: a.iso, title: a.title, to: `/article/${a.id}`, sub: a.category, tone: a.priority === "high" ? "hi" : "mid" });
    timeline.sort((x, y) => x.sortKey.localeCompare(y.sortKey));
    const secCount = new Map<string, number>();
    ch.forEach((c) => c.kind !== "article" && secCount.set(c.sectionId, (secCount.get(c.sectionId) || 0) + 1));
    const papers = new Map<string, number>();
    recall.forEach((r) => r.papers.forEach((p) => papers.set(p.paper, (papers.get(p.paper) || 0) + 1)));
    return { facts, recent, nums, recall, tables: [...tables.values()].filter((x) => x.rows.length).slice(0, 5), timeline, arts, secs: [...secCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8), papers: [...papers.entries()].sort((a, b) => b[1] - a[1]) };
  }, [m, t]);

  if (!t || !data) return <Empty title="Topic page not available" icon="search">There is no dedicated page for this topic yet. <A to="/topics" className="topic-link">Browse all topics</A> or use search to find matching articles.</Empty>;
  const charts = CHARTS.filter((c) => c.topics.includes(id));
  const flows = FLOWS.filter((f) => f.topics.includes(id));
  const pins = PINS.filter((p) => p.topic === id).map((p) => p.id);
  const tropic = id === "latitudes" || id === "time-zones";
  const last = t.lastDate ? fmtDate(t.lastDate) : null;
  const relatedTopics = t.related.map((r) => ({ t: m.topicMap.get(r.id)!, w: r.weight })).filter((x) => x.t?.hasPage);
  const toc: [string, string][] = [["intro", "Introduction"], ["facts", "Important facts"], ["current", "Current developments"], ["timeline", "Timeline"], ["stats", "Statistics"], ["tables", "Tables"], ["news", "Related news"], ["qa", "Practice recall"], ["related", "Related topics"], ["sources", "Sources"]];

  return (
    <div className="mx-auto">
      <nav className="mb-3 flex items-center gap-1.5 text-xs text-muted no-print" aria-label="Breadcrumb"><A to="/topics" className="hover:underline">Important Topics</A><Icon name="chevronRight" size={12} /><span>{t.type}</span></nav>
      <header className="mb-6">
        <div className="mb-2 flex flex-wrap items-center gap-2"><Tag tone="accent">{t.type}</Tag><span className="text-xs text-muted">{t.articleIds.length} linked news · {t.mentions} mentions in the notes</span></div>
        <h1 className="text-[1.75rem] font-bold leading-tight sm:text-[2.2rem]">{t.name}</h1>
        {t.aliases.filter((a) => !a.startsWith("re:")).length > 1 && <p className="mt-1 text-xs text-muted">Also matched as: {t.aliases.filter((a) => !a.startsWith("re:")).slice(0, 8).join(", ")}</p>}
        {!reading && <div className="mt-3 flex flex-wrap items-center gap-2 no-print"><BookmarkButton id={key} size="md" /><ReadToggle id={key} size="md" /><RevisionControl id={key} compact /></div>}
      </header>

      <div className={reading ? "space-y-8" : "grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]"}>
        <div className="min-w-0 space-y-9">
          <section id="intro" aria-labelledby="intro-h"><SectionHead title="Introduction" id="intro-h" />
            <div className="space-y-2 text-[0.9688rem] leading-relaxed">{(t.intro || []).map((p, i) => <p key={i}><Linked text={p} exclude={id} /></p>)}</div>
            {!t.intro && !t.scheme && <p className="text-sm text-muted">No curated introduction yet — see the facts below, taken directly from the notes.</p>}
            <p className="mt-1.5 text-[0.6875rem] text-faint">Compiled from the supplied notes; nothing here was added from outside the dataset.</p>
            {t.scheme && <SchemeCard s={t.scheme} />}
            {charts.length === 0 && flows.length === 0 && !pins.length && !tropic ? null : (
              <div className="mt-5 space-y-4">
                {flows.map((f) => <Flow key={f.id} f={f} />)}
                {charts.map((c) => <Chart key={c.id} spec={c} />)}
                {(pins.length > 0 || tropic) && <MapView initial={PINS.find((p) => p.topic === id)?.region === "world" ? "world" : "india"} pinIds={pins.length ? pins : ["__none"]} showTropic={tropic} />}
              </div>
            )}
          </section>

          <Extras id={id} />

          <section id="facts" aria-labelledby="facts-h"><SectionHead title="Important facts" id="facts-h" sub={`${data.facts.length} fact${data.facts.length === 1 ? "" : "s"} found in the notes`} />
            <FactList items={data.facts} id={id} limit={8} />
          </section>

          <section id="current" aria-labelledby="cur-h"><SectionHead title="Current developments" id="cur-h" sub="Dated news first, then points from the lecture notes and monthly digests." />
            {data.arts.length === 0 && data.recent.length === 0 && <p className="text-sm text-muted">No current development is linked to this topic yet.</p>}
            {data.arts.slice(0, 3).map((a) => <div key={a.id} className="mb-2.5"><ArticleCard a={a} summary topics={false} /></div>)}
            {data.recent.length > 0 && <FactList items={data.recent} id={id} limit={5} sectionLabel />}
          </section>

          <section id="timeline" aria-labelledby="tl-h"><SectionHead title="Chronological timeline" id="tl-h" />
            {data.timeline.length ? <div className="card keep-border p-4"><Timeline items={data.timeline} max={10} dense /></div> : <p className="text-sm text-muted">No dated events are linked to this topic yet.</p>}
          </section>

          <section id="stats" aria-labelledby="st-h"><SectionHead title="Important statistics" id="st-h" />
            {data.nums.length ? <DataTable stackBelow={0} headers={["Figure", "Value", "Note"]} rows={data.nums.slice(0, 14).map((c) => splitNum(c.text))} source="Source: “Numbers to remember” lists in the notes" /> : <p className="text-sm text-muted">No standalone figures are tagged to this topic; see the facts above.</p>}
          </section>

          <section id="tables" aria-labelledby="tb-h"><SectionHead title="Tables" id="tb-h" sub="Only the rows that mention this topic; open the chapter for the full table." />
            {data.tables.length ? <div className="space-y-5">{data.tables.map((e, i) => (
              <div key={i}><DataTable headers={e.table.headers} rows={e.rows.slice(0, 10).map((r) => e.table.rows[r])} caption={e.table.caption || e.section.title} linkCell={(x) => <Linked text={x} exclude={id} />} source={<>Source: <A to={`/section/${e.section.id}`} className="underline">{e.section.title}</A>{e.rows.length < e.table.rows.length ? ` · ${e.rows.length} of ${e.table.rows.length} rows` : ""}</>} /></div>))}</div> : <p className="text-sm text-muted">No comparison tables mention this topic yet.</p>}
          </section>

          <section id="news" aria-labelledby="nw-h"><SectionHead title="Related news" id="nw-h" />
            {data.arts.length ? <div className="space-y-2.5">{data.arts.map((a) => <ArticleCard key={a.id} a={a} summary={false} topics={false} />)}</div> : <Empty title="No dated news article is linked yet" icon="fileText">Facts for this topic come from the study chapters and lecture notes. New imports that mention it will appear here automatically.</Empty>}
          </section>

          {data.recall.length > 0 && <section id="qa" aria-labelledby="qa-h"><SectionHead title="Practice recall" id="qa-h" sub="Memory-based questions from the notes that involve this topic." />
            <div className="space-y-2">{data.recall.slice(0, 6).map((r) => <Disclosure key={r.id} title={r.q} meta={<span className="hidden text-[0.6875rem] sm:inline">{r.papers[0]?.paper}</span>}>
              <p className="text-[0.9rem]"><b>Answer: </b>{r.a || "Not recoverable from the transcript"}</p>
              {r.exp && <p className="mt-1.5 text-[0.8125rem] text-muted"><Linked text={r.exp} /></p>}
              {r.angle && <p className="mt-1.5 text-[0.8125rem]"><b>Exam angle: </b>{r.angle}</p>}
              <p className="mt-1.5 text-[0.6875rem] text-faint">{r.papers.map((p) => `${p.paper} · ${p.label} · ${p.conf}`).join("  |  ")}</p>
            </Disclosure>)}</div>
            {data.recall.length > 6 && <p className="mt-2 text-xs text-muted">{data.recall.length - 6} more questions in the Revision Library.</p>}
          </section>}

          <section id="related" aria-labelledby="rt-h"><SectionHead title="Related topics" id="rt-h" />
            {relatedTopics.length ? <ul className="grid gap-2 sm:grid-cols-2">{relatedTopics.map(({ t: x, w }) => <li key={x.id}><A to={`/topic/${x.id}`} className="card keep-border block px-3 py-2 hover:border-accent"><div className="flex items-center justify-between gap-2"><span className="text-[0.875rem] font-medium">{x.name}</span><span className="num text-[0.6875rem] text-faint">{w >= 40 ? "curated link" : `${w} shared`}</span></div><div className="text-xs text-muted">{x.type}</div></A></li>)}</ul> : <p className="text-sm text-muted">No related topics yet.</p>}
          </section>

          <section id="sources" aria-labelledby="src-h"><SectionHead title="Source references" id="src-h" />
            <div className="muted-card keep-border space-y-2 px-3.5 py-3 text-[0.8125rem]">
              <p><b>Last updated:</b> {last ? `${last} (latest linked news)` : `No dated news linked; notes snapshot ${m.meta.notesSnapshot}`}</p>
              <p><b>Chapters used:</b> {data.secs.map(([sid, n], i) => <span key={sid}>{i > 0 && " · "}<A to={`/section/${sid}`} className="topic-link">{m.sectionMap.get(sid)?.title}</A> <span className="text-faint">({n})</span></span>)}</p>
              {data.papers.length > 0 && <p><b>Recalled in papers:</b> {data.papers.map(([p, n]) => `${p} (${n})`).join(", ")}</p>}
              <p className="text-xs text-faint">Original material: {m.meta.sources.join("; ")}.</p>
            </div>
          </section>
          {!reading && <section aria-labelledby="note-h"><SectionHead title="Your note" id="note-h" /><NoteBox id={key} title="Personal note on this topic" /></section>}
        </div>

        {!reading && (
          <aside className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto no-print">
            <nav aria-label="On this page" className="card keep-border hidden px-3 py-2.5 lg:block"><div className="kicker mb-1">On this page</div>
              <ul className="space-y-0.5 text-[0.8125rem]">{toc.map(([h, l]) => <li key={h}><a href={`#/topic/${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(h)?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className="block rounded px-1.5 py-0.5 text-muted hover:bg-surface-2 hover:text-ink">{l}</a></li>)}</ul></nav>
            <TopicGraph topic={t} />
          </aside>
        )}
      </div>
    </div>
  );
}

function FactList({ items, id, limit, sectionLabel }: { items: Chunk[]; id: string; limit: number; sectionLabel?: boolean }) {
  const m = useModel();
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, limit);
  if (!items.length) return <p className="text-sm text-muted">Nothing recorded yet.</p>;
  return (
    <div>
      <ul className="space-y-2">{shown.map((c) => (
        <li key={c.id} className="flex gap-2.5 text-[0.9rem] leading-relaxed"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
          <span><Linked text={c.text} exclude={id} /> <A to={`/section/${c.sectionId}`} className="ml-0.5 whitespace-nowrap text-[0.6875rem] text-faint underline">{sectionLabel ? m.sectionMap.get(c.sectionId)?.title : "source"}</A></span></li>))}</ul>
      {items.length > limit && <button className="btn btn-sm mt-2" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${items.length}`}</button>}
    </div>
  );
}

function SchemeCard({ s }: { s: NonNullable<ReturnType<typeof useModel>["topics"][number]["scheme"]> }) {
  const rows: string[][] = [
    ["Scheme", s.name], ["Ministry", [s.ministry, s.minister ? `(Minister in notes: ${s.minister})` : ""].filter(Boolean).join(" ")],
    ["Launch year / period", s.period || "—"], ["Objective", s.objective || "—"], ["Beneficiaries / benefit", s.benefit || "—"],
    ["Important facts", s.facts.slice(0, 4).join(" • ") || "—"],
  ];
  if (s.agency) rows.splice(2, 0, ["Implementing agency", s.agency]);
  return (
    <div className="mt-4 space-y-2">
      <DataTable stackBelow={0} headers={["Field", "Information"]} rows={rows} linkCell={(x) => <Linked text={x} />} caption="Government scheme card" source={`Source: Government Schemes chapter · priority tag in notes: ${s.priority || "—"}`} />
      {s.trap && <Notice tone="warn" title="Exam trap:"><Linked text={s.trap.replace(/^EXAM (TRAP|PATTERN): /, "")} /></Notice>}
      {Object.values(s.oneLook).some(Boolean) && <div className="flex flex-wrap gap-1.5 text-xs">{Object.entries(s.oneLook).filter(([, v]) => v).map(([k, v]) => <Tag key={k}>{k}: {v}</Tag>)}</div>}
    </div>
  );
}

function Extras({ id }: { id: string }): ReactNode {
  const m = useModel();
  if (id === "people") return (
    <section aria-labelledby="ppl"><SectionHead id="ppl" title="Personality directory" sub="Each row names the item in the notes it comes from." />
      <DataTable headers={["Person", "Role / link to exam", "Where in the notes"]} rows={PEOPLE.map((p) => [p.name, p.role, p.context])} linkCell={(x) => <Linked text={x} />} source="Source: ministers table, lecture notes, awards and sports chapters" />
    </section>
  );
  if (id === "reports") {
    const ranks = findTable(m, "lectures-part-1c", "Global ranks");
    return (
      <section aria-labelledby="rep"><SectionHead id="rep" title="Report and index table" sub="Fields not stated in the notes are shown as “Not in notes”, never guessed." />
        <DataTable headers={["Report", "Released by", "Frequency", "Latest edition in notes", "Important figure / ranking"]} rows={[
          ["World Economic Outlook (WEO)", "IMF", "Not in notes (July update and October edition appear)", "October 2026 (13 Oct)", "Global growth 3.1% (2026), 3.4% (2027); July: 3.0% / 3.4%"],
          ["Global Economic Prospects (GEP)", "World Bank", "Semi-annual", "June 2026", "India FY27 GDP growth forecast 7.1% (lecture, as heard)"],
          ["Trend and Progress of Banking in India", "RBI", "Annual", "Not in notes", "Separate from the RCF"],
          ["Report on Currency and Finance (RCF)", "RBI", "Annual", "Not in notes", "Separate from Trend and Progress"],
          ["Swachh Vayu Survekshan 2026", "Not stated (PIB-reported)", "Not in notes", "2026 (7 Sep)", "Lucknow first in the above-10-lakh population category"],
        ]} source="Source: Banking Awareness, Current Affairs and lecture notes" />
        {ranks && <div className="mt-5"><RawTableView t={ranks.t} sectionTitle={ranks.s.title} /></div>}
      </section>
    );
  }
  if (id === "aifi" || id === "sidbi" || id === "nabard") {
    const f = findTable(m, "lectures-part-2b", "All India Financial Institutions");
    const c = findTable(m, "banking-financial-institutions", "SIDBI vs NABARD");
    return <section aria-labelledby="fi"><SectionHead id="fi" title="Institution comparison" />{f && <RawTableView t={f.t} sectionTitle={f.s.title} />}{c && <div className="mt-4"><RawTableView t={c.t} sectionTitle={c.s.title} /></div>}</section>;
  }
  if (id === "monetary-policy") {
    const f = findTable(m, "banking-rbi", "Liquidity facilities");
    return f ? <section aria-labelledby="liq"><SectionHead id="liq" title="Repo vs reverse repo vs SDF" /><RawTableView t={f.t} sectionTitle={f.s.title} /></section> : null;
  }
  if (id === "ministry-of-finance") {
    const f = findTable(m, "schemes-ministries", "Ministry and minister snapshot");
    return f ? <section aria-labelledby="mn"><SectionHead id="mn" title="Ministry and minister snapshot" /><RawTableView t={{ ...f.t, rows: f.t.rows.filter((r) => /Finance|Commerce|Labour/i.test(r[0])) }} sectionTitle={f.s.title} /></section> : null;
  }
  if (id === "unesco" || id === "ramsar") {
    const f = findTable(m, "static-indian-geography", "Ramsar vs national park") || findTable(m, "banking-static-gk", "Three kinds of UNESCO");
    return f ? <section aria-labelledby="dsg"><SectionHead id="dsg" title="Do not confuse the designations" /><RawTableView t={f.t} sectionTitle={f.s.title} /></section> : null;
  }
  if (id === "festivals") {
    const f = findTable(m, "static-festivals", "State-wise");
    return f ? <section aria-labelledby="fst"><SectionHead id="fst" title="State-wise festival table" /><RawTableView t={f.t} sectionTitle={f.s.title} /></section> : null;
  }
  return null;
}
