import { useMemo, useState } from "react";
import { useModel } from "../lib/useModel";
import { A, DataTable, Empty, Linked, PageHeader, PriorityBadge, SectionHead, Stat, Tabs, Tag, RawTableView } from "../components/ui";
import { setQuery, useRoute } from "../lib/router";
import { useLearner, dueLabel, nextDueAt, relTime } from "../lib/learner";
import { describeItem, dueItems } from "../lib/items";
import { RecallCard } from "../components/RecallCard";
import { rankArticles } from "../lib/content";
import Icon from "../components/Icon";

type Tab = "due" | "cards" | "numbers" | "lectures" | "schemes" | "traps";
function Search({ v, set, ph }: { v: string; set: (s: string) => void; ph: string }) {
  return <label className="relative block min-w-[12rem] flex-1 sm:max-w-sm"><Icon name="search" size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" /><input value={v} onChange={(e) => set(e.target.value)} placeholder={ph} aria-label={ph} className="min-h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-2 text-[0.8125rem]" /></label>;
}
export default function Revision() {
  const m = useModel();
  const route = useRoute();
  const tab = (route.query.get("tab") || "due") as Tab;
  return (
    <div>
      <PageHeader kicker="Revision Library" title="Revise what you have read" sub="Spaced-revision tracker, recall questions, numbers bank, lecture notes and the do-not-confuse tables in one place." />
      <Tabs value={tab} onChange={(v) => setQuery("tab", v === "due" ? null : v)} tabs={[{ id: "due", label: "Tracker" }, { id: "cards", label: "Recall questions", count: m.recall.length }, { id: "numbers", label: "Numbers bank" }, { id: "lectures", label: "Lecture notes" }, { id: "schemes", label: "Scheme revision" }, { id: "traps", label: "Do not confuse" }]} />
      {tab === "due" && <Tracker />}{tab === "cards" && <Cards />}{tab === "numbers" && <Numbers />}{tab === "lectures" && <Lectures />}{tab === "schemes" && <SchemeRev />}{tab === "traps" && <Traps />}
    </div>
  );
}

function Tracker() {
  const m = useModel();
  const L = useLearner();
  const due = useMemo(() => dueItems(m, L.read, L.bookmarks, L.revision), [m, L.read, L.bookmarks, L.revision]);
  const tracked = useMemo(() => {
    const ids = new Set([...Object.keys(L.read), ...Object.keys(L.bookmarks), ...Object.keys(L.revision)]);
    return [...ids].map((id) => ({ id, info: describeItem(m, id) })).filter((x) => x.info).map((x) => ({ ...x, rev: L.revision[x.id], due: nextDueAt(L.revision[x.id], L.read[x.id] || L.bookmarks[x.id]?.at) }));
  }, [m, L.read, L.bookmarks, L.revision]);
  const unread = useMemo(() => rankArticles(m.articles.filter((a) => !a.isStatic && !L.isRead(`a:${a.id}`))).filter((a) => a.priority === "high").slice(0, 5), [m, L.read]); // eslint-disable-line react-hooks/exhaustive-deps
  const revised = Object.keys(L.revision).length;
  return (
    <div className="space-y-8">
      <div className="card keep-border grid grid-cols-2 gap-4 p-4 sm:grid-cols-4"><Stat label="Read" value={Object.keys(L.read).length} sub="articles, topics, chapters" /><Stat label="Bookmarked" value={Object.keys(L.bookmarks).length} /><Stat label="Revised at least once" value={revised} /><Stat label="Due now" value={due.length} tone={due.length ? "hi" : undefined} /></div>
      <section><SectionHead title="Due for revision" sub="Intervals: 1, 3, 7, 14 and 30 days — each “Mark revised” moves the next review further out." />
        {due.length ? <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">{due.map(({ info, revised: r }) => <li key={info.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"><div className="min-w-0"><A to={info.to} className="text-[0.9rem] font-medium hover:text-accent hover:underline">{info.title}</A><div className="text-xs text-muted">{info.kind} · {r ? `revised ${r}×` : "never revised"}</div></div><button className="btn btn-sm" onClick={() => L.markRevised(info.id)}><Icon name="check" size={14} />Mark revised</button></li>)}</ul>
          : <Empty title="Nothing is due right now" icon="checkCircle">Open an article, topic or chapter and press “Mark as read” or “Mark revised”. It returns here after one day, then 3, 7, 14 and 30.</Empty>}
      </section>
      {unread.length > 0 && <section><SectionHead title="High-priority and still unread" sub="Most important first" /><ul className="space-y-1.5">{unread.map((a) => <li key={a.id} className="flex flex-wrap items-center gap-2 text-[0.9rem]"><PriorityBadge p={a.priority} /><A to={`/article/${a.id}`} className="hover:text-accent hover:underline">{a.title}</A></li>)}</ul></section>}
      <section><SectionHead title="Revision status of everything you have touched" />
        {tracked.length ? <DataTable stackBelow={640} headers={["Item", "Type", "Revised", "Last revised", "Next review"]} rows={tracked.map((x) => [x.info!.title + "|" + x.info!.to, x.info!.kind, x.rev ? `${x.rev.count}×` : "—", x.rev ? relTime(x.rev.last) : "—", x.due ? dueLabel(x.due) : "—"])} linkCell={(c) => { const [t, to] = c.split("|"); return to?.startsWith("/") ? <A to={to} className="topic-link">{t}</A> : c; }} /> : <p className="text-sm text-muted">Nothing tracked yet. Your reading and bookmarks are stored on this device only.</p>}
      </section>
    </div>
  );
}

function Cards() {
  const m = useModel();
  const [q, setQ] = useState(""); const [paper, setPaper] = useState(""); const [conf, setConf] = useState(""); const [lib, setLib] = useState(""); const [n, setN] = useState(25);
  const papers = Array.from(new Set(m.recall.flatMap((r) => r.papers.map((p) => p.paper)))).filter(Boolean);
  const list = m.recall.filter((r) => (!paper || r.papers.some((p) => p.paper === paper)) && (!conf || r.papers.some((p) => p.conf === conf)) && (!lib || m.sectionMap.get(r.sectionId)?.lib === lib) && (!q || (r.q + " " + (r.a || "") + " " + (r.exp || "")).toLowerCase().includes(q.toLowerCase())));
  const sel = "min-h-9 rounded-md border border-line-strong bg-surface px-2 text-[0.8125rem]";
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2"><Search v={q} set={(v) => { setQ(v); setN(25); }} ph="Search questions and answers" />
        <select value={paper} onChange={(e) => setPaper(e.target.value)} className={sel} aria-label="Paper"><option value="">All papers</option>{papers.map((p) => <option key={p}>{p}</option>)}</select>
        <select value={conf} onChange={(e) => setConf(e.target.value)} className={sel} aria-label="Confidence"><option value="">Any confidence</option>{["confirmed", "reported", "check", "uncertain", "corrected"].map((p) => <option key={p}>{p}</option>)}</select>
        <select value={lib} onChange={(e) => setLib(e.target.value)} className={sel} aria-label="Area"><option value="">All areas</option><option value="banking">Banking</option><option value="schemes">Schemes</option><option value="insurance">Insurance</option><option value="static">Static</option></select>
        <span className="num text-xs text-muted">{list.length} questions</span></div>
      <p className="mb-3 text-xs text-muted">Questions were reconstructed from exam recalls and lectures. Tap a question to reveal the answer; “check” and “uncertain” tags mean the source itself was unsure.</p>
      <div className="space-y-2">{list.slice(0, n).map((r) => <RecallCard key={r.id} r={r} />)}</div>
      {list.length > n && <button className="btn mt-3 w-full" onClick={() => setN(n + 25)}>Show 25 more ({list.length - n} left)</button>}
      {!list.length && <Empty title="No question matches" icon="search" />}
    </div>
  );
}

function Numbers() {
  const m = useModel();
  const [q, setQ] = useState(""); const [lib, setLib] = useState(""); const [n, setN] = useState(60);
  const rows = useMemo(() => m.chunks.filter((c) => c.kind === "num").map((c) => { const sec = m.sectionMap.get(c.sectionId)!; const [h, note] = c.text.split(" — "); const i = h.indexOf(": "); return { sec, k: i > 0 ? h.slice(0, i) : h, v: i > 0 ? h.slice(i + 2) : "", note: note || "" }; }), [m]);
  const list = rows.filter((r) => (!lib || r.sec.lib === lib) && (!q || (r.k + r.v + r.note + r.sec.title).toLowerCase().includes(q.toLowerCase())));
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2"><Search v={q} set={setQ} ph="Search figures" /><select value={lib} onChange={(e) => setLib(e.target.value)} className="min-h-9 rounded-md border border-line-strong bg-surface px-2 text-[0.8125rem]" aria-label="Area"><option value="">All areas</option><option value="banking">Banking</option><option value="schemes">Schemes</option><option value="insurance">Insurance</option><option value="static">Static</option><option value="lectures">Lectures</option></select><span className="num text-xs text-muted">{list.length} figures</span></div>
      <DataTable headers={["Figure", "Value", "Note", "Chapter"]} rows={list.slice(0, n).map((r) => [r.k, r.v, r.note, `${r.sec.id}|${r.sec.title}`])} linkCell={(x) => { const [id, t] = x.split("|"); return t && m.sectionMap.has(id) ? <A to={`/section/${id}`} className="topic-link">{t}</A> : x; }} />
      {list.length > n && <button className="btn mt-3 w-full" onClick={() => setN(n + 60)}>Show more</button>}
    </div>
  );
}

function Lectures() {
  const m = useModel();
  const parts = m.sections.filter((s) => s.lib === "lectures");
  return (
    <div className="space-y-5">
      <div className="muted-card keep-border p-4 text-[0.875rem]"><div className="mb-1 font-semibold">Notes from three YouTube lecture transcripts</div>
        <ol className="list-decimal space-y-0.5 pl-5 text-muted"><li>SBI Clerk Mains GA #1 — 6 months PIB current affairs marathon (Cabinet decisions, MSP, banking data) → Parts 1A–1C</li><li>SBI Clerk Mains GA #2 — 6 months PIB current affairs marathon (scheme outlays, banking, payments) → Parts 2A–2B</li><li>SBI / IBPS Clerk Mains GA Part 3 — RBI circular banking awareness marathon → Parts 3A–3C</li></ol>
        <p className="mt-2 text-xs text-muted">The lectures are in Hindi and were written from auto-generated captions, so some figures are marked “(check)”. Only items stated clearly were kept.</p></div>
      <div className="grid gap-3 md:grid-cols-2">{parts.map((p) => <A key={p.id} to={`/section/${p.id}`} className="card keep-border block px-4 py-3 hover:border-accent"><div className="font-serif text-[1.02rem] font-semibold">{p.title}</div><p className="mt-0.5 text-[0.8125rem] text-muted">{p.overview}</p><ul className="mt-2 list-disc space-y-1 pl-5 text-[0.8125rem]">{p.keyPoints.slice(0, 3).map((k, i) => <li key={i}>{k.length > 150 ? k.slice(0, 147) + "…" : k}</li>)}</ul><span className="mt-2 inline-block text-xs text-accent">Open notes →</span></A>)}</div>
    </div>
  );
}

function SchemeRev() {
  const m = useModel();
  const t = m.sections.find((s) => s.id.startsWith("schemes-scheme-comparisons"))?.tables[0];
  const [q, setQ] = useState("");
  if (!t) return null;
  return <div><div className="mb-3"><Search v={q} set={setQ} ph="Filter schemes" /></div><DataTable headers={t.headers} rows={t.rows.filter((r) => !q || r.join(" ").toLowerCase().includes(q.toLowerCase()))} linkCell={(x) => <Linked text={x} />} caption={t.caption} source="Source: Scheme Comparisons and Exam Traps" /><p className="mt-3 text-sm"><A to="/topics" className="topic-link">Full scheme comparison with ministries and objectives →</A></p></div>;
}
function Traps() {
  const m = useModel();
  const [q, setQ] = useState("");
  const tables = useMemo(() => m.sections.flatMap((s) => s.blocks.filter((b) => b.type === "table" && (b.cmp || /vs|confus|trap|differ/i.test(b.caption))).map((b) => ({ s, t: b as import("../lib/types").RawTable }))), [m]);
  const list = tables.filter((x) => !q || (x.t.caption + x.t.rows.join(" ")).toLowerCase().includes(q.toLowerCase()));
  return (
    <div><div className="mb-4 flex items-center gap-3"><Search v={q} set={setQ} ph="Search comparisons" /><span className="num text-xs text-muted">{list.length} tables</span></div>
      <div className="space-y-6">{list.slice(0, 40).map((x, i) => <RawTableView key={i} t={x.t} sectionTitle={x.s.title} />)}</div></div>
  );
}
