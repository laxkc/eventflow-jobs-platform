"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { applyToJob, type JobCard } from "@/lib/api";
import { useToast } from "@/components/Toaster";

export function ApplyModal({
  job,
  open,
  onClose,
}: {
  job: JobCard;
  open: boolean;
  onClose: (applied?: boolean) => void;
}) {
  const qc = useQueryClient();
  const { push } = useToast();
  const [coverLetter, setCoverLetter] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);

  const apply = useMutation({
    mutationFn: () => applyToJob(job.id, coverLetter.trim()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["applications"] });
      push({ title: "Applied", body: `${job.company.name} · ${job.title}` });
      setCoverLetter("");
      onClose(true);
    },
    onError: (e) => {
      push({ title: "Couldn't apply", body: (e as Error).message });
    },
  });

  // Esc to close
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(false);
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-lg rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-xl"
      >
        <header className="flex items-start justify-between p-5 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <h2 id="apply-modal-title" className="text-lg font-semibold">
              Apply to {job.title}
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {job.company.name} · {job.location}
            </p>
          </div>
          <button
            onClick={() => onClose(false)}
            aria-label="Close"
            className="rounded-md p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <form
          className="p-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            apply.mutate();
          }}
        >
          <div>
            <label
              htmlFor="cover_letter"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1"
            >
              Cover letter <span className="text-zinc-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="cover_letter"
              rows={6}
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
              placeholder="Why this role? What would you bring?"
              autoFocus
              className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="mt-1 text-xs text-zinc-500">
              {coverLetter.length} characters
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => onClose(false)}
              className="rounded-md border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={apply.isPending}
              className="rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {apply.isPending ? "Applying…" : "Apply"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
