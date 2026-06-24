"use client";

import { memo } from "react";
import { type NodeProps, type Node } from "@xyflow/react";
import { Pencil, Trash2, Download } from "lucide-react";
import { NodeShell, HandleRow } from "./NodeShell";
import type { ResponseData, NodeMeta } from "@/types/workflow";

type Data = ResponseData & NodeMeta & Record<string, unknown> & {
  onChange?: (next: ResponseData) => void;
  onRun?: () => void;
};

function ResponseNodeImpl({ data, selected }: NodeProps<Node<Data>>) {
  return (
    <NodeShell
      title={data.label}
      status={data.status}
      selected={selected}
      onRun={data.onRun}
      width={240}
    >
      {/* Single result input at the top */}
      <HandleRow handleId="result" type="text" side="left">
        <div className="nf-portrow__label nf-portrow__label--result">result</div>
      </HandleRow>

      {data.collected.length === 0 ? (
        <div className="nf-result">
          <span className="nf-result__empty">No output yet</span>
        </div>
      ) : (
        data.collected.map((item) => (
          <div key={item.id} className="nf-collected">
            <div className="nf-collected__head">
              <span className="nf-collected__label">{item.label}</span>
              <button className="nf-iconbtn nf-iconbtn--xs"><Pencil size={11} /></button>
              <button className="nf-iconbtn nf-iconbtn--xs"><Trash2 size={11} /></button>
            </div>
            <div className="nf-result">
              {item.value ? (
                <p className="nf-result__text">{item.value}</p>
              ) : (
                <span className="nf-result__empty">No output yet</span>
              )}
            </div>
          </div>
        ))
      )}

      <button className="nf-export"><Download size={12} /> Export result</button>
    </NodeShell>
  );
}

export const ResponseNode = memo(ResponseNodeImpl);
