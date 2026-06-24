"use client";

import { BaseEdge, getBezierPath, type EdgeProps, type Edge } from "@xyflow/react";
import { PORT_COLOR } from "@/types/workflow";
import type { NFEdgeData } from "@/types/workflow";

// ---------------------------------------------------------------------------
// Edge colored by the source port type (orange=text, blue=image, ...).
// When data.running is true it switches to the animated purple "flow" style
// the spec calls for.
// ---------------------------------------------------------------------------

export function TypedEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}: EdgeProps<Edge<NFEdgeData>>) {
  const [path] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  const running = data?.running;
  const color = running
    ? "#a855f7"
    : PORT_COLOR[data?.portType ?? "text"];

  return (
    <BaseEdge
      id={id}
      path={path}
      style={{
        stroke: color,
        strokeWidth: 2,
        strokeDasharray: running ? "6 4" : undefined,
        animation: running ? "nf-dash 0.6s linear infinite" : undefined,
      }}
    />
  );
}
