import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/shell/AppShell";
import { WorkflowHeader } from "@/components/shell/WorkflowHeader";
import { WorkflowCanvas } from "@/components/canvas/WorkflowCanvas";
import type { NFNode, NFEdge } from "@/types/workflow";

export default async function WorkflowByIdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const { id } = await params;

  const workflow = await prisma.workflow.findFirst({
    where: { id, userId },
  });
  if (!workflow) redirect("/dashboard");

  const graph = workflow.graph as unknown as { nodes: NFNode[]; edges: NFEdge[] };

  return (
    <AppShell>
      <div className="nf-workflowpage">
        <WorkflowHeader title={workflow.name} activeTab="Workflow" />
        <div className="nf-workflowpage__canvas">
          <WorkflowCanvas
            initialGraph={graph}
            workflowId={workflow.id}
            workflowName={workflow.name}
          />
        </div>
      </div>
    </AppShell>
  );
}
