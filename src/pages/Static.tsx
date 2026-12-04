import { useMemo, useState } from "react";
import { useModel } from "../lib/useModel";
import { A, DataTable, Linked, Notice, PageHeader, RawTableView, SectionHead, Segmented, Tabs, Tag } from "../components/ui";
import { setQuery, useRoute } from "../lib/router";
import days from "../data/days.json";
import { MapView } from "../components/visuals";
import { findTable } from "../lib/items";
import Icon from "../components/Icon";
import type { Section } from "../lib/types";

const FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
type Day = { m: number; d: number | null; name: string; star: boolean; note: string; verify: boolean; when: string };
const STATIC_FROM_BANKING = ["banking-polity-and-governance", "banking-sports-awards-and-important-days", "banking-static-gk-heritage-culture-and-places", "banking-science-space-defence-and-environment"];

export function ChapterList({ sections, filter }: { sections: Section[]; filter?: string }) {
  const m = useModel();
  const groups = useMemo(() => { const mp = new Map<string, Section[]>(); sections.filter((s) => !filter || (s.title + s.overview + s.group).toLowerCase().includes(filter.toLowerCase())).forEach((s) => mp.set(s.group || "Other", [...(mp.get(s.group || "Other") || []), s])); return [...mp.entries()]; }, [sections, filter]);
  return (
    <div className="space-y-6">{groups.map(([g, list]) => (
      <div key={g}><h3 className="kicker mb-2 font-sans">{g}</h3>
        <ul className="grid gap-2.5 md:grid-cols-2">{list.map((s) => (
          <li key={s.id}><A to={`/section/${s.id}`} className="card keep-border flex h-full flex-col px-3.5 py-3 hover:border-accent">
            <span className="font-serif text-[1rem] font-semibold leading-snug">{s.title}</span>
            <span className="mt-1 line-clamp-2 text-[0.8125rem] text-muted">{s.overview}</span>
            <span className="num mt-2 text-[0.6875rem] text-faint">{s.keyPoints.length} key points · {s.tables.length} tables{s.recallIds.length ? ` · ${s.recallIds.length} recall questions` : ""}</span>
          </A></li>))}</ul></div>))}
      {!groups.length && <p className="text-sm text-muted">No chapter matches “{filter}”.</p>}
      <span className="hidden">{m.sections.length}</span>
    </div>
  );
}

export default function Static() {
  const m = useModel();
  const route = useRoute();
  const tab = (route.query.get("tab") || "chapters") as "chapters" | "days" | "festivals" | "geo";
  const chapters = [...m.sections.filter((s) => s.lib === "static"), ...STATIC_FROM_BANKING.map((id) => m.sectionMap.get(id)!).filter(Boolean)];
  return (
    <div>
      <PageHeader kicker="Static General Awareness" title="Geography, days, festivals and static GK" sub="Static facts that current-affairs questions are built on: map lines and water bodies, the observance calendar, festivals by state, heritage, awards and sports." />
      <Tabs value={tab} onChange={(v) => setQuery("tab", v === "chapters" ? null : v)} tabs={[{ id: "chapters", label: "Chapters", count: chapters.length }, { id: "days", label: "Important days", count: (days as Day[]).length }, { id: "festivals", label: "Festivals by state" }, { id: "geo", label: "Map & latitudes" }]} />
      {tab === "chapters" && <ChapterList sections={chapters} />}
      {tab === "days" && <Days />}
      {tab === "festivals" && <Festivals />}
      {tab === "geo" && <Geo />}
    </div>
  );
}

function Days() {
  const [month, setMonth] = useState(0);
  const [q, setQ] = useState("");
  const [star, setStar] = useState(false);
  const list = (days as Day[]).filter((d) => (!month || d.m === month) && (!star || d.star) && (!q || d.name.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => a.m - b.m || (a.d ?? 99) - (b.d ?? 99));
  const by = FULL.map((n, i) => [i + 1, n, list.filter((d) => d.m === i + 1)] as const).filter((x) => x[2].length);
  return (
    <div>
      <Notice title="About this calendar:">Transcribed from the handwritten “Most Important Days” notes (6 pages). ★ marks days the author circled. “Verify” marks entries whose date or wording is hard to read or that the notes list as newly introduced — check them against an official calendar before using them.</Notice>
      <div className="my-4 flex flex-wrap items-center gap-2">
        <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="min-h-9 rounded-md border border-line-strong bg-surface px-2 text-[0.8125rem]" aria-label="Month"><option value={0}>All months</option>{FULL.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
        <label className="relative min-w-[11rem] flex-1 sm:max-w-xs"><Icon name="search" size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a day" aria-label="Search days" className="min-h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-2 text-[0.8125rem]" /></label>
        <label className="chip min-h-9 cursor-pointer gap-2"><input type="checkbox" checked={star} onChange={(e) => setStar(e.target.checked)} />Circled (high-yield) only</label>
        <span className="num text-xs text-muted">{list.length} days</span>
      </div>
      <div className="grid gap-5 md:grid-cols-2">{by.map(([n, name, ds]) => (
        <section key={n} className="card keep-border overflow-hidden"><h3 className="border-b border-line bg-surface-2 px-3.5 py-2 font-sans text-[0.8125rem] font-semibold uppercase tracking-wide">{name}</h3>
          <ul className="divide-y divide-line">{ds.map((d, i) => <li key={i} className="flex gap-3 px-3.5 py-2 text-[0.875rem]"><span className="num w-14 shrink-0 text-muted">{d.d ? `${d.d} ${name.slice(0, 3)}` : "—"}</span><span className="min-w-0"><b className="font-medium">{d.name}</b>{d.star && <span className="ml-1 text-mid" title="Circled in the notes">★</span>}{d.when && <span className="text-muted"> — {d.when}</span>}{d.note && <span className="block text-xs text-muted">{d.note}</span>}{d.verify && <span className="mt-0.5 block"><Tag>verify</Tag></span>}</span></li>)}</ul></section>))}</div>
      {!list.length && <p className="py-8 text-center text-sm text-muted">No day matches.</p>}
    </div>
  );
}
function Festivals() {
  const m = useModel();
  const f = findTable(m, "static-festivals", "State-wise");
  const g = findTable(m, "static-festivals", "easy to confuse");
  const [q, setQ] = useState("");
  const sec = m.sectionMap.get(f?.s.id || "");
  if (!f || !sec) return null;
  return (
    <div className="space-y-6">
      <ul className="space-y-1.5">{sec.keyPoints.map((k, i) => <li key={i} className="flex gap-2.5 text-[0.9375rem]"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" /><Linked text={k} /></li>)}</ul>
      <div><label className="relative block max-w-sm"><Icon name="search" size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a state or festival" aria-label="Search festivals" className="min-h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-2 text-[0.8125rem]" /></label></div>
      <DataTable headers={f.t.headers} rows={f.t.rows.filter((r) => !q || r.join(" ").toLowerCase().includes(q.toLowerCase()))} caption="Festival → State" source={`Source: ${f.t.sourceNote || "handwritten festivals notes (3 pages)"}`} stackBelow={0} />
      {g && <RawTableView t={g.t} sectionTitle={g.s.title} />}
    </div>
  );
}
function Geo() {
  const m = useModel();
  const lines = findTable(m, "static-latitude", "Five major latitude lines");
  const states = m.sectionMap.get("static-tropic-of-cancer-indian-states-mahi-river-and-indian-standar");
  return (
    <div className="space-y-6">
      <MapView initial="india" showTropic pinIds={["sarnath", "chandigarh", "bhogapuram", "ekta"]} />
      {states && <section><SectionHead title="Tropic of Cancer and Indian Standard Time" /><ul className="space-y-1.5">{states.keyPoints.map((k, i) => <li key={i} className="flex gap-2.5 text-[0.9375rem]"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" /><Linked text={k} /></li>)}</ul>
        <p className="mt-2 text-sm"><A to={`/section/${states.id}`} className="topic-link">Open the full chapter</A></p></section>}
      {lines && <RawTableView t={lines.t} sectionTitle={lines.s.title} />}
      <Notice>Map outlines come from Natural Earth public-domain data at low resolution and are schematic. Place facts come from the supplied notes only.</Notice>
    </div>
  );
}
