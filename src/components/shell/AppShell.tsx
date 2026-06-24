"use client";

import { useState } from "react";
import { PromoBanner } from "./PromoBanner";
import { Sidebar } from "./Sidebar";
import { AudioWidget } from "./AudioWidget";

// ---------------------------------------------------------------------------
// The authenticated app shell: red promo banner across the top, the Magica
// sidebar on the left, and a main content area. Reused by both the dashboard
// and the workflow canvas pages. The audio widget floats bottom-right.
// ---------------------------------------------------------------------------

export function AppShell({
  children,
  showAudioWidget = true,
}: {
  children: React.ReactNode;
  showAudioWidget?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="nf-shell">
      <PromoBanner />
      <div className={`nf-shell__body ${collapsed ? "is-collapsed" : ""}`}>
        {!collapsed && <Sidebar onCollapse={() => setCollapsed(true)} />}
        <main className="nf-shell__main">{children}</main>
      </div>
      {showAudioWidget && <AudioWidget />}
    </div>
  );
}
