import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

// GET /api/workflows/:id/runs — run history with per-node detail.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const wf = await prisma.workflow.findFirst({ where: { id, userId }, select: { id: true } });
  if (!wf) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const runs = await prisma.run.findMany({
    where: { workflowId: id, userId },
    orderBy: { startedAt: "desc" },
    take: 50,
    include: {
      nodeRuns: { orderBy: { startedAt: "asc" } },
    },
  });

  return NextResponse.json({ runs });
}
