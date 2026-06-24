"use client";

import { memo } from "react";
import { Position, useStore, type NodeProps, type Node } from "@xyflow/react";
import { ChevronRight, ChevronDown, Maximize2 } from "lucide-react";
import { NodeShell, HandleRow } from "./NodeShell";
import { GEMINI_INPUTS } from "@/lib/ports";
import type { GeminiData, GeminiModel, NodeMeta } from "@/types/workflow";

type Data = GeminiData & NodeMeta & Record<string, unknown> & {
  onChange?: (next: GeminiData) => void;
  onRun?: () => void;
};

const MODELS: { value: GeminiModel; label: string }[] = [
  { value: "gemini-3.1-pro", label: "Gemini 3.1 Pro" },
  { value: "gemini-3.1-flash", label: "Gemini 3.1 Flash" },
  { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
  { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
];

function GeminiNodeImpl({ id, data, selected }: NodeProps<Node<Data>>) {
  const connectedHandles = useStore((s) =>
    new Set(
      s.edges
        .filter((e) => e.target === id)
        .map((e) => e.targetHandle ?? ""),
    ),
  );

  const patch = (p: Partial<GeminiData>) => data.onChange?.({ ...data, ...p });

  return (
    <NodeShell
      title={data.label}
      status={data.status}
      selected={selected}
      onRun={data.onRun}
      width={250}
      headerRight={
        <select
          className="nf-model"
          value={data.model}
          onChange={(e) => patch({ model: e.target.value as GeminiModel })}
          onClick={(e) => e.stopPropagation()}
        >
          {MODELS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      }
      footer={<span className="nf-tokens">~0.000 M</span>}
    >
      {/* Prompt */}
      <HandleRow handleId="prompt" type="text" side="left">
        <div className="nf-portrow__label">
          Prompt<span className="nf-required">*</span>
        </div>
        <div className="nf-inputwrap">
          <textarea
            className="nf-textarea"
            rows={2}
            disabled={connectedHandles.has("prompt")}
            value={connectedHandles.has("prompt") ? "" : data.prompt}
            placeholder={connectedHandles.has("prompt") ? "Connected" : "Enter your prompt…"}
            onChange={(e) => patch({ prompt: e.target.value })}
          />
          <button className="nf-expand"><Maximize2 size={11} /></button>
        </div>
      </HandleRow>

      {/* System Prompt */}
      <HandleRow handleId="systemPrompt" type="text" side="left">
        <div className="nf-portrow__label">System Prompt</div>
        <div className="nf-inputwrap">
          <textarea
            className="nf-textarea"
            rows={2}
            disabled={connectedHandles.has("systemPrompt")}
            value={connectedHandles.has("systemPrompt") ? "" : data.systemPrompt}
            placeholder="System instructions…"
            onChange={(e) => patch({ systemPrompt: e.target.value })}
          />
          <button className="nf-expand"><Maximize2 size={11} /></button>
        </div>
      </HandleRow>

      {/* Multimodal handles */}
      {GEMINI_INPUTS.filter((p) => ["image", "video", "audio"].includes(p.id)).map(
        (p) => (
          <HandleRow key={p.id} handleId={p.id} type={p.type} side="left">
            <div className={`nf-mmrow ${connectedHandles.has(p.id) ? "is-connected" : ""}`}>
              <span className="nf-mmrow__label">{p.label}</span>
              <span className="nf-mmrow__cta">
                ⬆ Upload {p.id[0].toUpperCase() + p.id.slice(1)}
              </span>
              <button className="nf-addbtn nf-addbtn--xs">+</button>
            </div>
          </HandleRow>
        ),
      )}

      {/* Settings (collapsible) */}
      <button
        className="nf-settings-toggle"
        onClick={() => patch({ settingsOpen: !data.settingsOpen })}
      >
        {data.settingsOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        Settings
      </button>
      {data.settingsOpen && (
        <div className="nf-settings">
          <label>Temperature {data.settings.temperature.toFixed(2)}</label>
          <input
            type="range" min={0} max={2} step={0.05}
            value={data.settings.temperature}
            onChange={(e) =>
              patch({ settings: { ...data.settings, temperature: Number(e.target.value) } })
            }
          />
          <label>Max tokens</label>
          <input
            type="number"
            value={data.settings.maxOutputTokens}
            onChange={(e) =>
              patch({ settings: { ...data.settings, maxOutputTokens: Number(e.target.value) } })
            }
          />
        </div>
      )}

      {/* Inline Response output */}
      <HandleRow handleId="response" type="text" side="right">
        <div style={{ width: "100%" }}>
          <div className="nf-section">Response</div>
          <div className="nf-result">
            {data.response ? (
              <p className="nf-result__text">{data.response}</p>
            ) : (
              <span className="nf-result__empty">No output yet</span>
            )}
          </div>
        </div>
      </HandleRow>
    </NodeShell>
  );
}

export const GeminiNode = memo(GeminiNodeImpl);
