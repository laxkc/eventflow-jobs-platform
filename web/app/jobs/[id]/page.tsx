"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
} from "lucide-react";
import { getJob, listMyApplications } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  employmentLabel,
  formatSalary,
  levelLabel,
  timeAgo,
  workModeLabel,
} from "@/lib/format";
import { CompanyLogo } from "@/components/jobs/CompanyLogo";
import { ApplyModal } from "@/components/jobs/ApplyModal";
import { SaveButton } from "@/components/jobs/SaveButton";
import { Markdown } from "@/components/ui/Markdown";
import { Skeleton } from "@/components/ui/Skeleton";

export default function JobDetailPage(props: { params: Promise<{ id: string }> }) {
  const { id } = use(props.params);
  const router = useRouter();
  const { accessToken, hydrated } = useAuth();
  const authed = !!accessToken;
  const [modalOpen, setModalOpen] = useState(false);

  const job = useQuery({ queryKey: ["job", id], queryFn: () => getJob(id) });
  const apps = useQuery({
    queryKey: ["applications"],
    queryFn: listMyApplications,
    enabled: authed,
  });
  const applied = (apps.data ?? []).some((a) => a.job_id === id);

  if (job.isLoading) {
    return (
      <div className="space-y-4 max-w-3xl">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (job.error) {
    return (
      <div className="text-red-700 dark:text-red-400">
        {(job.error as Error).message}{" "}
        <Link href="/jobs" className="underline">
          Back to jobs
        </Link>
      </div>
    );
  }

  if (!job.data) return null;
  const j = job.data;
  const salary = formatSalary(j.salary_min, j.salary_max, j.currency);

  return (
    <>
      <article className="max-w-3xl space-y-6">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <header className="flex gap-4">
          <CompanyLogo company={j.company} size={56} />
          <div className="flex-1 min-w-0">
            <div className="text-sm text-zinc-600 dark:text-zinc-400">{j.company.name}</div>
            <h1 className="text-2xl font-semibold">{j.title}</h1>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {j.location}
              </span>
              <span>·</span>
              <span>{workModeLabel(j.work_mode)}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Briefcase className="h-3.5 w-3.5" />
                {levelLabel(j.level)} · {employmentLabel(j.employment_type)}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Posted {timeAgo(j.created_at)}
              </span>
              {salary && (
                <>
                  <span>·</span>
                  <span className="font-mono text-emerald-700 dark:text-emerald-400">{salary}</span>
                </>
              )}
            </div>
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-3">
          {!hydrated ? (
            <Skeleton className="h-10 w-40" />
          ) : applied ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-4 py-2 text-sm font-medium">
              <CheckCircle2 className="h-4 w-4" />
              You&apos;ve applied
            </span>
          ) : authed ? (
            <button
              onClick={() => setModalOpen(true)}
              className="rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-medium"
            >
              Apply for this role
            </button>
          ) : (
            <Link
              href={`/login?next=/jobs/${id}`}
              className="rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-medium"
            >
              Sign in to apply
            </Link>
          )}
          <SaveButton jobId={j.id} />
          {j.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {j.tags.map((t) => (
                <span
                  key={t}
                  className="rounded-md bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 text-xs text-zinc-700 dark:text-zinc-300"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>

        {j.description_md && (
          <section>
            <h2 className="text-lg font-semibold mb-2">About the role</h2>
            <Markdown>{j.description_md}</Markdown>
          </section>
        )}

        {j.requirements_md && (
          <section>
            <h2 className="text-lg font-semibold mb-2">Requirements</h2>
            <Markdown>{j.requirements_md}</Markdown>
          </section>
        )}

        {j.benefits_md && (
          <section>
            <h2 className="text-lg font-semibold mb-2">Benefits</h2>
            <Markdown>{j.benefits_md}</Markdown>
          </section>
        )}

        {j.company.description_md && (
          <section className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-5">
            <h2 className="text-lg font-semibold mb-1">About {j.company.name}</h2>
            {(j.company.size || j.company.industry) && (
              <div className="text-sm text-zinc-600 dark:text-zinc-400 mb-2">
                {[j.company.size, j.company.industry].filter(Boolean).join(" · ")}
              </div>
            )}
            <Markdown>{j.company.description_md}</Markdown>
            {j.company.website && (
              <a
                href={j.company.website}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1 text-sm text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                {j.company.website.replace(/^https?:\/\//, "")}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </section>
        )}
      </article>
      <ApplyModal job={j} open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
