import { useState } from "react";
import type { ChartSpec } from "../lib/curated";
import { A } from "./ui";
import Icon from "./Icon";

const fmt = (n: number) => (Math.abs(n) >= 1000 ? n.toLocaleString("en-IN") : String(n));
const DEF_COLORS = ["var(--chart-1)", "var(--chart-3)", "var(--chart-4)"];

function Bars({ c }: { c: ChartSpec }) {
  const max = c.max ?? Math.max(...c.data.flatMap((d) => d.values));
  const grouped = c.kind === "grouped";
  return (
    <ul className="space-y-2.5">
      {c.data.map((d, i) => (
        <li key={d.label} className="grid grid-cols-[minmax(6rem,9.5rem)_1fr] items-center gap-x-3 gap-y-1 sm:grid-cols-[11rem_1fr]">
          <span className="text-[0.8125rem] leading-tight">{d.label}{d.flag && <span className="ml-1 rounded bg-warn-soft px-1 text-[0.625rem] font-semibold text-warn">{d.flag}</span>}</span>
          <div className="space-y-1">
            {d.values.map((v, j) => (
              <div key={j} className="flex items-center gap-2">
                <div className="h-4 flex-1 rounded-sm bg-surface-2" role="img" aria-label={`${d.label}${grouped ? ", " + c.series?.[j]?.name : ""}: ${d.display?.[j] ?? fmt(v)} ${c.unit}`}>
                  <div className="bar-grow h-full rounded-sm" style={{ width: `${Math.max(1.5, (v / max) * 100)}%`, background: d.flag ? `repeating-linear-gradient(45deg, var(--chart-1) 0 5px, var(--chart-2) 5px 10px)` : DEF_COLORS[grouped ? j : 0], animationDelay: `${i * 40}ms` }} />
                </div>
                <span className="num w-24 shrink-0 text-right text-xs">{d.display?.[j] ?? fmt(v)}</span>
              </div>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
function Stacked({ c }: { c: ChartSpec }) {
  return (
    <ul className="space-y-3">
      {c.data.map((d) => {
        const total = d.values.reduce((a, b) => a + b, 0);
        return (
          <li key={d.label}>
            <div className="mb-1 flex items-baseline justify-between text-[0.8125rem]"><span>{d.label}</span><span className="num font-semibold">{total} {c.unit}</span></div>
            <div className="flex h-6 overflow-hidden rounded-sm bg-surface-2" role="img" aria-label={`${d.label}: ${c.series!.map((s, j) => `${d.values[j]} ${s.name}`).join(", ")}`}>
              {d.values.map((v, j) => v > 0 && <div key={j} className="flex items-center justify-center text-[0.6875rem] font-semibold" style={{ width: `${(v / total) * 100}%`, background: c.series![j].color, color: j === 0 ? "#1b1405" : "var(--ink)" }}>{v}</div>)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
function Line({ c }: { c: ChartSpec }) {
  const vals = c.data.map((d) => d.values[0]);
  const lo = Math.min(...vals) - 1, hi = Math.max(...vals) + 1;
  const W = 420, H = 190, px = 36, py = 24;
  const x = (i: number) => px + (i * (W - px * 2)) / Math.max(1, c.data.length - 1);
  const y = (v: number) => H - py - ((v - lo) / (hi - lo)) * (H - py * 2);
  const path = c.data.map((d, i) => `${i ? "L" : "M"}${x(i)} ${y(d.values[0])}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={c.title + ": " + c.data.map((d) => `${d.label} ${d.values[0]}`).join(", ")}>
      {[0, 1, 2, 3].map((g) => { const v = lo + ((hi - lo) * g) / 3; return <g key={g}><line x1={px} x2={W - px} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={px - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="var(--faint)" className="num">{Math.round(v)}</text></g>; })}
      <path d={path} fill="none" stroke="var(--chart-1)" strokeWidth="2.2" strokeLinejoin="round" />
      {c.data.map((d, i) => (
        <g key={d.label}><circle cx={x(i)} cy={y(d.values[0])} r="4.5" fill="var(--surface)" stroke="var(--chart-1)" strokeWidth="2" />
          <text x={x(i)} y={y(d.values[0]) - 10} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ink)" className="num">{d.values[0]}</text>
          <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="10.5" fill="var(--muted)">{d.label}</text></g>
      ))}
    </svg>
  );
}
function Split({ c }: { c: ChartSpec }) {
  const total = c.data.reduce((a, d) => a + d.values[0], 0);
  return (
    <div>
      <div className="flex h-9 overflow-hidden rounded-sm" role="img" aria-label={c.data.map((d) => `${d.label} ${d.values[0]}`).join(", ")}>
        {c.data.map((d, i) => <div key={d.label} className="flex items-center justify-center text-xs font-semibold" style={{ width: `${(d.values[0] / total) * 100}%`, background: i === 0 ? "var(--chart-1)" : "var(--chart-3)", color: i === 0 ? "var(--accent-ink)" : "var(--ink)" }}>{Math.round((d.values[0] / total) * 1000) / 10}%</div>)}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem]">
        {c.data.map((d, i) => <span key={d.label} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: i === 0 ? "var(--chart-1)" : "var(--chart-3)" }} />{d.label}: <b className="num">{d.values[0]}</b> {c.unit}{d.flag ? ` (${d.flag})` : ""}</span>)}
      </div>
    </div>
  );
}

export function Chart({ spec, compact, hideSource }: { spec: ChartSpec; compact?: boolean; hideSource?: boolean }) {
  const [table, setTable] = useState(false);
  return (
    <figure className={`card ${compact ? "pad" : "p-4"} keep-border`}>
      <figcaption className="mb-3">
        <div className="text-[0.9rem] font-semibold leading-snug">{spec.title}</div>
        <div className="text-xs text-muted">Unit: {spec.unit}</div>
      </figcaption>
      {spec.kind === "stacked" && <Legend items={spec.series!.map((s) => ({ name: s.name, color: s.color! }))} />}
      {spec.kind === "grouped" && <Legend items={spec.series!.map((s, i) => ({ name: s.name, color: DEF_COLORS[i] }))} />}
      {table ? (
        <div className="table-wrap"><table className="ga-table"><thead><tr><th>Item</th>{(spec.series ? spec.series.map((s) => s.name) : [spec.unit]).map((n) => <th key={n}>{n}</th>)}</tr></thead>
          <tbody>{spec.data.map((d) => <tr key={d.label}><td>{d.label}</td>{d.values.map((v, j) => <td key={j} className="num">{d.display?.[j] ?? fmt(v)}</td>)}</tr>)}</tbody></table></div>
      ) : spec.kind === "stacked" ? <Stacked c={spec} /> : spec.kind === "line" ? <Line c={spec} /> : spec.kind === "split" ? <Split c={spec} /> : <Bars c={spec} />}
      {spec.note && <p className="mt-2 text-xs text-muted">{spec.note}</p>}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-[0.6875rem] text-faint">
        {!hideSource && <span className="min-w-0 flex-1">Source: {spec.source}{spec.sectionId && <> · <A to={`/section/${spec.sectionId}`} className="underline">open chapter</A></>}</span>}
        <button className="inline-flex items-center gap-1 text-muted underline" onClick={() => setTable(!table)}><Icon name="listCheck" size={12} />{table ? "Show chart" : "Show data table"}</button>
      </div>
    </figure>
  );
}
function Legend({ items }: { items: { name: string; color: string }[] }) {
  return <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">{items.map((i) => <span key={i.name} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: i.color }} />{i.name}</span>)}</div>;
}
