import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { createWorkflowSchema } from "@/lib/schemas";
import { blankWorkflowGraph } from "@/lib/serialize";

// GET /api/workflows — list the signed-in user's workflows (newest first).
export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const workflows = await prisma.workflow.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      name: true,
      updatedAt: true,
      createdAt: true,
      // include the most recent run's status for the "in progress" badge
      runs: {
        orderBy: { startedAt: "desc" },
        take: 1,
        select: { status: true, startedAt: true },
      },
    },
  });

  return NextResponse.json({ workflows });
}

// POST /api/workflows — create a new workflow (blank graph by default).
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = createWorkflowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const workflow = await prisma.workflow.create({
    data: {
      userId,
      name: parsed.data.name ?? "Untitled Workflow",
     graph: (parsed.data.graph ?? blankWorkflowGraph()) as object,
    },
    select: { id: true, name: true, updatedAt: true, createdAt: true },
  });

  return NextResponse.json({ workflow }, { status: 201 });
}
