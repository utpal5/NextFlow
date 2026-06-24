"use client";

import { Handle, Position } from "@xyflow/react";
import { Play, MoreHorizontal, Info, Copy } from "lucide-react";
import { PORT_COLOR, type PortType, type ExecStatus } from "@/types/workflow";

// ---------------------------------------------------------------------------
// Reusable node chrome shared by all four node types.
// Matches the Galaxy.ai reference: white rounded card, soft shadow, header
// row with title + ghost icons + green Run pill + overflow menu, and the
// pulsating glow ring when status === "running".
// ---------------------------------------------------------------------------

interface ShellProps {
  title: string;
  status: ExecStatus;
  selected?: boolean;
  onRun?: () => void;
  onMenu?: () => void;
  headerRight?: React.ReactNode; // e.g. Gemini model selector
  children: React.ReactNode;
  /** token/cost footer text, e.g. "~0.001 M" */
  footer?: React.ReactNode;
  width?: number;
}

export function NodeShell({
  title,
  status,
  selected,
  onRun,
  onMenu,
  headerRight,
  children,
  footer,
  width = 230,
}: ShellProps) {
  return (
    <div
      className={[
        "nf-node",
        status === "running" ? "nf-node--running" : "",
        status === "success" ? "nf-node--success" : "",
        status === "failed" ? "nf-node--failed" : "",
        selected ? "nf-node--selected" : "",
      ].join(" ")}
      style={{ width }}
    >
      <div className="nf-node__header">
        <span className="nf-node__title">{title}</span>
        <div className="nf-node__actions">
          {headerRight}
          <button className="nf-iconbtn" title="Info" tabIndex={-1}>
            <Info size={13} />
          </button>
          <button className="nf-iconbtn" title="Duplicate" tabIndex={-1}>
            <Copy size={13} />
          </button>
          <button className="nf-runpill" onClick={onRun} title="Run node">
            <Play size={11} fill="currentColor" />
            Run
          </button>
          <button className="nf-iconbtn" title="More" onClick={onMenu}>
            <MoreHorizontal size={15} />
          </button>
        </div>
      </div>
      <div className="nf-node__body">{children}</div>
      {footer != null && <div className="nf-node__footer">{footer}</div>}
    </div>
  );
}

// ---- Typed handle --------------------------------------------------------
//
// Handles are rendered INLINE inside their row (the row is position:relative),
// so a handle always sits at the vertical centre of the row it belongs to.
// This removes the brittle hard-coded `top` pixel offsets and keeps edges
// perfectly aligned to their row regardless of how tall the content gets.

interface TypedHandleProps {
  id: string;
  type: PortType;
  position: Position; // Left = input, Right = output
  connectable?: boolean;
  /** Optional absolute top override (used only for free-standing handles). */
  top?: number;
}

export function TypedHandle({
  id,
  type,
  position,
  connectable = true,
  top,
}: TypedHandleProps) {
  const isTarget = position === Position.Left;
  return (
    <Handle
      id={id}
      type={isTarget ? "target" : "source"}
      position={position}
      isConnectable={connectable}
      data-porttype={type}
      className="nf-handle"
      style={{
        ...(top != null ? { top } : null),
        background: PORT_COLOR[type],
        borderColor: PORT_COLOR[type],
      }}
    />
  );
}

/**
 * A row that owns a handle pinned to its left or right edge, vertically
 * centred. Use this for every connectable input/output so edges line up.
 */
export function HandleRow({
  handleId,
  type,
  side,
  connectable = true,
  className = "",
  children,
}: {
  handleId: string;
  type: PortType;
  side: "left" | "right";
  connectable?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`nf-handlerow nf-handlerow--${side} ${className}`}>
      <TypedHandle
        id={handleId}
        type={type}
        position={side === "left" ? Position.Left : Position.Right}
        connectable={connectable}
      />
      {children}
    </div>
  );
}

/** A labeled input row with its handle on the left and an optional + on the right. */
export function PortRow({
  label,
  required,
  children,
  onAdd,
}: {
  label: string;
  required?: boolean;
  children?: React.ReactNode;
  onAdd?: () => void;
}) {
  return (
    <div className="nf-portrow">
      <div className="nf-portrow__label">
        {label}
        {required && <span className="nf-required">*</span>}
      </div>
      {children}
      {onAdd && (
        <button className="nf-addbtn" onClick={onAdd} title="Add / expand">
          +
        </button>
      )}
    </div>
  );
}
