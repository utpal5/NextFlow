import { task, logger } from "@trigger.dev/sdk/v3";
import { GoogleGenerativeAI } from "@google/generative-ai";
import type { GeminiPayload, GeminiResult } from "./types";

// ---------------------------------------------------------------------------
// Gemini task. Runs an LLM call via Google Generative AI (free tier through
// Google AI Studio). Supports a system prompt and multiple vision images.
//
// Model mapping: the canvas uses display ids like "gemini-3.1-pro". We map
// those to the API model names. Adjust MODEL_MAP if Google's names change.
// ---------------------------------------------------------------------------

const MODEL_MAP: Record<string, string> = {
  "gemini-3.1-pro": "gemini-1.5-pro",
  "gemini-3.1-flash": "gemini-1.5-flash",
  "gemini-2.5-pro": "gemini-1.5-pro",
  "gemini-2.5-flash": "gemini-1.5-flash",
};

export const geminiTask = task({
  id: "gemini",
  maxDuration: 120,
  run: async (payload: GeminiPayload): Promise<GeminiResult> => {
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!apiKey) throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not set");

    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName = MODEL_MAP[payload.model] ?? "gemini-1.5-flash";
    logger.info("gemini: starting", { model: modelName, hasImages: !!payload.images?.length });

    const model = genAI.getGenerativeModel({
      model: modelName,
      ...(payload.systemPrompt
        ? { systemInstruction: payload.systemPrompt }
        : {}),
      generationConfig: {
        temperature: payload.temperature ?? 1,
        maxOutputTokens: payload.maxOutputTokens ?? 2048,
      },
    });

    // Build multimodal parts: the text prompt + any vision images.
    const parts: Array<
      { text: string } | { inlineData: { data: string; mimeType: string } }
    > = [{ text: payload.prompt || "" }];

    for (const img of payload.images ?? []) {
      const { data, mimeType } = await toInlineData(img.url);
      parts.push({ inlineData: { data, mimeType } });
    }

    const result = await model.generateContent(parts);
    const text = result.response.text();
    logger.info("gemini: done", { chars: text.length });
    return { text };
  },
});

async function toInlineData(
  url: string,
): Promise<{ data: string; mimeType: string }> {
  if (url.startsWith("data:")) {
    const [meta, b64] = url.split(",");
    const mimeType = meta.slice(5).split(";")[0] || "image/png";
    return { data: b64 ?? "", mimeType };
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch image: ${res.status}`);
  const ab = await res.arrayBuffer();
  const mimeType = res.headers.get("content-type") ?? "image/png";
  return { data: Buffer.from(ab).toString("base64"), mimeType };
}
