"use client";

import { useRef, useState, useCallback } from "react";
import Uppy from "@uppy/core";
import Transloadit from "@uppy/transloadit";

export function TransloaditUpload({
  label = "Upload Image",
  onUploaded,
}: {
  label?: string;
  onUploaded: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "error">("idle");

  const handleFile = useCallback(
    async (file: File) => {
      setStatus("uploading");
      const uppy = new Uppy({ autoProceed: true, allowMultipleUploadBatches: false })
        .use(Transloadit, {
          assemblyOptions: async () => {
            const res = await fetch("/api/transloadit-params", { method: "POST" });
            if (!res.ok) throw new Error("Could not get upload params");
            const { params, signature } = await res.json();
            return { params: JSON.parse(params), signature };
          },
          waitForEncoding: true,
        });

      uppy.on("transloadit:complete", (assembly) => {
        const results = assembly.results ?? {};
        const firstStepKey = Object.keys(results).find((k) => k !== ":original");
        const out =
          (firstStepKey && results[firstStepKey]?.[0]?.ssl_url) ||
          results[":original"]?.[0]?.ssl_url ||
          "";
        if (out) onUploaded(out);
        setStatus("idle");
        uppy.destroy();
      });

      uppy.on("error", () => {
        setStatus("error");
        uppy.destroy();
      });

      try {
        uppy.addFile({ name: file.name, type: file.type, data: file });
      } catch {
        setStatus("error");
      }
    },
    [onUploaded],
  );

  return (
    <div
      className="nf-upload"
      onClick={() => status !== "uploading" && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />
      <span className="nf-upload__cta">
        {status === "uploading"
          ? "Uploading…"
          : status === "error"
            ? "Upload failed — retry"
            : `⬆ ${label}`}
      </span>
    </div>
  );
}
