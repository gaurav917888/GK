import { useState } from "react";
import type { Recall } from "../lib/types";
import { A, BookmarkButton, Linked, Tag } from "./ui";
import { useLearner } from "../lib/learner";
import { useModel } from "../lib/useModel";
import Icon from "./Icon";

const CONF: Record<string, string> = { confirmed: "bg-ok-soft text-ok border-ok/30", reported: "bg-lo-soft text-lo border-lo/30", check: "bg-warn-soft text-warn border-warn/40", uncertain: "bg-hi-soft text-hi border-hi/30", corrected: "bg-accent-soft text-accent border-accent/30" };
export function ConfBadge({ c }: { c: string }) { return <span className={`rounded border px-1.5 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wide ${CONF[c] || CONF.reported}`}>{c}</span>; }

export function RecallCard({ r, showSection = true, startOpen = false }: { r: Recall; showSection?: boolean; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const m = useModel();
  const L = useLearner();
  const id = `f:${r.id}`;
  const rev = L.revision[id];
  return (
    <div className="card keep-border overflow-hidden">
      <button className="flex min-h-12 w-full items-start gap-3 px-3.5 py-3 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon name={open ? "chevronUp" : "chevronDown"} size={16} className="mt-1 shrink-0 text-faint" />
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9rem] font-medium leading-snug">{r.q}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">{r.papers.slice(0, 3).map((p, i) => <Tag key={i}>{p.paper}</Tag>)}<ConfBadge c={r.papers[0]?.conf || r.conf || "reported"} />{rev && <span className="text-[0.6875rem] text-ok">revised {rev.count}×</span>}</span>
        </span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-line bg-surface-2/50 px-3.5 py-3 text-[0.875rem]">
          <p><b>Answer: </b>{r.a ? <Linked text={r.a} /> : <span className="text-muted">Not recoverable from the source</span>}</p>
          {r.exp && <p className="leading-relaxed text-muted"><Linked text={r.exp} /></p>}
          {r.angle && <p><b>Exam angle: </b><Linked text={r.angle} /></p>}
          {r.rel && <p className="text-[0.8125rem] text-muted"><b>Related update: </b>{r.rel}</p>}
          <p className="text-[0.6875rem] text-faint">{r.papers.map((p) => `${p.paper} · ${p.label} · ${p.conf}`).join("  |  ")}</p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button className="btn btn-sm" onClick={() => L.markRevised(id)}><Icon name="refresh" size={14} />Mark revised</button>
            <BookmarkButton id={id} />
            {showSection && <A to={`/section/${r.sectionId}`} className="text-xs text-accent underline">{m.sectionMap.get(r.sectionId)?.title}</A>}
          </div>
        </div>
      )}
    </div>
  );
}
