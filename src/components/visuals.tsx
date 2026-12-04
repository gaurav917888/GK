import { useMemo, useState } from "react";
import { INDIA_PATH, WORLD_PATH } from "../data/worldPath";
import { PINS, type FlowSpec } from "../lib/curated";
import { A } from "./ui";
import { fmtDate } from "../lib/content";
import type { Topic } from "../lib/types";
import { useModel } from "../lib/useModel";
import Icon from "./Icon";

// ---------------- map ----------------
const px = (lon: number) => ((lon + 180) / 360) * 1000;
const py = (lat: number) => ((84 - lat) / 142) * 500;
export function MapView({ initial = "india", pinIds, showTropic }: { initial?: "world" | "india"; pinIds?: string[]; showTropic?: boolean }) {
  const [region, setRegion] = useState(initial);
  const [sel, setSel] = useState<string | null>(null);
  const pins = PINS.filter((p) => (pinIds ? pinIds.includes(p.id) : true) && (p.region === region || p.region === "both"));
  const vb = region === "india" ? "684 160 90 114" : "0 0 1000 500";
  const r = region === "india" ? 1.7 : 5;
  const selected = PINS.find((p) => p.id === sel);
  const m = useModel();
  return (
    <figure className="card keep-border p-3 sm:p-4">
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div><div className="text-[0.9rem] font-semibold">Where it happened: map of places in the notes</div><div className="text-xs text-muted">Tap a pin for the fact attached to that place.</div></div>
        <div className="inline-flex overflow-hidden rounded-md border border-line-strong text-xs" role="radiogroup" aria-label="Map region">
          {(["india", "world"] as const).map((x) => <button key={x} role="radio" aria-checked={region === x} onClick={() => { setRegion(x); setSel(null); }} className={`min-h-8 px-3 font-medium ${region === x ? "bg-accent text-accent-ink" : "hover:bg-surface-2"}`}>{x === "india" ? "India" : "World"}</button>)}
        </div>
      </figcaption>
      <div className="overflow-hidden rounded-md bg-surface-2" style={{ aspectRatio: region === "india" ? "90 / 114" : "2 / 1", maxHeight: region === "india" ? 460 : undefined, margin: "0 auto" }}>
        <svg viewBox={vb} className="h-full w-full" role="img" aria-label={`Map with ${pins.length} locations from the notes`}>
          <path d={WORLD_PATH} fill="var(--map-land)" stroke="var(--map-line)" strokeWidth={region === "india" ? 0.25 : 0.5} />
          <path d={INDIA_PATH} fill="color-mix(in srgb, var(--accent) 18%, var(--map-land))" stroke="var(--accent)" strokeWidth={region === "india" ? 0.3 : 0.6} />
          {showTropic && <g><line x1={region === "india" ? 684 : 0} x2={region === "india" ? 774 : 1000} y1={py(23.5)} y2={py(23.5)} stroke="var(--chart-4)" strokeWidth={region === "india" ? 0.25 : 0.8} strokeDasharray={region === "india" ? "1.2 0.8" : "6 4"} />
            <text x={region === "india" ? 686 : 6} y={py(23.5) - (region === "india" ? 0.8 : 3)} fontSize={region === "india" ? 2.6 : 9} fill="var(--chart-4)" fontWeight="600">Tropic of Cancer 23.5°N</text></g>}
          {region === "world" && <g><line x1="0" x2="1000" y1={py(0)} y2={py(0)} stroke="var(--faint)" strokeWidth="0.6" strokeDasharray="3 4" /><text x="6" y={py(0) - 3} fontSize="9" fill="var(--faint)">Equator</text></g>}
          {pins.map((p) => (
            <g key={p.id} onClick={() => setSel(p.id)} style={{ cursor: "pointer" }} role="button" tabIndex={0} aria-label={p.label} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setSel(p.id)}>
              <circle cx={px(p.lon)} cy={py(p.lat)} r={r * 2.6} fill="transparent" />
              <circle cx={px(p.lon)} cy={py(p.lat)} r={sel === p.id ? r * 1.5 : r} fill={sel === p.id ? "var(--hi)" : "var(--accent)"} stroke="var(--surface)" strokeWidth={r * 0.35} />
              {region === "india" && <text x={px(p.lon) + r * 1.6} y={py(p.lat) + r * 0.6} fontSize="2.3" fill="var(--ink)" paintOrder="stroke" stroke="var(--surface-2)" strokeWidth="0.5">{p.label.split(",")[0]}</text>}
            </g>
          ))}
        </svg>
      </div>
      <div className="mt-2 min-h-[3.25rem] rounded-md border border-line bg-surface px-3 py-2 text-[0.8125rem]" aria-live="polite">
        {selected ? <><b>{selected.label}</b> — {selected.fact}{selected.topic && m.topicMap.get(selected.topic) && <> <A to={`/topic/${selected.topic}`} className="topic-link">Open {m.topicMap.get(selected.topic)!.name}</A></>}</> : <span className="text-muted">Select a pin. Coordinates are public geography; every fact shown comes from the supplied notes.</span>}
      </div>
    </figure>
  );
}

// ---------------- flow ----------------
export function Flow({ f }: { f: FlowSpec }) {
  const m = useModel();
  return (
    <figure className="card keep-border p-4">
      <figcaption className="mb-3 text-[0.9rem] font-semibold">{f.title}</figcaption>
      <ol className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-stretch">
        {f.steps.map((s, i) => {
          const inner = <><div className="text-[0.8125rem] font-semibold leading-tight">{s.label}</div>{s.sub && <div className="mt-0.5 text-[0.6875rem] leading-snug text-muted">{s.sub}</div>}</>;
          const cls = "min-w-[7.5rem] flex-1 rounded-md border border-line-strong bg-surface-2 px-3 py-2";
          return (
            <li key={i} className="flex items-center gap-1.5 sm:flex-1 sm:basis-[8rem]">
              {s.topic && m.topicMap.get(s.topic)?.hasPage ? <A to={`/topic/${s.topic}`} className={`${cls} hover:border-accent`}>{inner}</A> : <div className={cls}>{inner}</div>}
              {i < f.steps.length - 1 && <Icon name="arrowRight" size={16} className="shrink-0 rotate-90 text-faint sm:rotate-0" />}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-[0.6875rem] text-faint">Source: {f.source}</p>
    </figure>
  );
}

// ---------------- timeline ----------------
export interface TLItem { key: string; date: string; sortKey: string; title: ReactNodeLike; sub?: string; to?: string; tone?: "hi" | "mid" | "lo" }
type ReactNodeLike = string;
export function Timeline({ items, max = 12, dense }: { items: TLItem[]; max?: number; dense?: boolean }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, max);
  return (
    <div>
      <ol className="relative ml-2 border-l border-line-strong">
        {shown.map((it) => (
          <li key={it.key} className={`relative pl-4 ${dense ? "pb-2" : "pb-3.5"}`}>
            <span className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface ${it.tone === "hi" ? "bg-hi" : it.tone === "mid" ? "bg-mid" : "bg-accent"}`} />
            <div className="num text-[0.6875rem] font-medium text-muted">{it.date}</div>
            <div className="text-[0.875rem] leading-snug">{it.to ? <A to={it.to} className="font-medium hover:text-accent hover:underline">{it.title}</A> : <span className="font-medium">{it.title}</span>}</div>
            {it.sub && <div className="text-xs text-muted">{it.sub}</div>}
          </li>
        ))}
      </ol>
      {items.length > max && <button className="btn btn-sm ml-4" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${items.length}`}</button>}
    </div>
  );
}
export const dateOf = (iso: string | null, label: string) => (iso ? fmtDate(iso) : label);

// ---------------- topic graph ----------------
export function TopicGraph({ topic, size = 320 }: { topic: Topic; size?: number }) {
  const m = useModel();
  const rel = topic.related.map((r) => m.topicMap.get(r.id)).filter((t): t is Topic => !!t && t.hasPage).slice(0, 8);
  const cx = size / 2, cy = size / 2, R = size / 2 - 52;
  const pos = useMemo(() => rel.map((_, i) => { const a = (i / Math.max(rel.length, 1)) * Math.PI * 2 - Math.PI / 2; return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R }; }), [rel.length, cx, cy, R]);
  if (!rel.length) return null;
  return (
    <figure className="card keep-border p-3">
      <figcaption className="mb-1 text-[0.9rem] font-semibold">Relationship map</figcaption>
      <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto w-full max-w-[26rem]" role="group" aria-label={`Topics connected to ${topic.name}`}>
        {pos.map((p, i) => <line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="var(--line-strong)" strokeWidth="1.2" />)}
        <circle cx={cx} cy={cy} r="30" fill="var(--accent)" />
        <text x={cx} y={cy + 3} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--accent-ink)">{short(topic.name)}</text>
        {rel.map((t, i) => (
          <a key={t.id} href={`#/topic/${t.id}`}>
            <circle cx={pos[i].x} cy={pos[i].y} r="22" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.3" />
            <text x={pos[i].x} y={pos[i].y + 3} textAnchor="middle" fontSize="8" fill="var(--ink)">{short(t.name, 12)}</text>
            <title>{t.name}</title>
          </a>
        ))}
      </svg>
    </figure>
  );
}
function short(n: string, k = 10) { const s = n.replace(/\(.*?\)/g, "").split(/[,&]/)[0].trim(); return s.length > k + 4 ? s.slice(0, k) + "…" : s; }
