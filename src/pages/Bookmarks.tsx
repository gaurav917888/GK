import { useMemo, useRef, useState } from "react";
import { useModel } from "../lib/useModel";
import { A, BookmarkButton, Empty, NoteBox, Notice, PageHeader, SectionHead, Tabs, Tag } from "../components/ui";
import { useLearner } from "../lib/learner";
import { describeItem } from "../lib/items";
import { collectionsStore, exportUserData, importUserData, usePersisted } from "../lib/storage";
import Icon from "../components/Icon";
import { relTime } from "../lib/learner";

const KINDS: Record<string, string> = { article: "News", topic: "Topics", section: "Chapters", qa: "Questions", scheme: "Schemes" };
export default function Bookmarks() {
  const m = useModel();
  const L = useLearner();
  const [cols, setCols] = usePersisted(collectionsStore);
  const [tab, setTab] = useState<"saved" | "notes" | "backup">("saved");
  const [kind, setKind] = useState("");
  const [col, setCol] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const items = useMemo(() => Object.entries(L.bookmarks).sort((a, b) => b[1].at - a[1].at).map(([id, b]) => ({ id, b, info: describeItem(m, id) })).filter((x) => x.info), [m, L.bookmarks]);
  const shown = items.filter((x) => (!kind || x.info!.kind === kind) && (!col || x.b.collections.includes(col)));
  const notes = Object.entries(L.notes).sort((a, b) => b[1].at - a[1].at).map(([id, n]) => ({ id, n, info: describeItem(m, id) })).filter((x) => x.info);
  const exportNow = () => { const blob = new Blob([JSON.stringify(exportUserData(), null, 2)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `ga-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href); };
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div>
      <PageHeader kicker="Bookmarks" title="Your saved items" sub="Everything here lives only in this browser's local storage — export a backup to move it to another device." />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "saved", label: "Saved", count: items.length }, { id: "notes", label: "Personal notes", count: notes.length }, { id: "backup", label: "Collections & backup" }]} />
      {tab === "saved" && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <button className={`chip min-h-8 ${!kind ? "border-accent bg-accent text-accent-ink" : ""}`} onClick={() => setKind("")}>All</button>
            {Object.entries(KINDS).map(([k, l]) => <button key={k} className={`chip min-h-8 ${kind === k ? "border-accent bg-accent text-accent-ink" : ""}`} onClick={() => setKind(k)}>{l} <span className="num opacity-70">{items.filter((x) => x.info!.kind === k).length}</span></button>)}
            {cols.length > 0 && <select value={col} onChange={(e) => setCol(e.target.value)} className="ml-auto min-h-9 rounded-md border border-line-strong bg-surface px-2 text-[0.8125rem]" aria-label="Collection"><option value="">All collections</option>{cols.map((c) => <option key={c}>{c}</option>)}</select>}
          </div>
          {shown.length ? <ul className="space-y-2">{shown.map(({ id, b, info }) => (
            <li key={id} className="card keep-border pad">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0"><div className="mb-0.5 flex flex-wrap items-center gap-1.5"><Tag>{KINDS[info!.kind]}</Tag>{b.collections.map((c) => <Tag key={c} tone="accent">{c}</Tag>)}<span className="text-xs text-faint">saved {relTime(b.at)}</span></div>
                  <A to={info!.to} className="font-serif text-[1.02rem] font-semibold hover:text-accent hover:underline">{info!.title}</A>{info!.sub && info!.kind !== "qa" && <div className="text-xs text-muted">{info!.sub}</div>}</div>
                <div className="flex items-center gap-1.5"><button className="btn btn-sm" onClick={() => setOpen(open === id ? null : id)}><Icon name="note" size={14} />{L.notes[id] ? "Note" : "Add note"}</button><BookmarkButton id={id} /></div>
              </div>
              {cols.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{cols.map((c) => { const on = b.collections.includes(c); return <button key={c} aria-pressed={on} onClick={() => L.setCollections(id, on ? b.collections.filter((x) => x !== c) : [...b.collections, c])} className={`chip min-h-7 text-[0.6875rem] ${on ? "border-accent bg-accent-soft text-accent" : ""}`}>{on ? "✓ " : "+ "}{c}</button>; })}</div>}
              {open === id && <div className="mt-3"><NoteBox id={id} /></div>}
            </li>))}</ul>
            : <Empty title={items.length ? "Nothing in this view" : "No bookmarks yet"} icon="bookmark">Use the “Save” button on any article, topic, chapter or recall question.</Empty>}
        </>
      )}
      {tab === "notes" && (notes.length ? <ul className="space-y-2.5">{notes.map(({ id, n, info }) => <li key={id} className="card keep-border pad"><A to={info!.to} className="font-serif font-semibold hover:text-accent hover:underline">{info!.title}</A><p className="mt-1 whitespace-pre-wrap text-[0.9rem]">{n.text}</p><p className="mt-1 text-[0.6875rem] text-faint">Edited {relTime(n.at)}</p></li>)}</ul> : <Empty title="No notes yet" icon="note">Add a short note from any article, topic or chapter page.</Empty>)}
      {tab === "backup" && (
        <div className="max-w-2xl space-y-8">
          <section><SectionHead title="Collections" sub="Custom tags to group saved items (for example “RBI policy” or “Last week”)." />
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const v = name.trim(); if (v && !cols.includes(v)) setCols([...cols, v].slice(0, 30)); setName(""); }}>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="New collection name" aria-label="New collection" className="min-h-9 flex-1 rounded-md border border-line-strong bg-surface px-3 text-[0.875rem]" /><button className="btn btn-primary">Add</button></form>
            <ul className="mt-3 flex flex-wrap gap-2">{cols.map((c) => <li key={c} className="chip">{c}<button aria-label={`Delete ${c}`} onClick={() => setCols(cols.filter((x) => x !== c))}><Icon name="x" size={12} /></button></li>)}</ul></section>
          <section><SectionHead title="Backup and restore" />
            <Notice>Backups contain bookmarks, notes, read/revision history, reading progress, collections, imported articles and settings — never passwords or personal details. The original dataset is not part of the file.</Notice>
            <div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-primary" onClick={exportNow}><Icon name="download" size={14} />Export JSON</button><button className="btn" onClick={() => file.current?.click()}><Icon name="upload" size={14} />Import JSON (merge)</button>
              <input ref={file} type="file" accept=".json,application/json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setMsg(importUserData(JSON.parse(await f.text())).message); } catch { setMsg("That file is not valid JSON."); } e.target.value = ""; }} /></div>
            {msg && <p role="status" className="mt-2 text-sm text-ok">{msg}</p>}</section>
        </div>
      )}
    </div>
  );
}
