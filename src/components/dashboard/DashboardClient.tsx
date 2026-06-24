"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Plus, FileText, Pencil, Trash2, Loader2 } from "lucide-react";

interface WorkflowRow {
  id: string;
  name: string;
  updatedAt: string;
  createdAt: string;
  runs: { status: string; startedAt: string }[];
}

function timeAgo(iso: string): string {
  const d = new Date(iso).getTime();
  const s = Math.floor((Date.now() - d) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function DashboardClient() {
  const router = useRouter();
  const [rows, setRows] = useState<WorkflowRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/workflows");
    if (res.ok) {
      const { workflows } = await res.json();
      setRows(workflows);
    } else {
      setRows([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const createWorkflow = async (seedSample = false) => {
    setBusy(true);
    try {
      let graph: unknown = undefined;
      if (seedSample) {
        const mod = await import("@/lib/serialize");
        graph = mod.sampleWorkflowGraph();
      }
      const res = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: seedSample ? "Trial Task Workflow" : "Untitled Workflow",
          graph,
        }),
      });
      if (res.ok) {
        const { workflow } = await res.json();
        router.push(`/workflow/${workflow.id}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const doRename = async (id: string) => {
    const name = renameValue.trim();
    setRenaming(null);
    if (!name) return;
    await fetch(`/api/workflows/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    load();
  };

  const doDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    await fetch(`/api/workflows/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="nf-dash">
      <div className="nf-dash__header">
        <div>
          <h1 className="nf-dash__title">Workflows</h1>
          <p className="nf-dash__sub">Build and run LLM workflows.</p>
        </div>
        <div className="nf-dash__actions">
          <button
            className="nf-dash__newbtn nf-dash__newbtn--ghost"
            onClick={() => createWorkflow(true)}
            disabled={busy}
          >
            Seed sample
          </button>
          <button
            className="nf-dash__newbtn"
            onClick={() => createWorkflow(false)}
            disabled={busy}
          >
            {busy ? <Loader2 size={16} className="nf-spin" /> : <Plus size={16} />}
            Create New Workflow
          </button>
        </div>
      </div>

      {rows === null ? (
        <div className="nf-dash__loading">
          <Loader2 size={20} className="nf-spin" /> Loading…
        </div>
      ) : rows.length === 0 ? (
        <div className="nf-dash__empty">
          <FileText size={40} strokeWidth={1.4} />
          <h3>No workflows yet</h3>
          <p>Create your first workflow to get started.</p>
          <button className="nf-dash__newbtn" onClick={() => createWorkflow(false)} disabled={busy}>
            <Plus size={16} /> Create New Workflow
          </button>
        </div>
      ) : (
        <div className="nf-dash__list">
          {rows.map((w) => {
            const running = w.runs[0]?.status === "running";
            return (
              <div key={w.id} className="nf-card">
                <button
                  className="nf-card__main"
                  onClick={() => router.push(`/workflow/${w.id}`)}
                >
                  <FileText size={18} className="nf-card__icon" />
                  <div className="nf-card__meta">
                    {renaming === w.id ? (
                      <input
                        className="nf-card__renameinput"
                        value={renameValue}
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onBlur={() => doRename(w.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") doRename(w.id);
                          if (e.key === "Escape") setRenaming(null);
                        }}
                      />
                    ) : (
                      <span className="nf-card__name">{w.name}</span>
                    )}
                    <span className="nf-card__time">Edited {timeAgo(w.updatedAt)}</span>
                  </div>
                </button>
                <div className="nf-card__right">
                  {running && <span className="nf-badge nf-badge--running">Running</span>}
                  <button
                    className="nf-iconbtn"
                    title="Rename"
                    onClick={() => {
                      setRenaming(w.id);
                      setRenameValue(w.name);
                    }}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    className="nf-iconbtn nf-iconbtn--danger"
                    title="Delete"
                    onClick={() => doDelete(w.id, w.name)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
