"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { applyToJob, listMyApplications, listSaved } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { JobCard } from "@/components/jobs/JobCard";
import { Skeleton } from "@/components/ui/Skeleton";

export default function SavedPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, hydrated } = useAuth();

  useEffect(() => {
    if (hydrated && !accessToken) router.replace("/login?next=/saved");
  }, [hydrated, accessToken, router]);

  const saved = useQuery({
    queryKey: ["saved"],
    queryFn: listSaved,
    enabled: !!accessToken,
  });
  const apps = useQuery({
    queryKey: ["applications"],
    queryFn: listMyApplications,
    enabled: !!accessToken,
  });
  const appliedJobIds = new Set((apps.data ?? []).map((a) => a.job_id));

  const apply = useMutation({
    mutationFn: (jobId: string) => applyToJob(jobId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["applications"] }),
  });

  if (!hydrated || !accessToken) return null;
  if (saved.isLoading) return <Skeleton className="h-32" />;
  if (saved.error) return <div className="text-red-600">{(saved.error as Error).message}</div>;

  if (!saved.data?.length)
    return (
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-10 text-center space-y-3">
        <div className="text-2xl">🔖</div>
        <h1 className="text-lg font-semibold">Nothing saved yet</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Tap the bookmark on any role to keep it for later.
        </p>
        <Link
          href="/jobs"
          className="inline-flex rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-medium"
        >
          Browse jobs →
        </Link>
      </div>
    );

  return (
    <div className="space-y-3">
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">Saved roles</h1>
        <span className="text-sm text-zinc-500">{saved.data.length}</span>
      </header>
      {saved.data.map((s) => (
        <JobCard
          key={s.job_id}
          job={s.job}
          applied={appliedJobIds.has(s.job_id)}
          onApply={(id) => apply.mutate(id)}
          applying={apply.isPending && apply.variables === s.job_id}
        />
      ))}
    </div>
  );
}
