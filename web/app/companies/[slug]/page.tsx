"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { getCompany, listMyApplications } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CompanyLogo } from "@/components/jobs/CompanyLogo";
import { JobCard } from "@/components/jobs/JobCard";
import { Markdown } from "@/components/ui/Markdown";
import { Skeleton } from "@/components/ui/Skeleton";

export default function CompanyDetailPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(props.params);
  const router = useRouter();
  const { accessToken, hydrated } = useAuth();

  const q = useQuery({ queryKey: ["company", slug], queryFn: () => getCompany(slug) });
  const apps = useQuery({
    queryKey: ["applications"],
    queryFn: listMyApplications,
    enabled: !!accessToken,
  });
  const appliedIds = new Set((apps.data ?? []).map((a) => a.job_id));

  if (q.isLoading) {
    return (
      <div className="max-w-3xl space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (q.error)
    return (
      <div className="text-red-700 dark:text-red-400">
        {(q.error as Error).message}{" "}
        <Link href="/companies" className="underline">
          Back to companies
        </Link>
      </div>
    );

  if (!q.data) return null;
  const c = q.data;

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
        <CompanyLogo company={c} size={64} />
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-semibold">{c.name}</h1>
          {(c.industry || c.size) && (
            <div className="text-sm text-zinc-600 dark:text-zinc-400">
              {[c.industry, c.size].filter(Boolean).join(" · ")}
            </div>
          )}
          {c.website && (
            <a
              href={c.website}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-sm text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              {c.website.replace(/^https?:\/\//, "")}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </header>

      {c.description_md && (
        <section>
          <Markdown>{c.description_md}</Markdown>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          Open roles{" "}
          <span className="text-sm text-zinc-500 font-normal">({c.open_roles.length})</span>
        </h2>
        {c.open_roles.length === 0 ? (
          <p className="text-zinc-600 dark:text-zinc-400">No open roles right now.</p>
        ) : (
          c.open_roles.map((j) => (
            <JobCard
              key={j.id}
              job={j}
              applied={hydrated && appliedIds.has(j.id)}
              onApply={
                hydrated && !accessToken
                  ? () => router.push(`/login?next=/jobs/${j.id}`)
                  : undefined
              }
            />
          ))
        )}
      </section>
    </article>
  );
}
