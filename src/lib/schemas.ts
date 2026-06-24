import { z } from "zod";

// ---------------------------------------------------------------------------
// Zod validation for API routes. We validate the graph shape loosely (nodes
// and edges with the fields we rely on) rather than re-encoding the full
// discriminated union — the canvas is the source of truth for node data, and
// over-strict server validation would reject valid future node shapes.
// ---------------------------------------------------------------------------

export const xyPositionSchema = z.object({
  x: z.number(),
  y: z.number(),
});

export const graphNodeSchema = z.object({
  id: z.string(),
  type: z.string(),
  position: xyPositionSchema,
  data: z.record(z.string(), z.unknown()),
  width: z.number().optional().nullable(),
  height: z.number().optional().nullable(),
});

export const graphEdgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  sourceHandle: z.string().nullable().optional(),
  targetHandle: z.string().nullable().optional(),
  type: z.string().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});

export const graphSchema = z.object({
  nodes: z.array(graphNodeSchema),
  edges: z.array(graphEdgeSchema),
});

export const createWorkflowSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  graph: graphSchema.optional(),
});

export const updateWorkflowSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  graph: graphSchema.optional(),
});

export const runScopeSchema = z.enum(["full", "partial", "single"]);

export const runRequestSchema = z.object({
  workflowId: z.string(),
  scope: runScopeSchema,
  // node ids to run; empty/omitted means full graph
  nodeIds: z.array(z.string()).optional(),
  graph: graphSchema, // current canvas state (may be unsaved)
});

export type GraphPayload = z.infer<typeof graphSchema>;
export type RunRequest = z.infer<typeof runRequestSchema>;
