// Shared payload + result shapes for the Trigger.dev tasks.
// Kept framework-free so both the tasks and the orchestrator can import them.

export interface CropPayload {
  imageUrl: string;
  x: number; // 0..100
  y: number;
  width: number;
  height: number;
}

export interface CropResult {
  outputImageUrl: string;
}

export interface GeminiImageInput {
  url: string;
}

export interface GeminiPayload {
  model: string;
  prompt: string;
  systemPrompt?: string;
  images?: GeminiImageInput[]; // vision inputs (multiple allowed)
  temperature?: number;
  maxOutputTokens?: number;
}

export interface GeminiResult {
  text: string;
}
