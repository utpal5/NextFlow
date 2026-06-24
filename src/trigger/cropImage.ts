import { task, wait, logger } from "@trigger.dev/sdk/v3";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { writeFile, readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CropPayload, CropResult } from "./types";

const execFileAsync = promisify(execFile);

// ---------------------------------------------------------------------------
// Crop Image task.
//
// HARD REQUIREMENT (from spec): this task must await at least 30 seconds before
// returning. Implemented with Trigger.dev's `wait.for` so the run is
// checkpointed/suspended (not billed for the idle time) and resumes after 30s.
//
// The crop itself uses FFmpeg with percentage-based geometry. Input may be a
// remote URL or a data URL; output is returned as a data URL so it renders
// inline without needing object storage for the trial.
// ---------------------------------------------------------------------------
export const cropImageTask = task({
  id: "crop-image",
  maxDuration: 300,
  run: async (payload: CropPayload): Promise<CropResult> => {
    logger.info("crop-image: starting", { ...payload });

    // 1) MANDATORY 30s artificial delay — do not remove.
    await wait.for({ seconds: 30 });

    // 2) Fetch the input image bytes.
    const inputBytes = await fetchImageBytes(payload.imageUrl);

    const dir = await mkdtemp(join(tmpdir(), "crop-"));
    const inPath = join(dir, "in.img");
    const outPath = join(dir, "out.png");
    try {
      await writeFile(inPath, inputBytes);

      // 3) FFmpeg percentage crop. iw/ih are input width/height; we convert the
      //    0..100 percentages into pixel expressions FFmpeg evaluates at runtime.
      const x = clamp(payload.x);
      const y = clamp(payload.y);
      const w = clamp(payload.width);
      const h = clamp(payload.height);
      const filter = `crop=iw*${w / 100}:ih*${h / 100}:iw*${x / 100}:ih*${y / 100}`;

      await execFileAsync("ffmpeg", [
        "-y",
        "-i", inPath,
        "-vf", filter,
        outPath,
      ]);

      const outBytes = await readFile(outPath);
      const outputImageUrl = `data:image/png;base64,${outBytes.toString("base64")}`;
      logger.info("crop-image: done", { bytes: outBytes.length });
      return { outputImageUrl };
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
});

function clamp(n: number): number {
  return Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));
}

async function fetchImageBytes(url: string): Promise<Buffer> {
  if (url.startsWith("data:")) {
    const base64 = url.split(",")[1] ?? "";
    return Buffer.from(base64, "base64");
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch image: ${res.status}`);
  const ab = await res.arrayBuffer();
  return Buffer.from(ab);
}
