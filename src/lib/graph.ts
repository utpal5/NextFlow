import type { Edge, Connection } from "@xyflow/react";

// ---------------------------------------------------------------------------
// Graph utilities: cycle detection (DAG-only) + topological grouping.
// The execution engine reuses `levelize` to compute concurrent fan-out.
// ---------------------------------------------------------------------------

/**
 * Returns true if adding the candidate edge would create a cycle.
 * We test reachability from the candidate's target back to its source.
 */
export function wouldCreateCycle(
  edges: Edge[],
  candidate: Connection,
): boolean {
  const { source, target } = candidate;
  if (!source || !target) return false;
  if (source === target) return true; // self-loop

  const adj = new Map<string, string[]>();
  for (const e of edges) {
    if (!adj.has(e.source)) adj.set(e.source, []);
    adj.get(e.source)!.push(e.target);
  }

  // DFS from `target`; if we can reach `source`, the new edge closes a loop.
  const stack = [target];
  const seen = new Set<string>();
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === source) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const next of adj.get(cur) ?? []) stack.push(next);
  }
  return false;
}

/**
 * Group node ids into execution levels by longest-path depth.
 * Nodes in the same level have no dependency between them -> run concurrently.
 * (The actual engine fans out greedily; this is used for layout + planning.)
 */
export function levelize(nodeIds: string[], edges: Edge[]): string[][] {
  const indeg = new Map<string, number>();
  const adj = new Map<string, string[]>();
  nodeIds.forEach((id) => {
    indeg.set(id, 0);
    adj.set(id, []);
  });
  for (const e of edges) {
    if (!adj.has(e.source)) continue;
    adj.get(e.source)!.push(e.target);
    indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
  }

  const levels: string[][] = [];
  let frontier = nodeIds.filter((id) => (indeg.get(id) ?? 0) === 0);
  const remaining = new Map(indeg);

  while (frontier.length) {
    levels.push(frontier);
    const next: string[] = [];
    for (const id of frontier) {
      for (const child of adj.get(id) ?? []) {
        const d = (remaining.get(child) ?? 0) - 1;
        remaining.set(child, d);
        if (d === 0) next.push(child);
      }
    }
    frontier = next;
  }
  return levels;
}

/** Direct upstream dependency node ids for a given node. */
export function upstreamOf(nodeId: string, edges: Edge[]): string[] {
  return edges.filter((e) => e.target === nodeId).map((e) => e.source);
}
