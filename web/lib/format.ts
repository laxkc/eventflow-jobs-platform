import type { Level, WorkMode, EmploymentType } from "@/lib/api";

export function formatSalary(
  min: number | null,
  max: number | null,
  currency: string
): string | null {
  if (min == null && max == null) return null;
  const fmt = (n: number) => {
    const sym = currency === "USD" ? "$" : currency === "EUR" ? "€" : currency === "GBP" ? "£" : "";
    if (n >= 1000) return `${sym}${Math.round(n / 1000)}k`;
    return `${sym}${n}`;
  };
  if (min != null && max != null) return `${fmt(min)} – ${fmt(max)}`;
  if (min != null) return `${fmt(min)}+`;
  return `up to ${fmt(max!)}`;
}

const WORK_MODE_LABEL: Record<WorkMode, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  on_site: "On-site",
};
export const workModeLabel = (m: WorkMode) => WORK_MODE_LABEL[m] ?? m;

const LEVEL_LABEL: Record<Level, string> = {
  junior: "Junior",
  mid: "Mid",
  senior: "Senior",
  staff: "Staff",
  principal: "Principal",
};
export const levelLabel = (l: Level) => LEVEL_LABEL[l] ?? l;

const EMPLOYMENT_LABEL: Record<EmploymentType, string> = {
  full_time: "Full-time",
  contract: "Contract",
  intern: "Internship",
};
export const employmentLabel = (e: EmploymentType) => EMPLOYMENT_LABEL[e] ?? e;

export function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  const intervals: Array<[number, string]> = [
    [60 * 60 * 24 * 30, "mo"],
    [60 * 60 * 24 * 7, "w"],
    [60 * 60 * 24, "d"],
    [60 * 60, "h"],
    [60, "m"],
  ];
  for (const [s, label] of intervals) {
    if (seconds >= s) return `${Math.floor(seconds / s)}${label} ago`;
  }
  return "just now";
}

export function statusColor(status: string): { bg: string; fg: string; ring: string } {
  switch (status) {
    case "submitted":
      return { bg: "bg-zinc-100 dark:bg-zinc-800", fg: "text-zinc-700 dark:text-zinc-300", ring: "ring-zinc-300 dark:ring-zinc-700" };
    case "reviewing":
      return { bg: "bg-blue-100 dark:bg-blue-950", fg: "text-blue-800 dark:text-blue-300", ring: "ring-blue-300 dark:ring-blue-800" };
    case "accepted":
      return { bg: "bg-emerald-100 dark:bg-emerald-950", fg: "text-emerald-800 dark:text-emerald-300", ring: "ring-emerald-300 dark:ring-emerald-800" };
    case "rejected":
      return { bg: "bg-red-100 dark:bg-red-950", fg: "text-red-800 dark:text-red-300", ring: "ring-red-300 dark:ring-red-800" };
    default:
      return { bg: "bg-zinc-100 dark:bg-zinc-800", fg: "text-zinc-700 dark:text-zinc-300", ring: "ring-zinc-300 dark:ring-zinc-700" };
  }
}
