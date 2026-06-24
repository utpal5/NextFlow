"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type NodeChange,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { ArrowLeft, Play, Clock, FilePlus2, Plus, Map as MapIcon } from "lucide-react";
import { RequestInputsNode } from "@/components/nodes/RequestInputsNode";
import { CropImageNode } from "@/components/nodes/CropImageNode";
import { GeminiNode } from "@/components/nodes/GeminiNode";
import { ResponseNode } from "@/components/nodes/ResponseNode";
import { TypedEdge } from "./TypedEdge";
import { NodePicker } from "@/components/picker/NodePicker";
import { HistoryPanel } from "./HistoryPanel";
import { blankWorkflow, sampleWorkflow } from "@/lib/workflowFactory";
import { wouldCreateCycle } from "@/lib/graph";
import { PORT_COLOR } from "@/types/workflow";
import type {
  NodeData,
  NodeKind,
  PortType,
  NFNode,
  NFNodeData,
  NFEdge,
} from "@/types/workflow";

const nodeTypes = {
  "request-inputs": RequestInputsNode,
  "crop-image": CropImageNode,
  gemini: GeminiNode,
  response: ResponseNode,
};
const edgeTypes = { typed: TypedEdge };


function CanvasInner({
  initial,
  initialGraph,
  workflowId,
  workflowName,
}: {
  initial: "blank" | "sample";
  initialGraph?: { nodes: NFNode[]; edges: NFEdge[] } | null;
  workflowId?: string;
  workflowName?: string;
}) {
  const seed = useMemo(
    () =>
      initialGraph ??
      (initial === "sample" ? sampleWorkflow() : blankWorkflow()),
    [initial, initialGraph],
  );
  const [nodes, setNodes, onNodesChangeRaw] = useNodesState<NFNode>(seed.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(seed.edges);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const rfRef = useRef<ReactFlowInstance<NFNode> | null>(null);

  // ---- run execution -----------------------------------------------------
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);
  const [running, setRunning] = useState(false);

  const setNodeStatus = useCallback(
    (ids: string[], status: "idle" | "running" | "success" | "failed") => {
      const set = new Set(ids);
      setNodes((ns) =>
        ns.map((n) =>
          set.has(n.id) ? ({ ...n, data: { ...n.data, status } } as NFNode) : n,
        ),
      );
    },
    [setNodes],
  );

  const applyOutputs = useCallback(
    (outputs: Record<string, Record<string, string>>) => {
      setNodes((ns) =>
        ns.map((n) => {
          const out = outputs[n.id];
          if (!out) return n;
          const data = { ...n.data } as Record<string, unknown>;
          if (n.type === "gemini" && out.response != null) data.response = out.response;
          if (n.type === "crop-image" && out.outputImage != null) data.outputImageUrl = out.outputImage;
          return { ...n, data: data as NFNodeData } as NFNode;
        }),
      );
    },
    [setNodes],
  );

  const doRun = useCallback(
    async (scope: "full" | "partial" | "single", nodeIds?: string[]) => {
      if (!workflowId || running) return;
      setRunning(true);
      const { serializeGraph } = await import("@/lib/serialize");
      const graph = serializeGraph(nodes, edges);

      const targets =
        scope === "full"
          ? nodes.filter((n) => n.type !== "request-inputs").map((n) => n.id)
          : nodeIds ?? [];
      setNodeStatus(targets, "running");

      try {
        const res = await fetch("/api/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workflowId, scope, nodeIds, graph }),
        });
        if (res.ok) {
          const data = await res.json();
          applyOutputs(data.outputs ?? {});
          const succeeded = Object.keys(data.outputs ?? {});
          setNodeStatus(targets.filter((id) => succeeded.includes(id)), "success");
          setNodeStatus(targets.filter((id) => !succeeded.includes(id)), "failed");
        } else {
          setNodeStatus(targets, "failed");
        }
      } catch {
        setNodeStatus(targets, "failed");
      } finally {
        setRunning(false);
        setHistoryKey((k) => k + 1);
        setHistoryOpen(true);
        setTimeout(() => setNodeStatus(targets, "idle"), 2500);
      }
    },
    [workflowId, running, nodes, edges, setNodeStatus, applyOutputs],
  );

  const runSelected = useCallback(() => {
    const selected = nodes.filter((n) => n.selected).map((n) => n.id);
    if (selected.length === 0) return;
    doRun(selected.length === 1 ? "single" : "partial", selected);
  }, [nodes, doRun]);

  // ---- per-node data updater injected into each node's data.onChange -----
  // `next` is a complete NodeData of the node's own kind, so we replace the
  // typed payload wholesale while preserving meta (status/deletable).
  const patchNodeData = useCallback(
    (id: string, next: NodeData) => {
      setNodes((ns) =>
        ns.map((n) =>
          n.id === id
            ? ({ ...n, data: { ...n.data, ...next } } as NFNode)
            : n,
        ),
      );
    },
    [setNodes],
  );

  const nodesWithHandlers = useMemo<NFNode[]>(
    () =>
      nodes.map((n) => ({
        ...n,
        data: {
          ...n.data,
          onChange: (next: NodeData) => patchNodeData(n.id, next),
          onRun: () => doRun("single", [n.id]),
        } as NFNodeData,
      })),
    [nodes, patchNodeData, doRun],
  );

  // ---- delete protection: strip removals of the locked nodes -------------
  const onNodesChange = useCallback(
    (changes: NodeChange<NFNode>[]) => {
      const filtered = changes.filter((c) => {
        if (c.type === "remove") {
          const n = nodes.find((x) => x.id === c.id);
          return n?.data.deletable !== false;
        }
        return true;
      });
      onNodesChangeRaw(filtered);
    },
    [nodes, onNodesChangeRaw],
  );

  // ---- type-safe + DAG-only connection validation -----------------------
  const portTypeOf = useCallback(
    (nodeId: string, handleId: string | null): PortType => {
      const n = nodes.find((x) => x.id === nodeId);
      if (!n || !handleId) return "text";
      if (n.data.kind === "request-inputs") {
        const fid = handleId.replace("field:", "");
        const field = n.data.fields.find((f) => f.id === fid);
        return field?.kind === "image_field" ? "image" : "text";
      }
      // static maps
      const imageHandles = ["inputImage", "outputImage", "image"];
      const videoHandles = ["video"];
      const audioHandles = ["audio"];
      const fileHandles = ["file"];
      if (imageHandles.includes(handleId)) return "image";
      if (videoHandles.includes(handleId)) return "video";
      if (audioHandles.includes(handleId)) return "audio";
      if (fileHandles.includes(handleId)) return "file";
      return "text";
    },
    [nodes],
  );

  const isValidConnection = useCallback(
    (c: Connection | NFEdge) => {
      if (!c.source || !c.target) return false;
      const sourceHandle = c.sourceHandle ?? null;
      const targetHandle = c.targetHandle ?? null;
      const srcType = portTypeOf(c.source, sourceHandle);
      const tgtType = portTypeOf(c.target, targetHandle);
      if (srcType !== tgtType) return false; // type mismatch rejected
      const conn: Connection = {
        source: c.source,
        target: c.target,
        sourceHandle,
        targetHandle,
      };
      if (wouldCreateCycle(edges, conn)) return false; // DAG only
      return true;
    },
    [edges, portTypeOf],
  );

  const onConnect = useCallback(
    (c: Connection) => {
      const portType = portTypeOf(c.source!, c.sourceHandle);
      setEdges((es) =>
        addEdge(
          { ...c, type: "typed", data: { portType } },
          es,
        ),
      );
    },
    [portTypeOf, setEdges],
  );

  // ---- add a node from the picker ----------------------------------------
  const addNode = useCallback(
    (kind: NodeKind) => {
      const id = `${kind}-${crypto.randomUUID().slice(0, 6)}`;
      const center = rfRef.current?.screenToFlowPosition({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      }) ?? { x: 400, y: 300 };

      let data: NodeData;
      if (kind === "crop-image") {
        data = { kind, label: "Crop Image", inputImageUrl: "", x: 0, y: 0, width: 100, height: 100, outputImageUrl: null };
      } else if (kind === "gemini") {
        data = { kind, label: "Gemini 3.1 Pro", model: "gemini-3.1-pro", prompt: "", systemPrompt: "", settingsOpen: false, settings: { temperature: 1, maxOutputTokens: 2048, topP: 0.95 }, response: null };
      } else return; // request-inputs/response are not pickable

      const node: NFNode = {
        id, type: kind, position: center,
        data: { ...data, status: "idle", deletable: true },
      };
      setNodes((ns) => [...ns, node]);
    },
    [setNodes],
  );

  // ---- persistence: save / export / import -------------------------------
  const handleSave = useCallback(async () => {
    if (!workflowId) return;
    setSaveState("saving");
    const { serializeGraph } = await import("@/lib/serialize");
    const graph = serializeGraph(nodes, edges);
    const res = await fetch(`/api/workflows/${workflowId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ graph }),
    });
    setSaveState(res.ok ? "saved" : "idle");
    if (res.ok) setTimeout(() => setSaveState("idle"), 1500);
  }, [workflowId, nodes, edges]);

  const handleExport = useCallback(async () => {
    const { serializeGraph } = await import("@/lib/serialize");
    const graph = serializeGraph(nodes, edges);
    const blob = new Blob([JSON.stringify({ name: workflowName, graph }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(workflowName ?? "workflow").replace(/\s+/g, "-").toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [nodes, edges, workflowName]);

  const handleImport = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const { parseImportedGraph } = await import("@/lib/serialize");
          const graph = parseImportedGraph(JSON.parse(String(reader.result)));
          setNodes(graph.nodes as NFNode[]);
          setEdges(graph.edges as NFEdge[]);
        } catch (err) {
          alert(`Import failed: ${(err as Error).message}`);
        }
      };
      reader.readAsText(file);
    },
    [setNodes, setEdges],
  );

  return (
    <div className="nf-canvas">
      <ReactFlow
        nodes={nodesWithHandlers}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        isValidConnection={isValidConnection}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onInit={(inst) => (rfRef.current = inst as ReactFlowInstance<NFNode>)}
        fitView
        deleteKeyCode={["Backspace", "Delete"]}
        proOptions={{ hideAttribution: true }}
        defaultEdgeOptions={{ type: "typed" }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.4} color="#d4d4d8" />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          nodeColor={(n) => {
            const d = (n.data as NFNodeData)?.kind;
            if (d === "gemini") return PORT_COLOR.text;
            if (d === "crop-image") return PORT_COLOR.image;
            return "#94a3b8";
          }}
        />
      </ReactFlow>

      {/* Top bar */}
      <div className="nf-topbar">
        <button className="nf-pill nf-pill--back">
          <ArrowLeft size={15} /> {workflowName ?? "Trial Task Workflow"}
        </button>
        <div className="nf-topbar__right">
          <label className="nf-chip nf-chip--btn" title="Import JSON">
            Import
            <input
              type="file"
              accept="application/json"
              style={{ display: "none" }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImport(f);
                e.target.value = "";
              }}
            />
          </label>
          <button className="nf-chip nf-chip--btn" onClick={handleExport} title="Export JSON">
            Export
          </button>
          {workflowId && (
            <button className="nf-chip nf-chip--btn" onClick={handleSave} title="Save workflow">
              {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved ✓" : "Save"}
            </button>
          )}
          <button
            className="nf-chip nf-chip--btn"
            onClick={runSelected}
            title="Run selected node(s)"
            disabled={running}
          >
            Run selected
          </button>
          <button
            className="nf-runall"
            title="Run whole workflow"
            onClick={() => doRun("full")}
            disabled={running || !workflowId}
          >
            <Play size={15} fill="currentColor" />
          </button>
          <button
            className="nf-iconcircle"
            title="Run history"
            onClick={() => setHistoryOpen((o) => !o)}
          >
            <Clock size={15} />
          </button>
        </div>
      </div>

      {workflowId && historyOpen && (
        <HistoryPanel
          workflowId={workflowId}
          refreshKey={historyKey}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {/* Bottom toolbar */}
      <div className="nf-toolbar">
        <button className="nf-toolbar__btn" title="New"><FilePlus2 size={17} /></button>
        <button className="nf-toolbar__btn nf-toolbar__btn--add" title="Add node" onClick={() => setPickerOpen(true)}>
          <Plus size={19} />
        </button>
      </div>
      <button className="nf-minimap-toggle" title="MiniMap"><MapIcon size={16} /></button>

      {pickerOpen && <NodePicker onPick={addNode} onClose={() => setPickerOpen(false)} />}
    </div>
  );
}

export function WorkflowCanvas({
  initial = "sample",
  initialGraph,
  workflowId,
  workflowName,
}: {
  initial?: "blank" | "sample";
  initialGraph?: { nodes: NFNode[]; edges: NFEdge[] } | null;
  workflowId?: string;
  workflowName?: string;
}) {
  return (
    <ReactFlowProvider>
      <CanvasInner
        initial={initial}
        initialGraph={initialGraph}
        workflowId={workflowId}
        workflowName={workflowName}
      />
    </ReactFlowProvider>
  );
}
