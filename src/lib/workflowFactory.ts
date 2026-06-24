import { PORT_COLOR } from "@/types/workflow";
import type {
  NodeMeta,
  RequestInputsData,
  CropImageData,
  GeminiData,
  ResponseData,
  NFNode,
  NFEdge,
} from "@/types/workflow";

const meta = (deletable: boolean): NodeMeta => ({ status: "idle", deletable });

// ---------------------------------------------------------------------------
// Blank workflow: Request-Inputs (left) + Response (right) pre-placed,
// neither deletable.
// ---------------------------------------------------------------------------
export function blankWorkflow(): { nodes: NFNode[]; edges: NFEdge[] } {
  const reqData: RequestInputsData = {
    kind: "request-inputs",
    label: "Request Inputs",
    fields: [],
  };
  const resData: ResponseData = {
    kind: "response",
    label: "Response",
    collected: [],
  };
  return {
    nodes: [
      { id: "request-inputs", type: "request-inputs", position: { x: 40, y: 360 }, data: { ...reqData, ...meta(false) } },
      { id: "response", type: "response", position: { x: 980, y: 460 }, data: { ...resData, ...meta(false) } },
    ],
    edges: [],
  };
}

// ---------------------------------------------------------------------------
// The exact required sample workflow from the spec.
// Positions & routing mirror the reference screenshot.
// ---------------------------------------------------------------------------
export function sampleWorkflow(): { nodes: NFNode[]; edges: NFEdge[] } {
  const textFieldId = "f_text";
  const imageFieldId = "f_image";

  const reqData: RequestInputsData = {
    kind: "request-inputs",
    label: "Request Inputs",
    fields: [
      {
        id: textFieldId,
        name: "text_field",
        kind: "text_field",
        value:
          "Product: Wireless Headphones. Features: Noise cancellation, 30-hour battery, foldable design.",
      },
      { id: imageFieldId, name: "image_field", kind: "image_field", value: "" },
    ],
  };

  const crop1: CropImageData = {
    kind: "crop-image", label: "Crop Image", inputImageUrl: "",
    x: 20, y: 20, width: 60, height: 60, outputImageUrl: null,
  };
  const crop2: CropImageData = {
    kind: "crop-image", label: "Crop Image", inputImageUrl: "",
    x: 0, y: 0, width: 100, height: 50, outputImageUrl: null,
  };

  const baseSettings = { temperature: 1, maxOutputTokens: 2048, topP: 0.95 };
  const gem1: GeminiData = {
    kind: "gemini", label: "Gemini 3.1 Pro", model: "gemini-3.1-pro",
    prompt: "", systemPrompt: "You are a marketing copywriter. Write a one-paragraph product description.",
    settingsOpen: false, settings: baseSettings, response: null,
  };
  const gem2: GeminiData = {
    kind: "gemini", label: "Gemini 3.1 Pro", model: "gemini-3.1-pro",
    prompt: "", systemPrompt: "Condense the following product description into a tweet-length hook (under 240 characters).",
    settingsOpen: false, settings: baseSettings, response: null,
  };
  const gem3: GeminiData = {
    kind: "gemini", label: "Gemini 3.1 Pro", model: "gemini-3.1-pro",
    prompt: "", systemPrompt: "You are a social media manager. Combine the tweet hook and the two product crops into a final marketing post.",
    settingsOpen: false, settings: baseSettings, response: null,
  };
  const resData: ResponseData = {
    kind: "response", label: "Response",
    collected: [
      { id: "c_gem", label: "gemini_3_1_pro", value: null },
      { id: "c_crop", label: "crop_image", value: null },
    ],
  };

  const nodes: NFNode[] = [
    { id: "request-inputs", type: "request-inputs", position: { x: 0, y: 420 }, data: { ...reqData, ...meta(false) } },
    { id: "gem1", type: "gemini", position: { x: 340, y: 40 }, data: { ...gem1, ...meta(true) } },
    { id: "gem2", type: "gemini", position: { x: 700, y: 120 }, data: { ...gem2, ...meta(true) } },
    { id: "gem3", type: "gemini", position: { x: 1060, y: 300 }, data: { ...gem3, ...meta(true) } },
    { id: "crop1", type: "crop-image", position: { x: 340, y: 560 }, data: { ...crop1, ...meta(true) } },
    { id: "crop2", type: "crop-image", position: { x: 340, y: 980 }, data: { ...crop2, ...meta(true) } },
    { id: "response", type: "response", position: { x: 1440, y: 560 }, data: { ...resData, ...meta(false) } },
  ];

  const edge = (
    id: string, source: string, sourceHandle: string,
    target: string, targetHandle: string, portType: keyof typeof PORT_COLOR,
  ): NFEdge => ({
    id, source, sourceHandle, target, targetHandle,
    type: "typed", data: { portType },
  });

  const edges: NFEdge[] = [
    // text_field -> Gemini #1 prompt (orange)
    edge("e1", "request-inputs", `field:${textFieldId}`, "gem1", "prompt", "text"),
    // Gemini #1 response -> Gemini #2 prompt (orange)
    edge("e2", "gem1", "response", "gem2", "prompt", "text"),
    // Gemini #2 response -> Gemini #3 prompt (orange)
    edge("e3", "gem2", "response", "gem3", "prompt", "text"),
    // image_field -> Crop #1 + Crop #2 (blue)
    edge("e4", "request-inputs", `field:${imageFieldId}`, "crop1", "inputImage", "image"),
    edge("e5", "request-inputs", `field:${imageFieldId}`, "crop2", "inputImage", "image"),
    // Crop outputs -> Gemini #3 image vision (blue)
    edge("e6", "crop1", "outputImage", "gem3", "image", "image"),
    edge("e7", "crop2", "outputImage", "gem3", "image", "image"),
    // Crop outputs -> Response (blue)
    edge("e8", "crop1", "outputImage", "response", "result", "image"),
    edge("e9", "crop2", "outputImage", "response", "result", "image"),
    // Gemini #3 -> Response (orange)
    edge("e10", "gem3", "response", "response", "result", "text"),
  ];

  return { nodes, edges };
}
