"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useTransition } from "react";
import { listJobs, listMyApplications, type JobFilters as Filters } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { readFilters, writeFilters } from "@/lib/filters";
import { JobCard } from "@/components/jobs/JobCard";
import { JobFilters } from "@/components/jobs/JobFilters";
import { JobCardSkeleton } from "@/components/ui/Skeleton";

function JobsPageInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const [, startTransition] = useTransition();
  const { accessToken, hydrated } = useAuth();
  const authed = !!accessToken;

  const filters = useMemo<Filters>(() => readFilters(sp), [sp]);

  const setFilters = (next: Filters) => {
    const qs = writeFilters(next);
    startTransition(() => {
      router.replace(qs ? `/jobs?${qs}` : "/jobs");
    });
  };

  const jobs = useQuery({
    queryKey: ["jobs", filters],
    queryFn: () => listJobs(filters),
  });

  const apps = useQuery({
    queryKey: ["applications"],
    queryFn: listMyApplications,
    enabled: authed,
  });

  const appliedJobIds = useMemo(
    () => new Set((apps.data ?? []).map((a) => a.job_id)),
    [apps.data]
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-8">
      <JobFilters
        value={filters}
        onChange={setFilters}
        totalCount={jobs.data?.length ?? 0}
      />

      <section className="space-y-3">
        <header className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">
            {jobs.isLoading ? "Loading roles…" : `${jobs.data?.length ?? 0} open roles`}
          </h1>
          <select
            value={filters.sort ?? "newest"}
            onChange={(e) => setFilters({ ...filters, sort: e.target.value as Filters["sort"] })}
            className="rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-sm"
          >
            <option value="newest">Newest</option>
            <option value="salary_desc">Highest salary</option>
          </select>
        </header>

        {jobs.isLoading && (
          <div className="space-y-3">
            <JobCardSkeleton />
            <JobCardSkeleton />
            <JobCardSkeleton />
          </div>
        )}

        {jobs.error && (
          <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950 dark:border-red-900 p-4 text-sm text-red-800 dark:text-red-300">
            Couldn&apos;t load jobs. {(jobs.error as Error).message}{" "}
            <button onClick={() => jobs.refetch()} className="underline ml-1">
              Retry
            </button>
          </div>
        )}

        {jobs.data && jobs.data.length === 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-8 text-center text-zinc-600 dark:text-zinc-400">
            No matches. Try removing a filter.
          </div>
        )}

        <div className="space-y-3">
          {jobs.data?.map((j) => (
            <JobCard
              key={j.id}
              job={j}
              applied={hydrated && appliedJobIds.has(j.id)}
              // No `onApply` override -> JobCard opens its built-in ApplyModal,
              // unless the user isn't logged in and clicks Apply, in which case we
              // intercept and bounce to /login?next=
              onApply={
                hydrated && !authed
                  ? () => router.push(`/login?next=/jobs/${j.id}`)
                  : undefined
              }
            />
          ))}
        </div>
      </section>
    </div>
  );
}

export default function JobsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-8">
          <div />
          <div className="space-y-3">
            <JobCardSkeleton />
            <JobCardSkeleton />
            <JobCardSkeleton />
          </div>
        </div>
      }
    >
      <JobsPageInner />
    </Suspense>
  );
}
