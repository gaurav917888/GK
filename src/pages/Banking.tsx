import { useMemo, useState } from "react";
import { useModel } from "../lib/useModel";
import { A, DataTable, Linked, PageHeader, RawTableView, SectionHead, Stat } from "../components/ui";
import { ChapterList } from "./Static";
import { findTable } from "../lib/items";
import Icon from "../components/Icon";

const STATIC_FROM_BANKING = new Set(["banking-polity-and-governance", "banking-sports-awards-and-important-days", "banking-static-gk-heritage-culture-and-places", "banking-science-space-defence-and-environment"]);
export default function Banking() {
  const m = useModel();
  const [q, setQ] = useState("");
  const [cardQ, setCardQ] = useState("");
  const bank = m.sections.filter((s) => s.lib === "banking" && !STATIC_FROM_BANKING.has(s.id) && !s.id.includes("rapid-revision"));
  const ins = m.sections.filter((s) => s.lib === "insurance");
  const sch = m.sections.filter((s) => s.lib === "schemes");
  const picks = findTable(m, "banking-banking-mains-rapid", "Top 10");
  const cards = findTable(m, "banking-banking-mains-rapid", "High-yield concept cards");
  const map = findTable(m, "banking-financial-institutions", "Regulator and institution map");
  const pairs = findTable(m, "banking-digital", "Owner / operator");
  const qa = useMemo(() => bank.reduce((n, s) => n + s.recallIds.length, 0), [bank]);
  return (
    <div>
      <PageHeader kicker="Banking Awareness" title="RBI, banking, payments, insurance and schemes" sub="The financial-awareness core: regulators, monetary tools, payment systems, prudential terms, insurance and the government schemes that banks deliver." />
      <div className="card keep-border mb-6 grid grid-cols-2 gap-4 p-4 sm:grid-cols-4">
        <Stat label="Banking chapters" value={bank.length} /><Stat label="Insurance chapters" value={ins.length} /><Stat label="Scheme chapters" value={sch.length} /><Stat label="Recall questions" value={qa} sub="banking chapters only" />
      </div>
      <div className="space-y-10">
        {picks && <section><SectionHead kicker="Start here" title="Top 10 exam picks" sub="Editorial priority from the notes — not a guarantee of what will be asked." /><RawTableView t={picks.t} sectionTitle={picks.s.title} /></section>}
        {map && <section><SectionHead title="Regulator and institution map" /><RawTableView t={map.t} sectionTitle={map.s.title} /></section>}
        {pairs && <section><SectionHead title="Owner, operator, developer" sub="A frequent trap: the verb in the question decides the answer." /><RawTableView t={pairs.t} sectionTitle={pairs.s.title} /></section>}
        {cards && <section><SectionHead title="High-yield concept cards" action={<label className="relative"><Icon name="search" size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" /><input value={cardQ} onChange={(e) => setCardQ(e.target.value)} placeholder="Filter cards" aria-label="Filter concept cards" className="min-h-9 w-52 rounded-md border border-line-strong bg-surface pl-8 pr-2 text-[0.8125rem]" /></label>} />
          <DataTable headers={cards.t.headers} rows={cards.t.rows.filter((r) => !cardQ || r.join(" ").toLowerCase().includes(cardQ.toLowerCase()))} linkCell={(x) => <Linked text={x} />} source={`Source: ${cards.s.title}`} /></section>}
        <section><SectionHead title="Banking chapters" action={<label className="relative"><Icon name="search" size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter chapters" aria-label="Filter chapters" className="min-h-9 w-52 rounded-md border border-line-strong bg-surface pl-8 pr-2 text-[0.8125rem]" /></label>} />
          <ChapterList sections={[...bank, ...m.sections.filter((s) => s.id.includes("rapid-revision"))]} filter={q} /></section>
        <section><SectionHead title="Insurance awareness" /><ChapterList sections={ins} filter={q} /></section>
        <section><SectionHead title="Government schemes by sector" sub="Each scheme also has its own topic page and a row in the comparison table under Important Topics." action={<A to="/topics" className="btn btn-sm">Scheme table</A>} /><ChapterList sections={sch} filter={q} /></section>
      </div>
    </div>
  );
}
