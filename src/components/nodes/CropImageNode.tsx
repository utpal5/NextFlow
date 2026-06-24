"use client";

import { memo } from "react";
import { useStore, type NodeProps, type Node } from "@xyflow/react";
import { RotateCcw } from "lucide-react";
import { NodeShell, HandleRow } from "./NodeShell";
import { CROP_INPUTS } from "@/lib/ports";
import type { CropImageData, NodeMeta } from "@/types/workflow";

type Data = CropImageData & NodeMeta & Record<string, unknown> & {
  onChange?: (next: CropImageData) => void;
  onRun?: () => void;
};

type SliderKey = "x" | "y" | "width" | "height";
const SLIDERS: { key: SliderKey; label: string; def: number }[] = [
  { key: "x", label: "X Position (%)", def: 0 },
  { key: "y", label: "Y Position (%)", def: 0 },
  { key: "width", label: "Width (%)", def: 100 },
  { key: "height", label: "Height (%)", def: 100 },
];

function CropImageNodeImpl({ id, data, selected }: NodeProps<Node<Data>>) {
  // Detect whether the Input Image handle is connected -> grey out manual field.
  const imageConnected = useStore((s) =>
    s.edges.some((e) => e.target === id && e.targetHandle === "inputImage"),
  );

  const patch = (p: Partial<CropImageData>) =>
    data.onChange?.({ ...data, ...p });

  const setNum = (k: SliderKey, v: number) =>
    patch({ [k]: Math.min(100, Math.max(0, v)) } as Partial<CropImageData>);

  return (
    <NodeShell
      title={data.label}
      status={data.status}
      selected={selected}
      onRun={data.onRun}
      width={250}
      footer={<span className="nf-tokens">~0.000 M</span>}
    >
      {/* Input Image */}
      <HandleRow handleId="inputImage" type="image" side="left">
        <div className="nf-portrow" style={{ width: "100%" }}>
          <div className="nf-portrow__label">
            {CROP_INPUTS[0].label}<span className="nf-required">*</span>
          </div>
          <div className={`nf-upload nf-upload--sm ${imageConnected ? "is-disabled" : ""}`}>
            <span className="nf-upload__cta">⬆ Upload Image</span>
          </div>
        </div>
      </HandleRow>

      {/* Sliders */}
      {SLIDERS.map((s) => (
        <div key={s.key} className="nf-slider">
          <span className="nf-dot nf-dot--pink" />
          <label className="nf-slider__label">{s.label}</label>
          <input
            type="range"
            min={0}
            max={100}
            value={data[s.key]}
            onChange={(e) => setNum(s.key, Number(e.target.value))}
            className="nf-slider__range"
          />
          <input
            type="number"
            min={0}
            max={100}
            value={data[s.key]}
            onChange={(e) => setNum(s.key, Number(e.target.value))}
            className="nf-slider__num"
          />
          <button
            className="nf-iconbtn nf-iconbtn--xs"
            onClick={() => setNum(s.key, s.def)}
            title="Reset"
          >
            <RotateCcw size={11} />
          </button>
          <button className="nf-addbtn nf-addbtn--xs">+</button>
        </div>
      ))}

      {/* Output */}
      <HandleRow handleId="outputImage" type="image" side="right">
        <div style={{ width: "100%" }}>
          <div className="nf-section">Output Image</div>
          <div className="nf-result">
            {data.outputImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.outputImageUrl} alt="output" className="nf-result__img" />
            ) : (
              <span className="nf-result__empty">No output yet</span>
            )}
          </div>
        </div>
      </HandleRow>
    </NodeShell>
  );
}

export const CropImageNode = memo(CropImageNodeImpl);
