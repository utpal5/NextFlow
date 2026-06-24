import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { runRequestSchema } from "@/lib/schemas";
import { executeWorkflow } from "@/lib/engine";

// POST /api/run — execute a workflow (or a subset of nodes).
// Runs server-side and returns the run id + per-node outputs.
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = runRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Ownership check.
  const wf = await prisma.workflow.findFirst({
    where: { id: parsed.data.workflowId, userId },
    select: { id: true },
  });
  if (!wf) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    const result = await executeWorkflow({
      workflowId: parsed.data.workflowId,
      userId,
      scope: parsed.data.scope,
      graph: parsed.data.graph,
      nodeIds: parsed.data.nodeIds,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 },
    );
  }
}
