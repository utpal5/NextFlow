"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

// ---------------------------------------------------------------------------
// The page header inside the app shell: back arrow + workflow title + the
// Playground / API / Workflow tab row. Only the Workflow tab is functional
// for the trial; the others are visual.
// ---------------------------------------------------------------------------

type Tab = "Playground" | "API" | "Workflow";
const TABS: Tab[] = ["Playground", "API", "Workflow"];

export function WorkflowHeader({
  title,
  activeTab = "Workflow",
}: {
  title: string;
  activeTab?: Tab;
}) {
  return (
    <div className="nf-wfheader">
      <div className="nf-wfheader__titlerow">
        <Link href="/dashboard" className="nf-backbtn" title="Back to dashboard">
          <ArrowLeft size={17} />
        </Link>
        <h1 className="nf-wfheader__title">{title}</h1>
      </div>
      <div className="nf-tabs">
        {TABS.map((t) => (
          <button
            key={t}
            className={`nf-tab ${t === activeTab ? "is-active" : ""}`}
            disabled={t !== "Workflow"}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
