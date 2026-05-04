"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { listSaved, saveJob, unsaveJob } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export function SaveButton({ jobId, className = "" }: { jobId: string; className?: string }) {
  const qc = useQueryClient();
  const router = useRouter();
  const { accessToken, hydrated } = useAuth();
  const authed = !!accessToken;

  const saved = useQuery({
    queryKey: ["saved"],
    queryFn: listSaved,
    enabled: authed,
  });
  const isSaved = (saved.data ?? []).some((s) => s.job_id === jobId);

  const toggle = useMutation({
    mutationFn: () => (isSaved ? unsaveJob(jobId) : saveJob(jobId)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saved"] }),
  });

  if (!hydrated) return null;

  const onClick = () => {
    if (!authed) {
      router.push(`/login?next=/jobs/${jobId}`);
      return;
    }
    toggle.mutate();
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isSaved ? "Remove from saved" : "Save job"}
      aria-pressed={isSaved}
      disabled={toggle.isPending}
      className={`inline-flex items-center justify-center rounded-md p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
        isSaved ? "text-emerald-600" : "text-zinc-500"
      } disabled:opacity-50 ${className}`}
    >
      {isSaved ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
    </button>
  );
}
