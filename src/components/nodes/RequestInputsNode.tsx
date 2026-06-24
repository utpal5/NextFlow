"use client";

import { memo, useState } from "react";
import { type NodeProps, type Node } from "@xyflow/react";
import { Pencil, Trash2 } from "lucide-react";
import { NodeShell, HandleRow } from "./NodeShell";
import { TransloaditUpload } from "./TransloaditUpload";
import { PORT_COLOR } from "@/types/workflow";
import type { RequestInputsData, InputField, NodeMeta } from "@/types/workflow";

type Data = RequestInputsData & NodeMeta & Record<string, unknown> & {
  onChange?: (next: RequestInputsData) => void;
  onRun?: () => void;
};


function RequestInputsNodeImpl({ data, selected }: NodeProps<Node<Data>>) {
  const [editingId, setEditingId] = useState<string | null>(null);

  const update = (fields: InputField[]) =>
    data.onChange?.({ kind: "request-inputs", label: data.label, fields });

  const addField = (kind: InputField["kind"]) => {
    const count = data.fields.filter((f) => f.kind === kind).length;
    const base = kind === "text_field" ? "text_field" : "image_field";
    const name = count === 0 ? base : `${base}_${count + 1}`;
    update([
      ...data.fields,
      { id: crypto.randomUUID(), name, kind, value: "" },
    ]);
  };

  const setValue = (id: string, value: string) =>
    update(data.fields.map((f) => (f.id === id ? { ...f, value } : f)));
  const setName = (id: string, name: string) =>
    update(data.fields.map((f) => (f.id === id ? { ...f, name } : f)));
  const remove = (id: string) =>
    update(data.fields.filter((f) => f.id !== id));

  return (
    <NodeShell
      title={data.label}
      status={data.status}
      selected={selected}
      onRun={data.onRun}
      width={250}
    >
      {data.fields.map((f) => {
        return (
          <div key={f.id} className="nf-field">
            <HandleRow
              handleId={`field:${f.id}`}
              type={f.kind === "text_field" ? "text" : "image"}
              side="right"
            >
              <div className="nf-field__head" style={{ width: "100%" }}>
                <span
                  className="nf-dot"
                  style={{
                    background:
                      PORT_COLOR[f.kind === "text_field" ? "text" : "image"],
                  }}
                />
                {editingId === f.id ? (
                  <input
                    className="nf-field__nameedit"
                    value={f.name}
                    autoFocus
                    onChange={(e) => setName(f.id, e.target.value)}
                    onBlur={() => setEditingId(null)}
                    onKeyDown={(e) => e.key === "Enter" && setEditingId(null)}
                  />
                ) : (
                  <span className="nf-field__name">{f.name}</span>
                )}
                <button
                  className="nf-iconbtn nf-iconbtn--xs"
                  onClick={() => setEditingId(f.id)}
                >
                  <Pencil size={11} />
                </button>
                <button
                  className="nf-iconbtn nf-iconbtn--xs"
                  onClick={() => remove(f.id)}
                >
                  <Trash2 size={11} />
                </button>
              </div>
            </HandleRow>
            {f.kind === "text_field" ? (
              <textarea
                className="nf-textarea"
                rows={3}
                value={f.value}
                placeholder="Enter text…"
                onChange={(e) => setValue(f.id, e.target.value)}
              />
            ) : f.value ? (
              <div className="nf-upload nf-upload--has">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.value} alt={f.name} className="nf-upload__prev" />
                <button className="nf-upload__replace" onClick={() => setValue(f.id, "")}>
                  Replace
                </button>
              </div>
            ) : (
              <TransloaditUpload onUploaded={(url) => setValue(f.id, url)} />
            )}
          </div>
        );
      })}

      <div className="nf-addfield">
        <button className="nf-addfield__btn" onClick={() => addField("text_field")}>
          + Text field
        </button>
        <button className="nf-addfield__btn" onClick={() => addField("image_field")}>
          + Image field
        </button>
      </div>
    </NodeShell>
  );
}

export const RequestInputsNode = memo(RequestInputsNodeImpl);
