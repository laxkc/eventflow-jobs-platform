"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { listMyApplications } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { statusColor } from "@/lib/format";

export default function ApplicationsPage() {
  const router = useRouter();
  const { accessToken, hydrated } = useAuth();

  useEffect(() => {
    if (hydrated && !accessToken) router.replace("/login?next=/applications");
  }, [hydrated, accessToken, router]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["applications"],
    queryFn: listMyApplications,
    enabled: !!accessToken,
  });

  if (!hydrated || !accessToken) return null;
  if (isLoading) return <div>Loading…</div>;
  if (error) return <div className="text-red-600">{(error as Error).message}</div>;

  if (!data?.length)
    return (
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-8 text-center space-y-3">
        <div className="text-zinc-600 dark:text-zinc-400">
          You haven&apos;t applied to any jobs yet.
        </div>
        <Link
          href="/jobs"
          className="inline-flex rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-medium"
        >
          Browse jobs →
        </Link>
      </div>
    );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">My applications</h1>
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
        {data.map((a) => {
          const c = statusColor(a.status);
          return (
            <li key={a.id} className="p-4 flex items-center justify-between">
              <div>
                <div className="text-sm text-zinc-500 dark:text-zinc-400">Job</div>
                <Link
                  href={`/jobs/${a.job_id}`}
                  className="font-mono text-xs hover:underline"
                >
                  {a.job_id}
                </Link>
              </div>
              <span
                className={`rounded-full ring-1 ${c.bg} ${c.fg} ${c.ring} px-2 py-0.5 text-xs uppercase tracking-wide`}
              >
                {a.status}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
