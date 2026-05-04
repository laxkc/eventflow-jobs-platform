import { Check } from "lucide-react";
import type { StatusHistory } from "@/lib/api";
import { statusColor } from "@/lib/format";

const FRIENDLY: Record<string, string> = {
  submitted: "Application submitted",
  reviewing: "Under review",
  accepted: "Accepted!",
  rejected: "Not a match",
};

function formatDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function StatusTimeline({ history }: { history: StatusHistory[] }) {
  if (!history.length) return null;
  return (
    <ol className="relative border-l border-zinc-200 dark:border-zinc-800 ml-3 space-y-5">
      {history.map((h) => {
        const c = statusColor(h.to_status);
        return (
          <li key={h.id} className="ml-5">
            <span
              className={`absolute -left-2.5 flex h-5 w-5 items-center justify-center rounded-full ring-1 ${c.bg} ${c.fg} ${c.ring}`}
            >
              <Check className="h-3 w-3" />
            </span>
            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
              {FRIENDLY[h.to_status] ?? h.to_status}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {formatDateTime(h.changed_at)}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
