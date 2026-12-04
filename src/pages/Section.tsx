import { useEffect, useMemo, useState } from "react";
import { useModel } from "../lib/useModel";
import { A, BookmarkButton, DataTable, Empty, Linked, NoteBox, Notice, RawTableView, ReadToggle, RevisionControl, SectionHead, Tag, useSettings } from "../components/ui";
import { RecallCard } from "../components/RecallCard";
import { useLearner } from "../lib/learner";
import { navigate } from "../lib/router";
import Icon from "../components/Icon";
import { CHARTS } from "../lib/curated";
import { Chart } from "../components/charts";

export const LIB_META: Record<string, { label: string; to: string }> = {
  schemes: { label: "Government Schemes", to: "/banking" }, banking: { label: "Banking Awareness", to: "/banking" }, insurance: { label: "Insurance Awareness", to: "/banking" },
  static: { label: "Static General Awareness", to: "/static" }, current: { label: "Monthly Current Affairs", to: "/monthly" }, lectures: { label: "Lecture Notes", to: "/revision?tab=lectures" },
};

export default function SectionPage({ id }: { id: string }) {
  const m = useModel();
  const L = useLearner();
  const [s] = useSettings();
  const reading = s.viewMode === "reading";
  const sec = m.sectionMap.get(id);
  const key = `s:${id}`;
  useEffect(() => { if (sec) L.pushRecent(key); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const siblings = useMemo(() => m.sections.filter((x) => x.lib === sec?.lib), [m, sec]);
  const idx = siblings.findIndex((x) => x.id === id);
  const recall = useMemo(() => (sec ? sec.recallIds.map((r) => m.recallMap.get(r)!).filter(Boolean) : []), [m, sec]);
  const schemes = useMemo(() => (sec ? m.topics.filter((t) => t.scheme && t.scheme.sectionId === sec.id) : []), [m, sec]);
  const charts = CHARTS.filter((c) => c.sectionId === id);
  const [conf, setConf] = useState("");
  if (!sec) return <Empty title="Chapter not found" icon="search"><A to="/" className="topic-link">Go home</A></Empty>;
  const meta = LIB_META[sec.lib];
  const prev = idx > 0 ? siblings[idx - 1] : null, next = idx < siblings.length - 1 ? siblings[idx + 1] : null;
  const rf = conf ? recall.filter((r) => (r.papers[0]?.conf || r.conf) === conf) : recall;
  const confs = Array.from(new Set(recall.map((r) => r.papers[0]?.conf || r.conf || "reported")));
  return (
    <div>
      <nav className="mb-3 flex items-center gap-1.5 text-xs text-muted no-print"><A to={meta.to} className="hover:underline">{meta.label}</A><Icon name="chevronRight" size={12} /><span>{sec.group || "Chapter"}</span></nav>
      <header className="mb-6">
        <div className="mb-2 flex flex-wrap gap-2"><Tag tone="accent">{meta.label}</Tag>{sec.group && <Tag>{sec.group}</Tag>}</div>
        <h1 className="text-[1.65rem] font-bold leading-tight sm:text-[2.05rem]">{sec.title}</h1>
        {sec.overview && <p className="mt-2 max-w-3xl text-[0.9688rem] text-muted"><Linked text={sec.overview} /></p>}
        {!reading && <div className="mt-3 flex flex-wrap items-center gap-2 no-print"><BookmarkButton id={key} size="md" /><ReadToggle id={key} size="md" /><RevisionControl id={key} compact /></div>}
      </header>
      <div className="max-w-3xl space-y-8" style={reading ? { maxWidth: "none" } : undefined}>
        {sec.keyPoints.length > 0 && <section><SectionHead title="Key points" /><ul className="space-y-2">{sec.keyPoints.map((k, i) => <li key={i} className="flex gap-2.5 text-[0.9375rem] leading-relaxed"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" /><span><Linked text={k} /></span></li>)}</ul></section>}
        {charts.length > 0 && <section className="space-y-4">{charts.map((c) => <Chart key={c.id} spec={c} hideSource />)}</section>}
        {sec.numbers.length > 0 && <section><SectionHead title="Numbers to remember" /><DataTable stackBelow={0} headers={["Figure", "Value", "Note"]} rows={sec.numbers.map((n) => [n.k, n.v, n.n])} /></section>}
        {schemes.length > 0 && <section><SectionHead title="Scheme pages" sub="Each scheme has a topic page with its card, facts and exam trap." /><ul className="grid gap-2 sm:grid-cols-2">{schemes.map((t) => <li key={t.id}><A to={`/topic/${t.id}`} className="card keep-border block px-3 py-2 hover:border-accent"><div className="text-[0.875rem] font-medium">{t.name}</div><div className="text-xs text-muted">{t.scheme?.ministry}{t.scheme?.priority ? ` · ${t.scheme.priority}` : ""}</div></A></li>)}</ul></section>}
        {sec.blocks.length > 0 && <section className="space-y-6"><SectionHead title={sec.lib === "lectures" ? "Lecture notes" : "Detailed notes and tables"} />
          {sec.lib === "lectures" && <Notice tone="warn" title="Written from auto-generated captions of a spoken lecture.">Figures marked (check) were partly garbled in the captions: confirm them against PIB or the RBI website before relying on them.</Notice>}
          {sec.blocks.map((b, i) => b.type === "table" ? <RawTableView key={i} t={b} /> : (
            <div key={i}>
              {b.heading && <h3 className="mb-1.5 font-serif text-[1.05rem] font-semibold">{b.heading}</h3>}
              {b.paras.map((p, j) => /^Source note:/.test(p) ? <p key={j} className="mb-1.5 text-xs italic text-faint">{p}</p> : <p key={j} className="mb-1.5 text-[0.9375rem] leading-relaxed"><Linked text={p} /></p>)}
              {b.bullets.length > 0 && <ul className="list-disc space-y-1.5 pl-5 text-[0.9375rem] leading-relaxed">{b.bullets.map((x, j) => <li key={j}><Linked text={x} /></li>)}</ul>}
            </div>))}
        </section>}
        {sec.examNotes.length > 0 && <section><SectionHead title="Exam-focused notes" /><ul className="space-y-1.5">{sec.examNotes.map((x, i) => <li key={i} className="muted-card keep-border px-3 py-2 text-[0.9rem]"><Linked text={x} /></li>)}</ul></section>}
        {sec.rapid.length > 0 && <section><SectionHead title="Rapid recall" /><ul className="list-disc space-y-1 pl-5 text-[0.9rem]">{sec.rapid.map((x, i) => <li key={i}><Linked text={x} /></li>)}</ul></section>}
        {recall.length > 0 && <section><SectionHead title={`Memory-based questions (${recall.length})`} sub="Reconstructed from exam recalls. Check the confidence tag before trusting an answer." action={confs.length > 1 ? <select value={conf} onChange={(e) => setConf(e.target.value)} className="min-h-9 rounded-md border border-line-strong bg-surface px-2 text-[0.8125rem]" aria-label="Filter by confidence"><option value="">All confidence levels</option>{confs.map((c) => <option key={c}>{c}</option>)}</select> : undefined} />
          <div className="space-y-2">{rf.map((r) => <RecallCard key={r.id} r={r} showSection={false} />)}</div></section>}
        {!reading && <section><NoteBox id={key} title="Personal note on this chapter" /></section>}
        <div className="flex items-center justify-between gap-2 border-t border-line pt-4 no-print">
          <button className="btn min-w-0 max-w-[48%] justify-start" disabled={!prev} onClick={() => prev && navigate(`/section/${prev.id}`)}><Icon name="arrowLeft" size={14} /><span className="truncate">{prev?.title || "Previous"}</span></button>
          <button className="btn min-w-0 max-w-[48%] justify-end" disabled={!next} onClick={() => next && navigate(`/section/${next.id}`)}><span className="truncate">{next?.title || "Next"}</span><Icon name="arrowRight" size={14} /></button>
        </div>
      </div>
    </div>
  );
}
