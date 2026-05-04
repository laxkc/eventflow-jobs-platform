"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, MapPin } from "lucide-react";
import type { JobCard as JobCardType } from "@/lib/api";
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

export function JobCard({
  job,
  applied,
  onApply,
  applying,
}: {
  job: JobCardType;
  applied?: boolean;
  /** Optional override; if provided we skip the modal and call this directly. */
  onApply?: (jobId: string) => void;
  applying?: boolean;
}) {
  const salary = formatSalary(job.salary_min, job.salary_max, job.currency);
  const [modalOpen, setModalOpen] = useState(false);

  const handleApply = () => {
    if (onApply) onApply(job.id);
    else setModalOpen(true);
  };

  return (
    <>
      <article className="group rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors">
        <div className="flex items-start gap-4">
          <CompanyLogo company={job.company} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
              <span className="font-medium">{job.company.name}</span>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <span>{timeAgo(job.created_at)}</span>
            </div>
            <Link
              href={`/jobs/${job.id}`}
              className="block mt-0.5 text-lg font-semibold text-zinc-900 dark:text-zinc-50 hover:underline truncate"
            >
              {job.title}
            </Link>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {job.location}
              </span>
              <span>·</span>
              <span>{workModeLabel(job.work_mode)}</span>
              <span>·</span>
              <span>{levelLabel(job.level)}</span>
              <span>·</span>
              <span>{employmentLabel(job.employment_type)}</span>
              {salary && (
                <>
                  <span>·</span>
                  <span className="font-mono text-emerald-700 dark:text-emerald-400">{salary}</span>
                </>
              )}
            </div>
            {job.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {job.tags.slice(0, 6).map((t) => (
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
          <div className="shrink-0 flex items-center gap-1">
            <SaveButton jobId={job.id} />
            {applied ? (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-3 py-1.5 text-sm font-medium">
                <CheckCircle2 className="h-4 w-4" />
                Applied
              </span>
            ) : (
              <button
                onClick={handleApply}
                disabled={applying}
                className="rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-sm font-medium disabled:opacity-50"
              >
                {applying ? "Applying…" : "Apply"}
              </button>
            )}
          </div>
        </div>
      </article>
      <ApplyModal job={job} open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
