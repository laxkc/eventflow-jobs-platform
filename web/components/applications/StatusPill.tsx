import { statusColor } from "@/lib/format";

const ORDER = ["submitted", "reviewing", "accepted", "rejected"] as const;
const LABEL: Record<string, string> = {
  submitted: "Submitted",
  reviewing: "Reviewing",
  accepted: "Accepted",
  rejected: "Rejected",
};

export function StatusPill({ status, size = "sm" }: { status: string; size?: "sm" | "md" }) {
  const c = statusColor(status);
  return (
    <span
      className={`inline-flex items-center rounded-full ring-1 ${c.bg} ${c.fg} ${c.ring} ${
        size === "md" ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-[11px]"
      } uppercase tracking-wide font-medium`}
    >
      {LABEL[status] ?? status}
    </span>
  );
}

export const STATUS_ORDER = ORDER;
