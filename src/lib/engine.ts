import { prisma } from "@/lib/prisma";
import { upstreamOf } from "@/lib/graph";
import type { GraphPayload } from "@/lib/schemas";

// ---------------------------------------------------------------------------
// Parallel DAG execution engine.
//
// Behavior required by the spec:
//  - independent nodes at the same DAG level start concurrently
//  - a node starts the instant ITS OWN upstreams finish — it never waits on
//    unrelated siblings at the same level
//  - selective execution: full / multi-select / single
//  - each run + per-node detail is persisted for the history panel
//
// Execution backend: if TRIGGER_SECRET_KEY is set we dispatch to Trigger.dev
// tasks; otherwise a local fallback runs Gemini directly and "crops" by
// passing the image through (with the mandatory 30s wait still honored) so the
// app is demoable before Trigger is wired. The dependency/concurrency logic is
// identical in both modes.
// ---------------------------------------------------------------------------

type AnyNode = GraphPayload["nodes"][number];
type AnyEdge = GraphPayload["edges"][number];

export interface RunOptions {
  workflowId: string;
  userId: string;
  scope: "full" | "partial" | "single";
  graph: GraphPayload;
  nodeIds?: string[]; // target subset for partial/single
}

interface NodeOutputs {
  // nodeId -> handleId -> value (string for text, url for image)
  [nodeId: string]: Record<string, string>;
}

const useTrigger = () => !!process.env.TRIGGER_SECRET_KEY;

/** Entry point: execute (a subset of) the graph and persist the run. */
export async function executeWorkflow(opts: RunOptions) {
  const { workflowId, userId, scope, graph } = opts;

  // Determine which nodes to run.
  const allIds = graph.nodes.map((n) => n.id);
  const target = new Set(
    scope === "full" || !opts.nodeIds?.length ? allIds : opts.nodeIds,
  );

  // Create the Run record.
  const run = await prisma.run.create({
    data: { workflowId, userId, scope, status: "running" },
  });
  const startedAt = Date.now();

  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const outputs: NodeOutputs = {};
  const finished = new Map<string, "success" | "failed">();
  const inFlight = new Map<string, Promise<void>>();

  // Pre-seed request-inputs outputs (no execution needed).
  for (const n of graph.nodes) {
    if (n.type === "request-inputs") {
      outputs[n.id] = collectRequestInputs(n);
      finished.set(n.id, "success");
    }
  }

  // Upstream dependencies limited to the nodes we're actually running.
  const deps = (nodeId: string) =>
    upstreamOf(nodeId, graph.edges as AnyEdge[]).filter(
      (src) => target.has(src) || byId.get(src)?.type === "request-inputs",
    );

  let anyFailed = false;

  // Recursively schedule a node once all its upstreams have finished.
  const schedule = (nodeId: string): Promise<void> => {
    if (inFlight.has(nodeId)) return inFlight.get(nodeId)!;

    const p = (async () => {
      const node = byId.get(nodeId);
      if (!node || node.type === "request-inputs" || node.type === "response") {
        if (node?.type === "response") {
          outputs[nodeId] = collectResponse(node, graph, outputs);
          finished.set(nodeId, "success");
        }
        return;
      }

      // Wait for this node's own upstreams (and only those), in parallel.
      const upstreams = deps(nodeId);
      await Promise.all(
        upstreams
          .filter((u) => target.has(u))
          .map((u) => schedule(u)),
      );

      // If any required upstream failed, mark this node failed and skip.
      const upstreamFailed = upstreams.some((u) => finished.get(u) === "failed");
      if (upstreamFailed) {
        finished.set(nodeId, "failed");
        anyFailed = true;
        await persistNodeRun(run.id, node, "failed", null, null, "Upstream failed");
        return;
      }

      const inputs = resolveInputs(node, graph, outputs);
      const nodeStart = Date.now();
      try {
        const out = await runNode(node, inputs);
        outputs[nodeId] = out;
        finished.set(nodeId, "success");
        await persistNodeRun(
          run.id, node, "success", inputs, out, null,
          Date.now() - nodeStart,
        );
      } catch (err) {
        finished.set(nodeId, "failed");
        anyFailed = true;
        await persistNodeRun(
          run.id, node, "failed", inputs, null, (err as Error).message,
          Date.now() - nodeStart,
        );
      }
    })();

    inFlight.set(nodeId, p);
    return p;
  };

  // Kick off every targeted executable node. Each gates on its own upstreams,
  // so independent branches fan out concurrently and dependents unblock the
  // moment their own inputs are ready — never on unrelated siblings.
  const runnable = graph.nodes.filter(
    (n) => target.has(n.id) && n.type !== "request-inputs",
  );
  await Promise.all(runnable.map((n) => schedule(n.id)));

  const status = anyFailed
    ? finished.size && [...finished.values()].some((s) => s === "success")
      ? "partial"
      : "failed"
    : "success";

  await prisma.run.update({
    where: { id: run.id },
    data: { status, finishedAt: new Date(), durationMs: Date.now() - startedAt },
  });

  return { runId: run.id, status, outputs };
}

// ---- input resolution ----------------------------------------------------

function collectRequestInputs(node: AnyNode): Record<string, string> {
  const fields = (node.data.fields as Array<{ id: string; value: string }>) ?? [];
  const out: Record<string, string> = {};
  for (const f of fields) out[`field:${f.id}`] = f.value ?? "";
  return out;
}

function collectResponse(
  node: AnyNode,
  graph: GraphPayload,
  outputs: NodeOutputs,
): Record<string, string> {
  // Gather everything wired into the Response node's result handle.
  const incoming = graph.edges.filter((e) => e.target === node.id);
  const collected: Record<string, string> = {};
  for (const e of incoming) {
    const val = outputs[e.source]?.[e.sourceHandle ?? ""] ?? "";
    collected[e.source] = val;
  }
  return collected;
}

/** Resolve a node's inputs: connected upstream outputs override manual values. */
function resolveInputs(
  node: AnyNode,
  graph: GraphPayload,
  outputs: NodeOutputs,
): Record<string, unknown> {
  const incoming = graph.edges.filter((e) => e.target === node.id);
  const wired: Record<string, string> = {};
  for (const e of incoming) {
    const handle = e.targetHandle ?? "";
    const val = outputs[e.source]?.[e.sourceHandle ?? ""];
    if (val !== undefined) {
      // image vision can take multiple; join with a separator we split later
      wired[handle] = wired[handle] ? `${wired[handle]}\u0000${val}` : val;
    }
  }
  return { ...node.data, _wired: wired };
}

// ---- node execution (Trigger.dev or local fallback) -----------------------

async function runNode(
  node: AnyNode,
  inputs: Record<string, unknown>,
): Promise<Record<string, string>> {
  const wired = (inputs._wired as Record<string, string>) ?? {};

  if (node.type === "crop-image") {
    const imageUrl = wired["inputImage"] ?? (node.data.inputImageUrl as string) ?? "";
    const payload = {
      imageUrl,
      x: Number(node.data.x ?? 0),
      y: Number(node.data.y ?? 0),
      width: Number(node.data.width ?? 100),
      height: Number(node.data.height ?? 100),
    };
    const { outputImageUrl } = await dispatchCrop(payload);
    return { outputImage: outputImageUrl };
  }

  if (node.type === "gemini") {
    const prompt = wired["prompt"] ?? (node.data.prompt as string) ?? "";
    const systemPrompt =
      wired["systemPrompt"] ?? (node.data.systemPrompt as string) ?? "";
    const imageField = wired["image"];
    const images = imageField
      ? imageField.split("\u0000").map((url) => ({ url }))
      : [];
    const settings = (node.data.settings as { temperature?: number; maxOutputTokens?: number }) ?? {};
    const { text } = await dispatchGemini({
      model: (node.data.model as string) ?? "gemini-3.1-pro",
      prompt,
      systemPrompt,
      images,
      temperature: settings.temperature,
      maxOutputTokens: settings.maxOutputTokens,
    });
    return { response: text };
  }

  return {};
}

// Trigger a task from a non-task context (API route) and poll until it
// finishes. `triggerAndWait` can only be used inside another task.run(), so
// from a normal server request we trigger then poll the run status.
async function triggerAndPoll(
  taskId: string,
  payload: unknown,
): Promise<unknown> {
  const { tasks, runs } = await import("@trigger.dev/sdk/v3");
  const handle = await tasks.trigger(taskId, payload);

  const deadline = Date.now() + 9 * 60 * 1000; // 9 min ceiling
  while (Date.now() < deadline) {
    const run = await runs.retrieve(handle.id);
    if (run.status === "COMPLETED") return run.output;
    if (
      run.status === "FAILED" ||
      run.status === "CANCELED" ||
      run.status === "CRASHED" ||
      run.status === "SYSTEM_FAILURE" ||
      run.status === "INTERRUPTED" ||
      run.status === "TIMED_OUT"
    ) {
      throw new Error(`Task ${taskId} ${run.status}`);
    }
    await new Promise((r) => setTimeout(r, 1500)); // poll every 1.5s
  }
  throw new Error(`Task ${taskId} timed out while polling`);
}

async function dispatchCrop(payload: {
  imageUrl: string; x: number; y: number; width: number; height: number;
}): Promise<{ outputImageUrl: string }> {
  if (useTrigger()) {
    const out = await triggerAndPoll("crop-image", payload);
    return out as { outputImageUrl: string };
  }
  // Local fallback — still honor the mandatory 30s delay, pass image through.
  await new Promise((r) => setTimeout(r, 30_000));
  return { outputImageUrl: payload.imageUrl };
}

async function dispatchGemini(payload: {
  model: string; prompt: string; systemPrompt?: string;
  images?: { url: string }[]; temperature?: number; maxOutputTokens?: number;
}): Promise<{ text: string }> {
  if (useTrigger()) {
    const out = await triggerAndPoll("gemini", payload);
    return out as { text: string };
  }
  // Local fallback — call Gemini directly from the server.
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) {
    return { text: "[No GOOGLE_GENERATIVE_AI_API_KEY set — placeholder output]" };
  }
  const { GoogleGenerativeAI } = await import("@google/generative-ai");
  const genAI = new GoogleGenerativeAI(apiKey);
  const map: Record<string, string> = {
    "gemini-3.1-pro": "gemini-1.5-pro",
    "gemini-3.1-flash": "gemini-1.5-flash",
    "gemini-2.5-pro": "gemini-1.5-pro",
    "gemini-2.5-flash": "gemini-1.5-flash",
  };
  const model = genAI.getGenerativeModel({
    model: map[payload.model] ?? "gemini-1.5-flash",
    ...(payload.systemPrompt ? { systemInstruction: payload.systemPrompt } : {}),
    generationConfig: {
      temperature: payload.temperature ?? 1,
      maxOutputTokens: payload.maxOutputTokens ?? 2048,
    },
  });
  const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [
    { text: payload.prompt || "" },
  ];
  for (const img of payload.images ?? []) {
    if (img.url.startsWith("data:")) {
      const [meta, b64] = img.url.split(",");
      const mimeType = meta.slice(5).split(";")[0] || "image/png";
      parts.push({ inlineData: { data: b64 ?? "", mimeType } });
    }
  }
  const result = await model.generateContent(parts);
  return { text: result.response.text() };
}

// ---- persistence ----------------------------------------------------------

async function persistNodeRun(
  runId: string,
  node: AnyNode,
  status: "success" | "failed",
  inputs: Record<string, unknown> | null,
  output: Record<string, string> | null,
  error: string | null,
  durationMs?: number,
) {
  await prisma.nodeRun.create({
    data: {
      runId,
      nodeId: node.id,
      nodeKind: node.type,
      status,
      inputs: (inputs ? sanitize(inputs) : undefined) as object | undefined,
      output: (output ?? undefined) as object | undefined,
      error: error ?? undefined,
      finishedAt: new Date(),
      durationMs,
    },
  });
}

// Strip internal fields + truncate large data URLs before persisting.
function sanitize(obj: Record<string, unknown>): Record<string, unknown> {
  const clone: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === "_wired") continue;
    if (typeof v === "string" && v.startsWith("data:") && v.length > 200) {
      clone[k] = `${v.slice(0, 60)}…[truncated]`;
    } else {
      clone[k] = v;
    }
  }
  return clone;
}