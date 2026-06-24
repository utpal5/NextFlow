import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import crypto from "node:crypto";

export async function POST() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const key = process.env.NEXT_PUBLIC_TRANSLOADIT_KEY;
  const secret = process.env.TRANSLOADIT_SECRET;
  const templateId = process.env.TRANSLOADIT_TEMPLATE_ID;
  if (!key || !secret) {
    return NextResponse.json({ error: "Transloadit keys not configured" }, { status: 500 });
  }

  const expires = new Date(Date.now() + 60 * 60 * 1000)
    .toISOString().replace(/\.\d+Z$/, "+00:00");

  const params = {
    auth: { key, expires, nonce: crypto.randomUUID() },
    ...(templateId
      ? { template_id: templateId }
      : {
          steps: {
            ":original": { robot: "/upload/handle" },
            optimized: {
              use: ":original",
              robot: "/image/resize",
              imagemagick_stack: "v3.0.0",
              format: "png",
              width: 1600,
              height: 1600,
              resize_strategy: "fit",
            },
          },
        }),
  };

  const paramsString = JSON.stringify(params);
  const signature =
    "sha384:" + crypto.createHmac("sha384", secret).update(paramsString).digest("hex");

  return NextResponse.json({ params: paramsString, signature });
}
