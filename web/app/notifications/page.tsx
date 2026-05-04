"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Bell } from "lucide-react";
import { listNotifications, markAllRead, type Notification } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import { Skeleton } from "@/components/ui/Skeleton";

const TITLE: Record<string, string> = {
  "user.registered": "Welcome to Roleup",
  "job.application.submitted": "Application received",
  "job.application.status_changed": "Application status changed",
};

function describe(n: Notification): string | null {
  const p = n.payload as Record<string, string | undefined>;
  switch (n.event_type) {
    case "user.registered":
      return p.email ? `${p.email}` : null;
    case "job.application.submitted":
      return p.job_id ? `Job ${p.job_id.slice(0, 8)}…` : null;
    case "job.application.status_changed":
      return `${p.old_status} → ${p.new_status}`;
    default:
      return null;
  }
}

function linkFor(n: Notification): string | null {
  const p = n.payload as Record<string, string | undefined>;
  if (n.event_type.startsWith("job.application.") && p.application_id)
    return `/applications/${p.application_id}`;
  return null;
}

export default function NotificationsPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, hydrated } = useAuth();

  useEffect(() => {
    if (hydrated && !accessToken) router.replace("/login?next=/notifications");
  }, [hydrated, accessToken, router]);

  const list = useQuery({
    queryKey: ["notifications"],
    queryFn: listNotifications,
    enabled: !!accessToken,
  });

  const markAll = useMutation({
    mutationFn: markAllRead,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["notifications-unread"] });
    },
  });

  if (!hydrated || !accessToken) return null;

  return (
    <div className="space-y-4">
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">Notifications</h1>
        {list.data && list.data.some((n) => !n.read_at) && (
          <button
            onClick={() => markAll.mutate()}
            className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50"
          >
            Mark all read
          </button>
        )}
      </header>

      {list.isLoading && (
        <div className="space-y-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      )}

      {list.data && list.data.length === 0 && (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-10 text-center space-y-2">
          <Bell className="h-8 w-8 mx-auto text-zinc-400" />
          <p className="text-zinc-600 dark:text-zinc-400">You&apos;re all caught up.</p>
        </div>
      )}

      {list.data && list.data.length > 0 && (
        <ul className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-y divide-zinc-200 dark:divide-zinc-800">
          {list.data.map((n) => {
            const href = linkFor(n);
            const body = (
              <div className="flex items-start gap-3 p-4">
                {!n.read_at && (
                  <span className="mt-1 inline-block h-2 w-2 rounded-full bg-emerald-600 shrink-0" aria-hidden />
                )}
                <div className={`flex-1 min-w-0 ${n.read_at ? "" : "font-medium"}`}>
                  <div className="text-sm text-zinc-900 dark:text-zinc-50">
                    {TITLE[n.event_type] ?? n.event_type}
                  </div>
                  {describe(n) && (
                    <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                      {describe(n)}
                    </div>
                  )}
                </div>
                <div className="text-xs text-zinc-500 shrink-0">{timeAgo(n.created_at)}</div>
              </div>
            );
            return (
              <li key={n.id}>
                {href ? (
                  <Link href={href} className="block hover:bg-zinc-50 dark:hover:bg-zinc-900">
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
