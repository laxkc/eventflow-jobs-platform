"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { listMyApplications } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ApplicationKanban } from "@/components/applications/ApplicationKanban";
import { Skeleton } from "@/components/ui/Skeleton";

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

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-7 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      </div>
    );
  }

  if (error) return <div className="text-red-600">{(error as Error).message}</div>;

  if (!data?.length)
    return (
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-10 text-center space-y-3">
        <div className="text-2xl">🎯</div>
        <h1 className="text-lg font-semibold">No applications yet</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          When you apply to a role, it&apos;ll show up here.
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
    <div className="space-y-4">
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">My applications</h1>
        <span className="text-sm text-zinc-500">{data.length} total</span>
      </header>
      <ApplicationKanban applications={data} />
    </div>
  );
}
