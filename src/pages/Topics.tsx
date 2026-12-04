import { useMemo, useState } from "react";
import { useModel } from "../lib/useModel";
import { A, DataTable, Empty, Notice, PageHeader, SectionHead, Segmented, Tag } from "../components/ui";
import { topicRequestsStore, usePersisted } from "../lib/storage";
import type { Topic, TopicType } from "../lib/types";
import { fmtDate } from "../lib/content";
import Icon from "../components/Icon";
import { findTable } from "../lib/items";
import { RawTableView } from "../components/ui";

const TYPES: ("All" | TopicType)[] = ["All", "Regulator & Institution", "Government Scheme", "International Organisation", "Concept", "Report & Index", "Static GK", "Event & Award", "Personality"];
export default function Topics() {
  const m = useModel();
  const [type, setType] = useState<"All" | TopicType>("All");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"linked" | "az" | "recent">("linked");
  const [reqs, setReqs] = usePersisted(topicRequestsStore);
  const list = useMemo(() => {
    const ql = q.toLowerCase();
    let l = m.topics.filter((t) => t.hasPage && (type === "All" || t.type === type) && (!ql || (t.name + " " + t.aliases.join(" ")).toLowerCase().includes(ql)));
    l = [...l].sort((a, b) => sort === "az" ? a.name.localeCompare(b.name) : sort === "recent" ? (b.lastDate || "").localeCompare(a.lastDate || "") || b.mentions - a.mentions : b.mentions + b.articleIds.length * 4 - (a.mentions + a.articleIds.length * 4));
    return l;
  }, [m, type, q, sort]);
  const counts = (ty: string) => m.topics.filter((t) => t.hasPage && (ty === "All" || t.type === ty)).length;
  const schemes = m.topics.filter((t) => t.scheme);
  const [ministry, setMinistry] = useState("");
  const ministries = Array.from(new Set(schemes.map((t) => t.scheme!.ministry || "—"))).sort();
  const inst = findTable(m, "lectures-part-2b", "All India Financial Institutions");
  return (
    <div>
      <PageHeader kicker="Important Topics" title="Knowledge network" sub={`${m.topics.filter((t) => t.hasPage).length} topic pages built from the notes. A page exists only where there is enough material (or a strong exam reason); every keyword in the app links here.`} />
      <div className="mb-4 space-y-3">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Topic type">
          {TYPES.map((t) => <button key={t} role="tab" aria-selected={type === t} onClick={() => setType(t)} className={`chip min-h-8 shrink-0 ${type === t ? "border-accent bg-accent text-accent-ink" : "hover:border-accent"}`}>{t}<span className="num text-[0.6875rem] opacity-70">{counts(t)}</span></button>)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[12rem] flex-1 sm:max-w-sm"><Icon name="search" size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter topics" aria-label="Filter topics" className="min-h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-2 text-[0.8125rem]" /></label>
          <Segmented size="sm" label="Sort" value={sort} onChange={setSort} options={[{ value: "linked", label: "Most linked" }, { value: "recent", label: "Latest" }, { value: "az", label: "A–Z" }]} />
        </div>
      </div>
      {list.length ? <ul className="grid gap-2.5 md:grid-cols-2">{list.map((t) => <TopicRow key={t.id} t={t} />)}</ul> : <Empty title="No topic matches" icon="search">Try another keyword, or request a page below.</Empty>}

      <section className="mt-12" aria-labelledby="sch-h">
        <SectionHead id="sch-h" kicker="Comparison table" title="Government schemes at a glance" sub="One row per scheme card. Scheme names open the topic page." action={<select value={ministry} onChange={(e) => setMinistry(e.target.value)} className="min-h-9 max-w-[min(16rem,100%)] rounded-md border border-line-strong bg-surface px-2 text-[0.8125rem]" aria-label="Filter by ministry"><option value="">All ministries</option>{ministries.map((x) => <option key={x}>{x}</option>)}</select>} />
        <DataTable headers={["Scheme", "Ministry", "Launch / period", "Objective", "Beneficiaries / benefit", "Key fact"]}
          rows={schemes.filter((t) => !ministry || t.scheme!.ministry === ministry).map((t) => [`${t.id}|${t.name}`, t.scheme!.ministry || "—", t.scheme!.period || "—", t.scheme!.objective || "—", t.scheme!.benefit || "—", t.scheme!.oneLook.key || t.scheme!.facts[0] || "—"])}
          linkCell={(x) => { const [id, n] = x.split("|"); return n && m.topicMap.has(id) ? <A to={`/topic/${id}`} className="topic-link">{n}</A> : x; }} source="Source: Government Schemes chapters of the supplied notes (scheme cards). “Recheck” items are flagged inside each card." />
      </section>

      {inst && <section className="mt-12"><SectionHead kicker="Comparison table" title="Banking institutions compared" /><RawTableView t={inst.t} sectionTitle={inst.s.title} /></section>}

      <section className="mt-12" aria-labelledby="gap-h">
        <SectionHead id="gap-h" title="Not yet available" sub="Honest gaps in the knowledge network." />
        <Notice tone="warn">Dedicated pages for <b>countries and international groupings</b> and <b>individual personalities</b> are not built yet: the notes mention them only in passing (see the personality directory under “Important Personalities & Appointments”). Import more notes in the Content Manager and they will be linked automatically.</Notice>
        {reqs.length > 0 && <div className="mt-3"><div className="kicker mb-1">Your topic-page requests</div><ul className="flex flex-wrap gap-1.5">{reqs.map((r) => <li key={r.term} className="chip">{r.term}<button aria-label={`Remove ${r.term}`} onClick={() => setReqs(reqs.filter((x) => x.term !== r.term))}><Icon name="x" size={12} /></button></li>)}</ul></div>}
      </section>
    </div>
  );
}
function TopicRow({ t }: { t: Topic }) {
  const first = t.scheme ? `${t.scheme.ministry || ""} — ${t.scheme.objective || ""}` : (t.intro || [""])[0];
  return (
    <li><A to={`/topic/${t.id}`} className="card keep-border block h-full px-3.5 py-3 transition-colors hover:border-accent">
      <div className="mb-1 flex flex-wrap items-center gap-2"><Tag tone="accent">{t.type}</Tag>{t.hot && <Tag>in recent news</Tag>}</div>
      <div className="font-serif text-[1.02rem] font-semibold leading-snug">{t.name}</div>
      <p className="mt-1 line-clamp-2 text-[0.8125rem] text-muted">{first.length > 170 ? first.slice(0, 167) + "…" : first}</p>
      <div className="num mt-1.5 flex flex-wrap gap-x-3 text-[0.6875rem] text-faint"><span>{t.articleIds.length} news</span><span>{t.mentions} facts</span>{t.lastDate && <span>updated {fmtDate(t.lastDate)}</span>}</div>
    </A></li>
  );
}
