import { AppShell } from "@/components/shell/AppShell";
import { WorkflowHeader } from "@/components/shell/WorkflowHeader";
import { WorkflowCanvas } from "@/components/canvas/WorkflowCanvas";

export default function WorkflowPage() {
  return (
    <AppShell>
      <div className="nf-workflowpage">
        <WorkflowHeader title="Trial Task Workflow" activeTab="Workflow" />
        <div className="nf-workflowpage__canvas">
          {/* initial="sample" loads the required pre-built workflow.
              Use initial="blank" for a fresh canvas. */}
          <WorkflowCanvas initial="sample" />
        </div>
      </div>
    </AppShell>
  );
}
