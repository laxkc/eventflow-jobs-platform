"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";

export function LinksInput({
  value,
  onChange,
}: {
  value: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}) {
  const entries = Object.entries(value);
  const [labelDraft, setLabelDraft] = useState("");
  const [urlDraft, setUrlDraft] = useState("");

  const commit = () => {
    const l = labelDraft.trim();
    const u = urlDraft.trim();
    if (!l || !u) return;
    onChange({ ...value, [l]: u });
    setLabelDraft("");
    setUrlDraft("");
  };

  const remove = (label: string) => {
    const copy = { ...value };
    delete copy[label];
    onChange(copy);
  };

  return (
    <div className="space-y-2">
      {entries.length > 0 && (
        <ul className="space-y-1">
          {entries.map(([label, url]) => (
            <li
              key={label}
              className="flex items-center gap-2 rounded-md border border-zinc-200 dark:border-zinc-800 px-2 py-1 text-sm"
            >
              <span className="font-medium w-28 truncate">{label}</span>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 truncate text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                {url}
              </a>
              <button
                type="button"
                onClick={() => remove(label)}
                aria-label={`Remove ${label}`}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          value={labelDraft}
          onChange={(e) => setLabelDraft(e.target.value)}
          placeholder="GitHub"
          className="w-32 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-sm"
        />
        <input
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            }
          }}
          placeholder="https://github.com/you"
          className="flex-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-sm"
        />
        <button
          type="button"
          onClick={commit}
          className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2 py-1 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-900"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </div>
    </div>
  );
}
