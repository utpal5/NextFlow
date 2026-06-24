import { blankWorkflow, sampleWorkflow } from "@/lib/workflowFactory";
import type { NFNode, NFEdge } from "@/types/workflow";

// ---------------------------------------------------------------------------
// Graph (de)serialization for persistence + JSON import/export.
// We strip the injected runtime handlers (onChange/onRun) and transient status
// before saving/exporting, and never trust imported handlers.
// ---------------------------------------------------------------------------

export interface SerializedGraph {
  nodes: NFNode[];
  edges: NFEdge[];
}

const RUNTIME_KEYS = ["onChange", "onRun"];

function cleanNode(n: NFNode): NFNode {
  const data: Record<string, unknown> = { ...n.data };
  for (const k of RUNTIME_KEYS) delete data[k];
  // reset transient run status on save/export
  data.status = "idle";
  return {
    id: n.id,
    type: n.type,
    position: n.position,
    data: data as NFNode["data"],
    ...(n.width ? { width: n.width } : {}),
    ...(n.height ? { height: n.height } : {}),
  } as NFNode;
}

/** Strip runtime-only fields so the graph is safe to persist/export. */
export function serializeGraph(nodes: NFNode[], edges: NFEdge[]): SerializedGraph {
  return {
    nodes: nodes.map(cleanNode),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? null,
      targetHandle: e.targetHandle ?? null,
      type: e.type ?? "typed",
      data: e.data ?? {},
    })) as NFEdge[],
  };
}

/** A fresh blank graph (Request-Inputs + Response pre-placed). */
export function blankWorkflowGraph(): SerializedGraph {
  const { nodes, edges } = blankWorkflow();
  return serializeGraph(nodes, edges);
}

/** The pre-built sample graph, used to seed the demo workflow. */
export function sampleWorkflowGraph(): SerializedGraph {
  const { nodes, edges } = sampleWorkflow();
  return serializeGraph(nodes, edges);
}

/** Validate + normalize an imported JSON graph; throws on bad shape. */
export function parseImportedGraph(raw: unknown): SerializedGraph {
  if (!raw || typeof raw !== "object") throw new Error("Invalid file: not an object");
  const obj = raw as Record<string, unknown>;
  // accept either { graph: {...} } or a bare { nodes, edges }
  const g = (obj.graph ?? obj) as Record<string, unknown>;
  if (!Array.isArray(g.nodes) || !Array.isArray(g.edges)) {
    throw new Error("Invalid file: missing nodes/edges arrays");
  }
  return serializeGraph(g.nodes as NFNode[], g.edges as NFEdge[]);
}
