import { useEffect, useMemo, useRef, useState } from "react";
import { useModel } from "../lib/useModel";
import { A, BookmarkButton, DataTable, Empty, Linked, NoteBox, Notice, PriorityBadge, ReadToggle, RevisionControl, SectionHead, StatusBadge, Tag, useSettings } from "../components/ui";
import { fmtDate, topicsOfArticle } from "../lib/content";
import type { Article } from "../lib/types";
import { ArticleCard } from "../components/cards";
import { useLearner } from "../lib/learner";
import Icon from "../components/Icon";
import { navigate } from "../lib/router";
import { bumpFont } from "../lib/view";


export default function ArticlePage({ id }: { id: string }) {
  const m = useModel();
  const [s] = useSettings();
  const L = useLearner();
  const a = m.articleMap.get(id);
  const reading = s.viewMode === "reading";
  const ref = useRef<HTMLDivElement>(null);
  const [resume, setResume] = useState<number | null>(null);
  const key = `a:${id}`;

  useEffect(() => {
    if (!a) return;
    L.pushRecent(key);
    const saved = L.progress[key];
    setResume(saved && saved > 0.04 && saved < 0.97 ? saved : null);
    let t: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        L.setProgress(key, Math.min(1, window.scrollY / max));
      }, 250);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); clearTimeout(t); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const order = useMemo(() => [...m.articles].sort((x, y) => (x.iso || x.monthKey).localeCompare(y.iso || y.monthKey) || x.title.localeCompare(y.title)), [m]);
  const idx = order.findIndex((x) => x.id === id);
  const prev = idx > 0 ? order[idx - 1] : null;
  const next = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null;
  const topics = useMemo(() => (a ? topicsOfArticle(m, a) : []), [m, a]);
  const related = useMemo(() => {
    if (!a) return [];
    const mine = new Set(a.topicIds);
    return m.articles.filter((x) => x.id !== a.id && x.topicIds.some((t) => mine.has(t))).map((x) => ({ x, n: x.topicIds.filter((t) => mine.has(t)).length })).sort((p, q) => q.n - p.n).slice(0, 4).map((r) => r.x);
  }, [m, a]);

  if (!a) return <Empty title="Article not found" icon="search">It may have been removed from your imports. <A to="/daily" className="topic-link">Back to Daily Current Affairs</A></Empty>;
  const dateStr = a.iso ? fmtDate(a.iso) : a.dateLabel || a.monthLabel;
  const matched = (tid: string) => { const t = m.topicMap.get(tid)!; const txt = `${a.title}. ${a.summary}`; return t.aliases.filter((x) => !x.startsWith("re:")).find((al) => new RegExp(`(?<![\\w-])${al.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`, flagFor(al)).test(txt)) || t.aliases[0]; };

  return (
    <div className="mx-auto" ref={ref}>
      <nav className="mb-3 flex items-center justify-between text-xs text-muted no-print" aria-label="Breadcrumb">
        <div className="flex items-center gap-1.5"><A to="/daily" className="hover:underline">Daily Current Affairs</A><Icon name="chevronRight" size={12} /><A to={`/monthly?m=${a.monthKey}`} className="hover:underline">{a.monthLabel}</A></div>
        {resume !== null && <button className="chip border-accent text-accent" onClick={() => { const max = document.documentElement.scrollHeight - window.innerHeight; window.scrollTo({ top: resume * max }); setResume(null); }}><Icon name="history" size={12} />Resume at {Math.round(resume * 100)}%</button>}
      </nav>

      <header className="mb-5">
        <div className="mb-2 flex flex-wrap items-center gap-2"><PriorityBadge p={a.priority} long /><StatusBadge s={a.status} /><Tag>{a.category}</Tag>{a.origin === "import" && <Tag tone="accent">Imported — user data</Tag>}{a.origin === "pib" && <Tag tone="accent">PIB release</Tag>}</div>
        <h1 className="text-[1.7rem] font-bold leading-tight sm:text-[2.1rem]">{a.title}</h1>
        <p className="num mt-1.5 text-sm text-muted">Event date: {dateStr}</p>
        {!reading && <div className="mt-3 flex flex-wrap gap-2 no-print"><BookmarkButton id={key} size="md" /><ReadToggle id={key} size="md" /><button className="btn" onClick={() => navigate("/search?q=" + encodeURIComponent(a.title.split(/[:(]/)[0]))}><Icon name="search" size={14} />Search related</button></div>}
      </header>

      <div className={`${reading ? "reading-text space-y-7" : "grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]"}`}>
        <div className="min-w-0 space-y-7">
          <section aria-labelledby="sum"><SectionHead title="Quick summary" id="sum" />
            <p className="reading-text text-[1.0625rem] leading-relaxed"><Linked text={a.summary} /></p>
            {a.alsoIn.length > 0 && <p className="mt-2 text-xs text-faint">This update appeared in {a.alsoIn.length + 1} places in the notes; they were merged into this one article without losing detail.</p>}
          </section>

          <section aria-labelledby="facts"><SectionHead title="Important facts" id="facts" />
            <ul className="space-y-1.5">{a.facts.map((f, i) => <li key={i} className="flex gap-2.5 text-[0.9375rem] leading-relaxed"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" /><span><Linked text={f} /></span></li>)}</ul>
          </section>

          {a.angle.length > 0 && <section aria-labelledby="rel"><SectionHead title="Question angles" id="rel" sub="How this item can turn into questions, from the notes." />
            <ul className="space-y-1.5">{a.angle.map((x, i) => <li key={i} className="flex gap-2.5 text-[0.9375rem] leading-relaxed"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" /><span><Linked text={x} /></span></li>)}</ul>
          </section>}

          <section aria-labelledby="data"><SectionHead title="Important data" id="data" />
            {a.data.length ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{a.data.map((d) => <div key={d} className="muted-card keep-border px-3 py-2"><div className="num text-[1.05rem] font-semibold leading-tight">{d}</div></div>)}</div> : <p className="text-sm text-muted">This item has no figures to memorise; the key datum is the date, name and institution above.</p>}
          </section>

          <section aria-labelledby="static"><SectionHead title="Static background" id="static" sub="Short notes on the related institutions, schemes and concepts (from the notes)." />
            {topics.length ? <div className="space-y-2.5">{topics.slice(0, 3).map((t) => (
              <div key={t.id} className="muted-card keep-border px-3.5 py-3">
                <div className="flex items-center justify-between gap-2"><A to={`/topic/${t.id}`} className="font-serif text-[1rem] font-semibold hover:text-accent">{t.name}</A><Tag>{t.type}</Tag></div>
                <p className="mt-1 text-[0.875rem] leading-relaxed text-muted">{t.scheme ? <>{t.scheme.objective} {t.scheme.benefit && <>Benefit/beneficiaries: {t.scheme.benefit}</>}</> : (t.intro || ["No introduction available yet."])[0]}</p>
              </div>))}</div> : <p className="text-sm text-muted">No static background is available yet for this item — no related topic page matched. Use the Content Manager to link it to one.</p>}
          </section>

          <section aria-labelledby="topics"><SectionHead title="Related topics" id="topics" sub="Auto-linked by keyword; each opens a topic page with all connected news and facts." />
            {topics.length ? <ul className="flex flex-wrap gap-2">{topics.map((t) => <li key={t.id}><A to={`/topic/${t.id}`} className="chip min-h-8 px-2.5 text-[0.8125rem] text-accent hover:border-accent"><Icon name="link" size={12} />{t.name}<span className="text-[0.6875rem] text-faint">via “{matched(t.id)}”</span></A></li>)}</ul> : <p className="text-sm text-muted">Topic page not yet available for this item.</p>}
          </section>

          <section aria-labelledby="src"><SectionHead title="Source and date" id="src" />
            <DataTable stackBelow={0} headers={["Field", "Information"]} rows={[
              ["Source reference", a.origin === "pib" ? `Press Information Bureau (PIB), Government of India — ${a.sourceName || "press release"}${a.sourceUrl ? " · " + a.sourceUrl : ""}` : a.origin === "import" ? (a.sourceName || "Not provided at import") + (a.sourceUrl ? ` (${a.sourceUrl})` : "") : `Supplied study notes${a.cited.length ? "; text cites " + a.cited.join(", ") : ""}${a.refTags.length ? "; source tags " + a.refTags.join(", ") : ""}`],
              ["Chapter in the notes", a.sectionId ? (m.sectionMap.get(a.sectionId)?.title || a.sectionId) : "—"],
              ["Publication date", a.origin === "pib" && a.pubDate ? fmtDate(a.pubDate) + " (PIB “Posted On”)" : "Not supplied in the dataset"],
              ["Event date", dateStr + (a.iso ? "" : " (month-level only)")],
              ["Last verified", a.origin === "pib" ? `Read from pib.gov.in on ${m.meta.pibFetchedOn || "the fetch date"}; check the release for later corrections` : a.origin === "import" ? "Not verified — user import" : `Not recorded per item. Notes snapshot: ${m.meta.notesSnapshot}`],
              ["Verification status", a.origin === "pib" ? "Official government press release" : a.status === "confirmed" ? "Marked “confirmed” in the notes" : a.status === "recheck" ? "Flagged in the notes — recheck against the official release" : "Reported in the notes; no confirmation tag"],
            ]} />
            {a.status === "recheck" && <div className="mt-2"><Notice tone="warn" title="Recheck:">The notes mark part of this item as unverified or recalled from memory. Confirm the figure on the PIB / RBI / official site before relying on it.</Notice></div>}
            {a.extras.some((e) => e.rel) && <details className="mt-2 text-sm"><summary className="cursor-pointer text-muted">Related-update notes from the dataset</summary><ul className="mt-1 list-disc space-y-1 pl-5">{a.extras.filter((e) => e.rel).map((e, i) => <li key={i}>{e.rel}</li>)}</ul></details>}
          </section>

          {related.length > 0 && <section aria-labelledby="more"><SectionHead title="Related news" id="more" /><div className="space-y-2.5">{related.map((r) => <ArticleCard key={r.id} a={r} summary={false} actions={false} topics={false} />)}</div></section>}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start no-print">
          {!reading && <div className="card keep-border pad space-y-3">
            <NoteBox id={key} />
            <div><div className="kicker mb-1">Revision</div><RevisionControl id={key} compact /></div>
          </div>}
          {reading && <div className="space-y-3 border-t border-line pt-4"><NoteBox id={key} /><RevisionControl id={key} compact /></div>}
        </aside>
      </div>

      <ReaderBar prev={prev} next={next} id={key} />
    </div>
  );
}
const flagFor = (al: string) => (/^[A-Z0-9][A-Z0-9\-\. ]*$/.test(al) && al.length <= 8 ? "" : "i");

function ReaderBar({ prev, next, id }: { prev: Article | null; next: Article | null; id: string }) {
  const [s] = useSettings();
  const reading = s.viewMode === "reading";
  const L = useLearner();
  const on = L.isBookmarked(id);
  return (
    <div className={`${reading ? "fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 backdrop-blur" : "mt-8 border-t border-line pt-4"} no-print`}>
      <div className={`mx-auto flex items-center justify-between gap-2 ${reading ? "px-3 py-2" : ""}`} style={reading ? { maxWidth: "calc(var(--rw) + 3rem)" } : undefined}>
        <button className="btn min-w-0 max-w-[34%] justify-start" disabled={!prev} onClick={() => prev && navigate(`/article/${prev.id}`)} title={prev?.title}><Icon name="arrowLeft" size={14} /><span className="truncate">{reading ? "Previous" : prev?.title || "Previous"}</span></button>
        <div className="flex items-center gap-1">
          {reading && <><button className="btn btn-icon" onClick={() => bumpFont(-1)} aria-label="Smaller text"><span className="text-xs font-bold">A−</span></button><button className="btn btn-icon" onClick={() => bumpFont(1)} aria-label="Larger text"><span className="text-base font-bold">A+</span></button></>}
          <button className={`btn btn-icon ${on ? "border-accent text-accent" : ""}`} onClick={() => L.toggleBookmark(id)} aria-pressed={on} aria-label={on ? "Remove bookmark" : "Bookmark"}><Icon name="bookmark" fill={on} /></button>
          {reading && <button className={`btn btn-icon ${L.isRead(id) ? "border-ok text-ok" : ""}`} onClick={() => L.toggleRead(id)} aria-label="Toggle read"><Icon name="checkCircle" /></button>}
        </div>
        <button className="btn min-w-0 max-w-[34%] justify-end" disabled={!next} onClick={() => next && navigate(`/article/${next.id}`)} title={next?.title}><span className="truncate">{reading ? "Next" : next?.title || "Next"}</span><Icon name="arrowRight" size={14} /></button>
      </div>
    </div>
  );
}
