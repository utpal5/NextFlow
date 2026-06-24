import type { PortType } from "@/types/workflow";

// ---------------------------------------------------------------------------
// Static port descriptors.
// Handle ids are stable strings; the execution engine wires edges by
// `${nodeId}:${handleId}`. Request-Inputs is dynamic (one output per field)
// so it is handled separately in its node component.
// ---------------------------------------------------------------------------

export interface PortDescriptor {
  id: string;
  label: string;
  type: PortType;
  required?: boolean;
}

/** Crop Image: one required image in, one image out. */
export const CROP_INPUTS: PortDescriptor[] = [
  { id: "inputImage", label: "Input Image", type: "image", required: true },
];
export const CROP_OUTPUTS: PortDescriptor[] = [
  { id: "outputImage", label: "Output Image", type: "image" },
];

/** Gemini: prompt (required) + multimodal inputs; single text output. */
export const GEMINI_INPUTS: PortDescriptor[] = [
  { id: "prompt", label: "Prompt", type: "text", required: true },
  { id: "systemPrompt", label: "System Prompt", type: "text" },
  { id: "image", label: "Image (Vision)", type: "image" },
  { id: "video", label: "Video", type: "video" },
  { id: "audio", label: "Audio", type: "audio" },
  { id: "file", label: "File", type: "file" },
];
export const GEMINI_OUTPUTS: PortDescriptor[] = [
  { id: "response", label: "Response", type: "text" },
];

/** Response: single result input, no output. */
export const RESPONSE_INPUTS: PortDescriptor[] = [
  { id: "result", label: "result", type: "text" },
];

/** Lookup the PortType for a given node kind + handle id (for edge coloring). */
export function portTypeFor(
  nodeKind: string,
  handleId: string,
  fieldType?: PortType,
): PortType {
  if (nodeKind === "request-inputs") return fieldType ?? "text";
  const all = [
    ...CROP_INPUTS,
    ...CROP_OUTPUTS,
    ...GEMINI_INPUTS,
    ...GEMINI_OUTPUTS,
    ...RESPONSE_INPUTS,
  ];
  return all.find((p) => p.id === handleId)?.type ?? "text";
}
