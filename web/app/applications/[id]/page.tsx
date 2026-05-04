"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect } from "react";
import { ArrowLeft, MapPin } from "lucide-react";
import { getApplication } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { workModeLabel } from "@/lib/format";
import { CompanyLogo } from "@/components/jobs/CompanyLogo";
import { StatusPill } from "@/components/applications/StatusPill";
import { StatusTimeline } from "@/components/applications/StatusTimeline";
import { Skeleton } from "@/components/ui/Skeleton";

export default function ApplicationDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(props.params);
  const router = useRouter();
  const { accessToken, hydrated } = useAuth();

  useEffect(() => {
    if (hydrated && !accessToken)
      router.replace(`/login?next=/applications/${id}`);
  }, [hydrated, accessToken, id, router]);

  const app = useQuery({
    queryKey: ["application", id],
    queryFn: () => getApplication(id),
    enabled: !!accessToken,
  });

  if (!hydrated || !accessToken) return null;

  if (app.isLoading) {
    return (
      <div className="max-w-3xl space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (app.error)
    return (
      <div className="text-red-700 dark:text-red-400">
        {(app.error as Error).message}{" "}
        <Link href="/applications" className="underline">
          Back to applications
        </Link>
      </div>
    );

  if (!app.data) return null;
  const a = app.data;
  const job = a.job;

  return (
    <article className="max-w-3xl space-y-6">
      <button
        onClick={() => router.back()}
        className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      <header className="flex items-start gap-4">
        {job && <CompanyLogo company={job.company} size={56} />}
        <div className="flex-1 min-w-0">
          {job && (
            <div className="text-sm text-zinc-600 dark:text-zinc-400">
              {job.company.name}
            </div>
          )}
          <h1 className="text-2xl font-semibold">{job?.title ?? "Application"}</h1>
          {job && (
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {job.location}
              </span>
              <span>·</span>
              <span>{workModeLabel(job.work_mode)}</span>
            </div>
          )}
          <div className="mt-3">
            <StatusPill status={a.status} size="md" />
          </div>
        </div>
      </header>

      {job && (
        <div>
          <Link
            href={`/jobs/${job.id}`}
            className="text-sm text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            View role details →
          </Link>
        </div>
      )}

      {a.cover_letter && (
        <section className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-5">
          <h2 className="text-lg font-semibold mb-2">Your cover letter</h2>
          <p className="whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">
            {a.cover_letter}
          </p>
        </section>
      )}

      <section>
        <h2 className="text-lg font-semibold mb-3">Status history</h2>
        <StatusTimeline history={a.history} />
      </section>
    </article>
  );
}
