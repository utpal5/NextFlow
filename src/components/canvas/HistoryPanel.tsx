"use client";

import { useEffect, useState, useCallback } from "react";
import { X, ChevronDown, ChevronRight, Loader2 } from "lucide-react";

interface NodeRun {
  id: string;
  nodeId: string;
  nodeKind: string;
  status: string;
  inputs: unknown;
  output: unknown;
  error: string | null;
  durationMs: number | null;
}
interface Run {
  id: string;
  status: string;
  scope: string;
  startedAt: string;
  durationMs: number | null;
  nodeRuns: NodeRun[];
}

function fmtDuration(ms: number | null): string {
  if (ms == null) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}
function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function HistoryPanel({
  workflowId,
  refreshKey,
  onClose,
}: {
  workflowId: string;
  refreshKey: number;
  onClose: () => void;
}) {
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/workflows/${workflowId}/runs`);
    if (res.ok) {
      const { runs } = await res.json();
      setRuns(runs);
    } else {
      setRuns([]);
    }
  }, [workflowId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return (
    <div className="nf-history">
      <div className="nf-history__head">
        <span className="nf-history__title">Run History</span>
        <button className="nf-iconbtn" onClick={onClose}><X size={16} /></button>
      </div>

      {runs === null ? (
        <div className="nf-history__loading"><Loader2 size={16} className="nf-spin" /> Loading…</div>
      ) : runs.length === 0 ? (
        <div className="nf-history__empty">No runs yet. Press Run to execute.</div>
      ) : (
        <div className="nf-history__list">
          {runs.map((run) => {
            const open = expanded === run.id;
            return (
              <div key={run.id} className="nf-runrow">
                <button
                  className="nf-runrow__head"
                  onClick={() => setExpanded(open ? null : run.id)}
                >
                  {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  <span className={`nf-badge nf-badge--${run.status}`}>{run.status}</span>
                  <span className="nf-runrow__scope">{run.scope}</span>
                  <span className="nf-runrow__time">{fmtTime(run.startedAt)}</span>
                  <span className="nf-runrow__dur">{fmtDuration(run.durationMs)}</span>
                </button>
                {open && (
                  <div className="nf-runrow__detail">
                    {run.nodeRuns.length === 0 ? (
                      <div className="nf-noderun__empty">No node detail.</div>
                    ) : (
                      run.nodeRuns.map((nr) => (
                        <div key={nr.id} className="nf-noderun">
                          <div className="nf-noderun__head">
                            <span className={`nf-dot2 nf-dot2--${nr.status}`} />
                            <span className="nf-noderun__kind">{nr.nodeKind}</span>
                            <span className="nf-noderun__id">{nr.nodeId}</span>
                            <span className="nf-noderun__dur">{fmtDuration(nr.durationMs)}</span>
                          </div>
                          {nr.error && <div className="nf-noderun__error">{nr.error}</div>}
                          {nr.output != null && (
                            <pre className="nf-noderun__io">
                              {JSON.stringify(nr.output, null, 2).slice(0, 600)}
                            </pre>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
