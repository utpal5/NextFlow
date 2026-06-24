"use client";

import { useMemo, useState } from "react";
import { Search, Crop, Sparkles } from "lucide-react";
import type { NodeKind } from "@/types/workflow";

// ---------------------------------------------------------------------------
// The bottom + picker. Categories match the Galaxy.ai reference
// (Recent / Image / Video / Audio / Others). For the trial only Crop Image
// and Gemini 3.1 Pro are functional; the rest render as disabled "coming soon".
// ---------------------------------------------------------------------------

type Category = "Recent" | "Image" | "Video" | "Audio" | "Others";
const CATEGORIES: Category[] = ["Recent", "Image", "Video", "Audio", "Others"];

interface PickerItem {
  kind: NodeKind | "soon";
  name: string;
  desc: string;
  category: Category[];
  icon: React.ReactNode;
  enabled: boolean;
}

const ITEMS: PickerItem[] = [
  {
    kind: "crop-image",
    name: "Crop Image",
    desc: "Crop an image by percentage region",
    category: ["Recent", "Image"],
    icon: <Crop size={16} />,
    enabled: true,
  },
  {
    kind: "gemini",
    name: "Gemini 3.1 Pro",
    desc: "Multimodal LLM — text, vision, audio",
    category: ["Recent", "Others"],
    icon: <Sparkles size={16} />,
    enabled: true,
  },
  // Disabled placeholders so categories aren't empty (UI parity only).
  { kind: "soon", name: "Generate Image", desc: "Coming soon", category: ["Image"], icon: <Crop size={16} />, enabled: false },
  { kind: "soon", name: "Generate Video", desc: "Coming soon", category: ["Video"], icon: <Crop size={16} />, enabled: false },
  { kind: "soon", name: "Transcribe Audio", desc: "Coming soon", category: ["Audio"], icon: <Crop size={16} />, enabled: false },
];

export function NodePicker({
  onPick,
  onClose,
}: {
  onPick: (kind: NodeKind) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<Category>("Recent");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ITEMS.filter((it) => {
      const inCat = q ? true : it.category.includes(cat);
      const matches = q
        ? it.name.toLowerCase().includes(q) || it.desc.toLowerCase().includes(q)
        : true;
      return inCat && matches;
    });
  }, [query, cat]);

  return (
    <>
      <div className="nf-picker__backdrop" onClick={onClose} />
      <div className="nf-picker" role="dialog">
        <div className="nf-picker__search">
          <Search size={15} />
          <input
            autoFocus
            placeholder="Search nodes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {!query && (
          <div className="nf-picker__tabs">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                className={`nf-picker__tab ${cat === c ? "is-active" : ""}`}
                onClick={() => setCat(c)}
              >
                {c}
              </button>
            ))}
          </div>
        )}
        <div className="nf-picker__list">
          {filtered.length === 0 && (
            <div className="nf-picker__empty">No matching nodes</div>
          )}
          {filtered.map((it, i) => (
            <button
              key={i}
              className={`nf-picker__item ${it.enabled ? "" : "is-disabled"}`}
              disabled={!it.enabled}
              onClick={() => {
                if (it.enabled && it.kind !== "soon") {
                  onPick(it.kind as NodeKind);
                  onClose();
                }
              }}
            >
              <span className="nf-picker__icon">{it.icon}</span>
              <span className="nf-picker__meta">
                <span className="nf-picker__name">{it.name}</span>
                <span className="nf-picker__desc">{it.desc}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
