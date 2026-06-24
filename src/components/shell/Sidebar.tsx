"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Plus,
  Search,
  MessageSquare,
  FolderClosed,
  Library,
  Workflow,
  Boxes,
  BookOpen,
  Settings,
  Gift,
  PanelLeftClose,
  ChevronUp,
} from "lucide-react";
import { useUser, UserButton } from "@clerk/nextjs";

// ---------------------------------------------------------------------------
// The Magica left sidebar. Only the dashboard/workflow surfaces are functional
// for the trial; the other nav items are visual (route to "#") for parity.
// ---------------------------------------------------------------------------

interface NavItem {
  label: string;
  icon: React.ReactNode;
  href: string;
  enabled?: boolean;
}

const NAV: NavItem[] = [
  { label: "New task", icon: <Plus size={17} />, href: "/dashboard", enabled: true },
  { label: "Search Task", icon: <Search size={17} />, href: "#" },
  { label: "Task", icon: <MessageSquare size={17} />, href: "#" },
  { label: "Projects", icon: <FolderClosed size={17} />, href: "/dashboard", enabled: true },
  { label: "Library", icon: <Library size={17} />, href: "#" },
  { label: "Flow", icon: <Workflow size={17} />, href: "/dashboard", enabled: true },
  { label: "Tools", icon: <Boxes size={17} />, href: "#" },
  { label: "API / MCP", icon: <BookOpen size={17} />, href: "#" },
];

export function Sidebar({ onCollapse }: { onCollapse?: () => void }) {
  const pathname = usePathname();
  const { user } = useUser();

  return (
    <aside className="nf-sidebar">
      <div className="nf-sidebar__top">
        <span className="nf-sidebar__brand">Magica</span>
        <button className="nf-iconbtn" onClick={onCollapse} title="Collapse">
          <PanelLeftClose size={16} />
        </button>
      </div>

      <nav className="nf-sidebar__nav">
        {NAV.map((item) => {
          const active = item.enabled && pathname.startsWith(item.href) && item.href !== "#";
          return (
            <Link
              key={item.label}
              href={item.href}
              className={`nf-navitem ${active ? "is-active" : ""} ${
                item.enabled ? "" : "is-disabled"
              }`}
            >
              <span className="nf-navitem__icon">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="nf-sidebar__empty">No tasks yet</div>

      <div className="nf-sidebar__bottom">
        <button className="nf-sidebar__settings">
          <Settings size={15} /> Settings
        </button>
        <button className="nf-sidebar__offer">
          <Gift size={15} /> Claim Offer
        </button>
        <div className="nf-sidebar__chev">
          <ChevronUp size={14} />
        </div>
        <div className="nf-sidebar__user">
          <UserButton afterSignOutUrl="/sign-in" />
          <span className="nf-sidebar__username">
            {user?.fullName ?? user?.username ?? "Account"}
          </span>
        </div>
      </div>
    </aside>
  );
}
