"use client";

import { useNotifications, type EventEnvelope } from "@/lib/ws";
import { useToast } from "@/components/Toaster";

const TITLES: Record<string, string> = {
  "user.registered": "Welcome aboard",
  "job.application.submitted": "Application received",
  "job.application.status_changed": "Application status changed",
};

function bodyFor(env: EventEnvelope): string | undefined {
  const p = env.payload as Record<string, string | undefined>;
  switch (env.event_type) {
    case "job.application.submitted":
      return `Job ${p.job_id?.slice(0, 8)}…`;
    case "job.application.status_changed":
      return `${p.old_status} → ${p.new_status}`;
    default:
      return undefined;
  }
}

export default function NotificationBridge() {
  const { push } = useToast();
  useNotifications((env) => {
    push({
      title: TITLES[env.event_type] ?? env.event_type,
      body: bodyFor(env),
    });
  });
  return null;
}
