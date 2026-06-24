// ---------------------------------------------------------------------------
// NextFlow — core workflow types
// Single source of truth for node kinds, port (handle) data types, and the
// shape of each node's `data` payload. The execution engine (next chunk) and
// the persistence layer both import from here.
// ---------------------------------------------------------------------------

/** Data type carried by a handle. Drives connection validation + handle color. */
export type PortType = "text" | "image" | "video" | "audio" | "file";

/** The four node kinds in scope for the trial. */
export type NodeKind =
  | "request-inputs"
  | "crop-image"
  | "gemini"
  | "response";

/** Per-port-type handle colors — matches the Galaxy.ai reference. */
export const PORT_COLOR: Record<PortType, string> = {
  text: "#f59e0b", // amber  — prompts, text_field
  image: "#3b82f6", // blue   — images
  video: "#22c55e", // green  — video
  audio: "#14b8a6", // teal   — audio
  file: "#a855f7", // purple — generic file
};

/** A connection is valid only when the two port types match exactly. */
export function isConnectionValid(source: PortType, target: PortType): boolean {
  return source === target;
}

// ---- Request-Inputs ------------------------------------------------------

export type InputFieldKind = "text_field" | "image_field";

export interface InputField {
  id: string;
  /** Editable label shown on the node, e.g. "text_field", "image_field_2". */
  name: string;
  kind: InputFieldKind;
  /** For text_field: the raw text. For image_field: uploaded asset URL. */
  value: string;
}

export interface RequestInputsData {
  kind: "request-inputs";
  label: string; // "Request Inputs"
  fields: InputField[];
}

// ---- Crop Image ----------------------------------------------------------

export interface CropImageData {
  kind: "crop-image";
  label: string; // "Crop Image"
  /** Manual image URL when the Input Image handle is not connected. */
  inputImageUrl: string;
  x: number; // 0..100
  y: number; // 0..100
  width: number; // 0..100
  height: number; // 0..100
  outputImageUrl: string | null; // result after a run
}

// ---- Gemini --------------------------------------------------------------

export type GeminiModel =
  | "gemini-3.1-pro"
  | "gemini-3.1-flash"
  | "gemini-2.5-pro"
  | "gemini-2.5-flash";

export interface GeminiSettings {
  temperature: number;
  maxOutputTokens: number;
  topP: number;
}

export interface GeminiData {
  kind: "gemini";
  label: string; // "Gemini 3.1 Pro"
  model: GeminiModel;
  prompt: string; // manual entry when Prompt handle not connected
  systemPrompt: string;
  settingsOpen: boolean;
  settings: GeminiSettings;
  response: string | null; // rendered inline after a run
}

// ---- Response ------------------------------------------------------------

export interface ResponseCollectedItem {
  id: string;
  label: string; // e.g. "gemini_3_1_pro", "crop_image"
  value: string | null;
}

export interface ResponseData {
  kind: "response";
  label: string; // "Response"
  collected: ResponseCollectedItem[];
}

// ---- Union ---------------------------------------------------------------

export type NodeData =
  | RequestInputsData
  | CropImageData
  | GeminiData
  | ResponseData;

/** Runtime execution status, used by the pulsating-glow + history features. */
export type ExecStatus = "idle" | "running" | "success" | "failed";

/** Extra fields React Flow nodes carry alongside the typed `data`. */
export interface NodeMeta {
  status: ExecStatus;
  /** request-inputs and response are exempt from deletion. */
  deletable: boolean;
}

// ---------------------------------------------------------------------------
// xyflow v12 compatibility.
// v12 constrains custom node/edge `data` to `Record<string, unknown>`.
// We expose ready-made generic aliases so components import these instead of
// hand-rolling Node<...> generics.
// ---------------------------------------------------------------------------
import type { Node as XYNode, Edge as XYEdge } from "@xyflow/react";

/** Handlers injected into each node's data by the canvas at render time. */
export interface NodeHandlers {
  onChange?: (next: NodeData) => void;
  onRun?: () => void;
}

/** The data payload carried by every NextFlow node (typed union + meta). */
export type NFNodeData = NodeData &
  NodeMeta &
  NodeHandlers &
  Record<string, unknown>;

/** A NextFlow React Flow node. */
export type NFNode = XYNode<NFNodeData>;

/** Edge data: port type for coloring + running flag for the animated state. */
export interface NFEdgeData extends Record<string, unknown> {
  portType?: PortType;
  running?: boolean;
}
export type NFEdge = XYEdge<NFEdgeData>;
