"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { Application } from "@/lib/api";
import { CompanyLogo } from "@/components/jobs/CompanyLogo";
import { StatusPill, STATUS_ORDER } from "@/components/applications/StatusPill";

const COLUMN_TITLE: Record<string, string> = {
  submitted: "Submitted",
  reviewing: "Reviewing",
  accepted: "Accepted",
  rejected: "Rejected",
};

export function ApplicationKanban({ applications }: { applications: Application[] }) {
  const byStatus = useMemo(() => {
    const grouped: Record<string, Application[]> = {
      submitted: [],
      reviewing: [],
      accepted: [],
      rejected: [],
    };
    for (const a of applications) (grouped[a.status] ?? []).push(a);
    return grouped;
  }, [applications]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {STATUS_ORDER.map((s) => (
        <Column key={s} status={s} title={COLUMN_TITLE[s]} apps={byStatus[s] ?? []} />
      ))}
    </div>
  );
}

function Column({
  status,
  title,
  apps,
}: {
  status: string;
  title: string;
  apps: Application[];
}) {
  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950 p-3 space-y-2">
      <header className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <StatusPill status={status} />
          <span className="text-xs text-zinc-500">{apps.length}</span>
        </div>
      </header>
      {apps.length === 0 ? (
        <p className="text-xs text-zinc-400 px-1 py-2">Nothing here</p>
      ) : (
        apps.map((a) => <ApplicationCard key={a.id} app={a} />)
      )}
    </div>
  );
}

function ApplicationCard({ app }: { app: Application }) {
  const j = app.job;
  return (
    <Link
      href={`/applications/${app.id}`}
      className="block rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
    >
      {j ? (
        <div className="flex items-start gap-3">
          <CompanyLogo company={j.company} size={32} />
          <div className="flex-1 min-w-0">
            <div className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
              {j.company.name}
            </div>
            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-50 truncate">
              {j.title}
            </div>
            <div className="text-xs text-zinc-500 truncate">{j.location}</div>
          </div>
        </div>
      ) : (
        <div>
          <div className="text-sm font-medium">Job</div>
          <div className="font-mono text-xs text-zinc-500">{app.job_id}</div>
        </div>
      )}
    </Link>
  );
}
