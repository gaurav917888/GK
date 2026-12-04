import { useMemo } from "react";
import { search, suggestRelated, fmtDate, type SearchDoc } from "../lib/content";
import { useModel } from "../lib/useModel";
import { A, Empty, PriorityBadge, Tag } from "./ui";
import Icon from "./Icon";
import { topicRequestsStore, usePersisted } from "../lib/storage";

const LABEL: Record<SearchDoc["kind"], string> = { topic: "Topic pages", article: "News & updates", scheme: "Government schemes", qa: "Recall questions", fact: "Facts, figures & table rows", section: "Chapters" };
const ORDER: SearchDoc["kind"][] = ["topic", "article", "scheme", "section", "qa", "fact"];

function Hit({ text, tokens }: { text: string; tokens: string[] }) {
  if (!tokens.length) return <>{text}</>;
  const re = new RegExp(`(${tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "ig");
  return <>{text.split(re).map((p, i) => (i % 2 ? <mark key={i} className="rounded-sm bg-mid-soft px-0.5 text-ink">{p}</mark> : p))}</>;
}

export function SearchResults({ q, onPick, compact }: { q: string; onPick?: () => void; compact?: boolean }) {
  const m = useModel();
  const [requests, setRequests] = usePersisted(topicRequestsStore);
  const res = useMemo(() => search(m, q, compact ? 5 : 10), [m, q, compact]);
  const rel = useMemo(() => suggestRelated(m, q), [m, q]);
  if (!q.trim()) return <p className="px-1 py-6 text-center text-sm text-muted">Search topics, schemes, institutions, headlines, facts and figures — for example “repo rate”, “NABARD”, “Rs 5,070”.</p>;
  if (!res.total) return <Empty title={`No results for “${q}”`} icon="search">Try a shorter keyword or an acronym. If this is a topic you need, request a topic page below.<div className="mt-2"><button className="btn btn-sm" onClick={() => setRequests((r) => (r.some((x) => x.term.toLowerCase() === q.toLowerCase()) ? r : [...r, { term: q, at: Date.now() }]))}>Request a topic page</button></div></Empty>;
  const hasTopic = res.groups.topic.length > 0;
  const hrefFor = (d: SearchDoc): string => {
    if (d.kind === "topic") return `/topic/${d.id}`;
    if (d.kind === "article") return `/article/${d.id}`;
    if (d.kind === "section") return `/section/${d.id}`;
    if (d.kind === "scheme") { const t = m.topics.find((x) => x.scheme?.id === d.id); return t ? `/topic/${t.id}` : `/section/${d.sectionId}`; }
    if (d.sectionId) return `/section/${d.sectionId}`;
    return "/";
  };
  return (
    <div className="space-y-5">
      {!hasTopic && <div className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-[0.8125rem]"><b>No dedicated topic page exists for “{q}” yet.</b> Showing matching items from the notes. {requests.some((x) => x.term.toLowerCase() === q.toLowerCase()) ? <span className="text-ok">Requested — see Content Manager.</span> : <button className="underline" onClick={() => setRequests((r) => [...r, { term: q, at: Date.now() }])}>Request a topic page</button>}</div>}
      {rel.length > 0 && <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">Related searches: {rel.map((r) => <A key={r} to={`/search?q=${encodeURIComponent(r)}`} className="chip hover:border-accent" onClick={onPick}>{r}</A>)}</div>}
      {ORDER.map((k) => res.groups[k].length > 0 && (
        <section key={k}>
          <h3 className="kicker mb-1.5 font-sans">{LABEL[k]}</h3>
          <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-surface">
            {res.groups[k].map(({ doc }) => {
              const a = k === "article" ? m.articleMap.get(doc.id) : undefined;
              const t = k === "topic" ? m.topicMap.get(doc.id) : undefined;
              return (
                <li key={doc.id}>
                  <A to={hrefFor(doc)} onClick={onPick} className="flex gap-3 px-3 py-2.5 hover:bg-accent-soft">
                    <Icon name={k === "topic" ? "network" : k === "article" ? "fileText" : k === "qa" ? "target" : k === "scheme" ? "landmark" : k === "section" ? "bookOpen" : "zap"} size={16} className="mt-0.5 shrink-0 text-faint" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.875rem] font-medium leading-snug"><Hit text={doc.title} tokens={res.tokens} /></span>
                      {k === "topic" && t && <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted"><Tag tone="accent">{t.type}</Tag>{t.articleIds.length} news · {t.mentions} mentions</span>}
                      {a && <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">{a.iso ? fmtDate(a.iso) : a.dateLabel}<span>·</span>{a.category}<PriorityBadge p={a.priority} /></span>}
                      {!compact && k !== "topic" && k !== "article" && <span className="mt-0.5 line-clamp-2 block text-xs text-muted"><Hit text={k === "fact" ? (doc.extra || "") : doc.text.slice(0, 200)} tokens={k === "fact" ? [] : res.tokens} /></span>}
                      {k === "fact" && <span className="mt-0.5 block text-[0.6875rem] text-faint">{doc.extra}</span>}
                    </span>
                  </A>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
