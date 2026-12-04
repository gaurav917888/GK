import { useMemo, useRef, useState } from "react";
import { useModel } from "../lib/useModel";
import { A, DataTable, Empty, Notice, PageHeader, PriorityBadge, SectionHead, Stat, Tabs, Tag } from "../components/ui";
import { cmsStore, exportUserData, importUserData, topicRequestsStore, usePersisted, type ImportRow } from "../lib/storage";
import { CATEGORIES } from "../lib/curated";
import { analyse, parseCSV, rowsFromJSON, rowsFromTable, TEMPLATE_CSV } from "../lib/importer";
import type { Priority } from "../lib/types";
import { setQuery, useRoute } from "../lib/router";
import Icon from "../components/Icon";
import { fmtDate } from "../lib/content";

type Tab = "audit" | "import" | "review" | "classify" | "requests";
export default function Manage() {
  const route = useRoute();
  const tab = (route.query.get("tab") || "audit") as Tab;
  const [cms] = usePersisted(cmsStore);
  const pending = cms.imports.filter((i) => i.status === "pending").length;
  return (
    <div>
      <PageHeader kicker="Content Manager" title="Import, review and correct content" sub="A manual, transparent workflow. Nothing is processed by AI or fetched from the internet: files are parsed in your browser, suggestions come from simple keyword rules, and you approve every item." />
      <Tabs value={tab} onChange={(v) => setQuery("tab", v === "audit" ? null : v)} tabs={[{ id: "audit", label: "Dataset audit" }, { id: "import", label: "Import" }, { id: "review", label: "Review queue", count: pending }, { id: "classify", label: "Correct existing" }, { id: "requests", label: "Topic requests" }]} />
      {tab === "audit" && <Audit />}{tab === "import" && <Import />}{tab === "review" && <Review />}{tab === "classify" && <Classify />}{tab === "requests" && <Requests />}
    </div>
  );
}

function Audit() {
  const m = useModel();
  const flagged = m.articles.filter((a) => a.status === "recheck");
  const monthOnly = m.articles.filter((a) => !a.iso);
  const merged = m.articles.reduce((n, a) => n + a.extras.length, 0);
  const rows: string[][] = [
    ["Existing project assets", "The workspace held only a blank React + Vite + Tailwind starter (no pages, components, data or design system), so there was nothing to reuse or remove. The design system in this app is new."],
    ["Supplied notes (6 text files)", `${m.sections.length} chapters: government schemes, banking, insurance, static geography, monthly current affairs, lecture notes. Original text is kept untouched in /source-notes.`],
    ["Lecture transcripts (3)", "Three Hindi YouTube transcripts. Their key facts were already distilled into the lecture-notes file (Parts 1A–3C); numbers spot-checked against the transcripts (for example the NSAP outlay 53,428 appears in the transcript)."],
    ["Handwritten PDFs (4)", "Question-recall pages, “Most Important Days” and “Festivals” are scanned images with no text layer. Festivals and recall questions came from the notes file; the days calendar was transcribed page-by-page here (see Static GA → Important days)."],
    ["News articles", `${m.articles.filter((a) => a.origin === "dataset").length} dated updates from the notes (Jun–Oct 2026); ${merged} repeat entries across chapters were merged into them, keeping every explanation. Plus ${m.articles.filter((a) => a.origin === "pib").length} official PIB press releases (Nov–Dec 2026) read from pib.gov.in on ${m.meta.pibFetchedOn || "the fetch date"}.`],
    ["Recall questions", `${m.recall.length} unique questions (296 listed in the files; repeated question + answer pairs merged and every paper label kept).`],
    ["Scheme cards", `${m.schemes.length} unique schemes (duplicates repeated in the insurance chapter removed).`],
    ["Tables", `${m.sections.reduce((n, s) => n + s.tables.length, 0)} tables kept as structured data.`],
    ["Needs recheck", `${flagged.length} articles are flagged in the notes themselves (recheck / recalled from memory).`],
    ["Month-level only", `${monthOnly.length} articles give only a month, not a day.`],
    ["Not available in the data", "Publication dates and per-item verification dates; a reference list for the [R#] source tags; photographs; exact exam syllabi. These are shown as “not supplied”, never guessed."],
    ["Priority", "Rule-based estimate (category, figures, confirmation tags, topic weight). Correct it under “Correct existing”."],
  ];
  return (
    <div className="space-y-6">
      <div className="card keep-border grid grid-cols-2 gap-4 p-4 sm:grid-cols-4"><Stat label="Chapters" value={m.sections.length} /><Stat label="Articles" value={m.articles.length} /><Stat label="Topic pages" value={m.topics.filter((t) => t.hasPage).length} /><Stat label="Text chunks indexed" value={m.chunks.length} /></div>
      <DataTable stackBelow={0} headers={["Area", "Audit finding"]} rows={rows} caption="Phase 1 asset audit" />
      <Notice tone="ok" title="Original data is preserved.">The bundled dataset is read-only. Imports, classification fixes and topic links are stored as a separate layer in this browser (local storage) and can be exported or removed without touching the originals.</Notice>
    </div>
  );
}

function Import() {
  const m = useModel();
  const [cms, setCms] = usePersisted(cmsStore);
  const [msg, setMsg] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);
  const [paste, setPaste] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const backup = useRef<HTMLInputElement>(null);
  const stage = (raw: ReturnType<typeof rowsFromJSON>, label: string) => {
    const { rows, skipped } = analyse(m, raw, label, cms.imports);
    if (!rows.length) { setMsg({ tone: "warn", text: `No usable rows found. Every row needs at least a title.${skipped ? ` (${skipped} rows had no title.)` : ""}` }); return; }
    setCms({ ...cms, imports: [...cms.imports, ...rows] });
    setMsg({ tone: "ok", text: `${rows.length} rows staged for review (${rows.filter((r) => r.dupOf).length} flagged as possible duplicates${skipped ? `, ${skipped} skipped without a title` : ""}). Open the Review queue.` });
  };
  const onFile = async (f: File) => {
    const name = f.name.toLowerCase();
    if (/\.(xlsx|xls|docx|doc|pdf|odt|ods)$/.test(name)) { setMsg({ tone: "warn", text: `“${f.name}” can't be read in the browser. Export it as CSV (spreadsheets) or copy the text into a CSV/JSON file, then import again. Automatic extraction from PDFs and documents is not available in this build.` }); return; }
    const text = await f.text();
    try { stage(name.endsWith(".json") ? rowsFromJSON(JSON.parse(text)) : rowsFromTable(parseCSV(text)), f.name); }
    catch { setMsg({ tone: "warn", text: "The file could not be parsed. Check that it is valid CSV or JSON." }); }
  };
  const download = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([TEMPLATE_CSV], { type: "text/csv" })); a.download = "ga-import-template.csv"; a.click(); URL.revokeObjectURL(a.href); };
  return (
    <div className="max-w-3xl space-y-8">
      <section><SectionHead title="1. Add data" sub="Accepted: CSV, TSV and JSON (an array, or an object with an “articles” array)." />
        <div className="flex flex-wrap gap-2"><button className="btn btn-primary" onClick={() => file.current?.click()}><Icon name="upload" size={14} />Choose CSV / JSON file</button><button className="btn" onClick={download}><Icon name="download" size={14} />Download CSV template</button>
          <input ref={file} type="file" accept=".csv,.tsv,.json,.txt,.xlsx,.xls,.docx,.pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} /></div>
        <details className="mt-3"><summary className="cursor-pointer text-sm text-accent">Or paste CSV text</summary>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={6} placeholder={TEMPLATE_CSV} className="mt-2 w-full rounded-md border border-line-strong bg-surface p-2 font-mono text-xs" aria-label="Paste CSV" />
          <button className="btn btn-sm mt-1" disabled={!paste.trim()} onClick={() => { stage(rowsFromTable(parseCSV(paste)), "pasted text"); setPaste(""); }}>Stage pasted rows</button></details>
        {msg && <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}</section>
      <section><SectionHead title="What happens next" />
        <ol className="list-decimal space-y-1.5 pl-5 text-[0.9rem]">
          <li>Each row is parsed and dates are normalised (ISO, dd/mm/yyyy, “8 Jun 2026”).</li><li>Possible duplicates are flagged by title similarity against existing and staged items — nothing is deleted.</li>
          <li>A category and priority are <b>suggested by keyword rules</b> (not AI); entities are matched to existing topic pages by alias.</li>
          <li>You review, correct and approve. Approved items appear in Daily/Monthly Current Affairs, topic pages, search and filters, marked “Imported”.</li><li>Figures and dates are extracted by pattern; you should confirm them against the original source.</li></ol></section>
      <section><SectionHead title="Backup of this layer" sub="Imports and corrections live in this browser only." />
        <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(exportUserData(), null, 2)], { type: "application/json" })); a.download = "ga-backup.json"; a.click(); }}><Icon name="download" size={14} />Export all user data</button>
          <button className="btn" onClick={() => backup.current?.click()}><Icon name="upload" size={14} />Restore from backup</button>
          <input ref={backup} type="file" accept=".json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setMsg({ tone: "ok", text: importUserData(JSON.parse(await f.text())).message }); } catch { setMsg({ tone: "warn", text: "Invalid backup file." }); } e.target.value = ""; }} /></div></section>
    </div>
  );
}

function Review() {
  const m = useModel();
  const [cms, setCms] = usePersisted(cmsStore);
  const [view, setView] = useState<"pending" | "approved" | "rejected">("pending");
  const list = cms.imports.filter((i) => i.status === view);
  const upd = (id: string, patch: Partial<ImportRow>) => setCms({ ...cms, imports: cms.imports.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  const del = (id: string) => setCms({ ...cms, imports: cms.imports.filter((i) => i.id !== id) });
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">{(["pending", "approved", "rejected"] as const).map((v) => <button key={v} className={`chip min-h-8 ${view === v ? "border-accent bg-accent text-accent-ink" : ""}`} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)} <span className="num opacity-70">{cms.imports.filter((i) => i.status === v).length}</span></button>)}
        {view === "pending" && list.length > 0 && <button className="btn btn-sm ml-auto" onClick={() => setCms({ ...cms, imports: cms.imports.map((i) => (i.status === "pending" && !i.dupOf ? { ...i, status: "approved" } : i)) })}>Approve all non-duplicates</button>}</div>
      {!list.length && <Empty title={`No ${view} items`} icon="database">{view === "pending" ? "Import a file to see its rows here for review." : ""}</Empty>}
      <ul className="space-y-3">{list.map((r) => (
        <li key={r.id} className="card keep-border pad space-y-3">
          {r.dupOf && <Notice tone="warn" title="Possible duplicate">of {m.articleMap.get(r.dupOf) ? <A to={`/article/${r.dupOf}`} className="topic-link">{m.articleMap.get(r.dupOf)!.title}</A> : "another staged item"}. Reject it, or approve if it adds new information.</Notice>}
          <div className="grid gap-2 sm:grid-cols-[1fr_9rem]"><label className="text-xs font-semibold text-muted">Headline<input value={r.title} onChange={(e) => upd(r.id, { title: e.target.value })} className="mt-0.5 min-h-9 w-full rounded-md border border-line-strong bg-surface px-2 text-sm font-normal text-ink" /></label>
            <label className="text-xs font-semibold text-muted">Event date<input type="date" value={r.date} onChange={(e) => upd(r.id, { date: e.target.value })} className="mt-0.5 min-h-9 w-full rounded-md border border-line-strong bg-surface px-2 text-sm font-normal text-ink" /></label></div>
          <label className="block text-xs font-semibold text-muted">Summary<textarea value={r.body} onChange={(e) => upd(r.id, { body: e.target.value })} rows={3} className="mt-0.5 w-full rounded-md border border-line-strong bg-surface px-2 py-1.5 text-sm font-normal text-ink" /></label>
          <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs font-semibold text-muted">Category<select value={r.category} onChange={(e) => upd(r.id, { category: e.target.value })} className="mt-0.5 min-h-9 w-full rounded-md border border-line-strong bg-surface px-2 text-sm font-normal text-ink">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="text-xs font-semibold text-muted">Priority<select value={r.priority} onChange={(e) => upd(r.id, { priority: e.target.value as Priority })} className="mt-0.5 min-h-9 w-full rounded-md border border-line-strong bg-surface px-2 text-sm font-normal text-ink"><option value="high">High — Must Study</option><option value="medium">Medium — Important</option><option value="low">Low — Additional Reading</option></select></label></div>
          <fieldset><legend className="mb-1 text-xs font-semibold text-muted">Topic links ({r.topics.length} proposed — untick to reject, add more below)</legend>
            <div className="flex flex-wrap gap-1.5">{r.topics.map((t) => <button key={t} className="chip min-h-8 border-accent bg-accent-soft text-accent" onClick={() => upd(r.id, { topics: r.topics.filter((x) => x !== t) })} title="Remove link">✓ {m.topicMap.get(t)?.name}<Icon name="x" size={11} /></button>)}
              <select value="" onChange={(e) => e.target.value && upd(r.id, { topics: [...r.topics, e.target.value] })} className="min-h-8 rounded-full border border-line-strong bg-surface px-2 text-xs" aria-label="Add topic link"><option value="">+ add topic…</option>{m.topics.filter((t) => t.hasPage && !r.topics.includes(t.id)).sort((a, b) => a.name.localeCompare(b.name)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div></fieldset>
          <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs font-semibold text-muted">Source<input value={r.source} onChange={(e) => upd(r.id, { source: e.target.value })} className="mt-0.5 min-h-9 w-full rounded-md border border-line-strong bg-surface px-2 text-sm font-normal text-ink" /></label><label className="text-xs font-semibold text-muted">URL<input value={r.url} onChange={(e) => upd(r.id, { url: e.target.value })} className="mt-0.5 min-h-9 w-full rounded-md border border-line-strong bg-surface px-2 text-sm font-normal text-ink" /></label></div>
          <div className="flex flex-wrap items-center gap-2">
            {r.status !== "approved" && <button className="btn btn-primary btn-sm" onClick={() => upd(r.id, { status: "approved" })}><Icon name="check" size={14} />Approve</button>}
            {r.status !== "rejected" && <button className="btn btn-sm" onClick={() => upd(r.id, { status: "rejected" })}>Reject</button>}
            {r.status !== "pending" && <button className="btn btn-sm" onClick={() => upd(r.id, { status: "pending" })}>Back to queue</button>}
            {r.status === "approved" && <A to={`/article/imp-${r.id}`} className="btn btn-sm">Open article</A>}
            <button className="btn btn-ghost btn-sm ml-auto text-hi" onClick={() => { if (confirm("Permanently remove this imported row?")) del(r.id); }}><Icon name="trash" size={14} />Delete row</button>
            <span className="w-full text-[0.6875rem] text-faint">Batch: {r.batch} · {fmtDate(r.date) || "no date"}</span>
          </div>
        </li>))}</ul>
    </div>
  );
}

function Classify() {
  const m = useModel();
  const [cms, setCms] = usePersisted(cmsStore);
  const [id, setId] = useState("");
  const a = m.articleMap.get(id);
  const ov = cms.overrides[id] || {};
  const set = (patch: Partial<NonNullable<typeof ov>>) => setCms({ ...cms, overrides: { ...cms.overrides, [id]: { ...ov, ...patch } } });
  const clear = () => { const o = { ...cms.overrides }; delete o[id]; setCms({ ...cms, overrides: o }); };
  const dataset = m.articles.filter((x) => x.origin !== "import");
  const edited = Object.keys(cms.overrides);
  return (
    <div className="max-w-3xl space-y-6">
      <Notice>Corrections are stored as an overlay. The original classification stays in the dataset; “Reset” restores it.</Notice>
      <label className="block text-xs font-semibold text-muted">Choose an article<select value={id} onChange={(e) => setId(e.target.value)} className="mt-1 min-h-10 w-full rounded-md border border-line-strong bg-surface px-2 text-sm font-normal text-ink"><option value="">Select…</option>{dataset.map((x) => <option key={x.id} value={x.id}>{(x.iso ? fmtDate(x.iso) : x.monthLabel) + " — " + x.title}</option>)}</select></label>
      {a && (
        <div className="card keep-border pad space-y-3">
          <A to={`/article/${a.id}`} className="font-serif font-semibold topic-link">{a.title}</A>
          <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs font-semibold text-muted">Category<select value={ov.category ?? a.category} onChange={(e) => set({ category: e.target.value })} className="mt-0.5 min-h-9 w-full rounded-md border border-line-strong bg-surface px-2 text-sm font-normal text-ink">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="text-xs font-semibold text-muted">Priority<select value={ov.priority ?? a.priority} onChange={(e) => set({ priority: e.target.value as Priority })} className="mt-0.5 min-h-9 w-full rounded-md border border-line-strong bg-surface px-2 text-sm font-normal text-ink"><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label></div>
          <fieldset><legend className="mb-1 text-xs font-semibold text-muted">Topic links (approve or remove)</legend><div className="flex flex-wrap gap-1.5">
            {a.topicIds.map((t) => <button key={t} className="chip min-h-8 border-accent bg-accent-soft text-accent" onClick={() => set({ removeTopics: [...(ov.removeTopics || []), t], addTopics: (ov.addTopics || []).filter((x) => x !== t) })}>✓ {m.topicMap.get(t)?.name}<Icon name="x" size={11} /></button>)}
            {(ov.removeTopics || []).map((t) => <button key={t} className="chip min-h-8 line-through opacity-70" onClick={() => set({ removeTopics: (ov.removeTopics || []).filter((x) => x !== t) })}>{m.topicMap.get(t)?.name} (undo)</button>)}
            <select value="" onChange={(e) => e.target.value && set({ addTopics: [...(ov.addTopics || []), e.target.value], removeTopics: (ov.removeTopics || []).filter((x) => x !== e.target.value) })} className="min-h-8 rounded-full border border-line-strong bg-surface px-2 text-xs" aria-label="Add topic link"><option value="">+ add topic…</option>{m.topics.filter((t) => t.hasPage && !a.topicIds.includes(t.id)).sort((x, y) => x.name.localeCompare(y.name)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div></fieldset>
          <button className="btn btn-sm" onClick={clear}>Reset to original classification</button>
        </div>
      )}
      {edited.length > 0 && <section><SectionHead title={`${edited.length} corrected article${edited.length > 1 ? "s" : ""}`} /><ul className="list-disc pl-5 text-sm">{edited.map((e) => <li key={e}>{m.articleMap.get(e)?.title || e}</li>)}</ul></section>}
    </div>
  );
}
function Requests() {
  const [reqs, setReqs] = usePersisted(topicRequestsStore);
  return reqs.length ? <ul className="max-w-xl divide-y divide-line rounded-lg border border-line bg-surface">{reqs.map((r) => <li key={r.term} className="flex items-center justify-between px-3.5 py-2.5 text-sm"><span>{r.term}</span><div className="flex items-center gap-3"><A to={`/search?q=${encodeURIComponent(r.term)}`} className="text-xs text-accent underline">search</A><button className="text-xs text-faint underline" onClick={() => setReqs(reqs.filter((x) => x.term !== r.term))}>remove</button></div></li>)}</ul> : <Empty title="No topic-page requests" icon="network">When a search finds no topic page you can request one; the request list is kept here so you know what to add next.</Empty>;
}
