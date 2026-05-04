import type { JobFilters, Level, WorkMode } from "@/lib/api";

export function readFilters(sp: URLSearchParams): JobFilters {
  return {
    q: sp.get("q") ?? undefined,
    level: sp.getAll("level") as Level[],
    work_mode: sp.getAll("work_mode") as WorkMode[],
    tag: sp.getAll("tag"),
    salary_min: sp.get("salary_min") ? Number(sp.get("salary_min")) : undefined,
    sort: (sp.get("sort") as JobFilters["sort"]) ?? "newest",
  };
}

export function writeFilters(f: JobFilters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  for (const v of f.level ?? []) p.append("level", v);
  for (const v of f.work_mode ?? []) p.append("work_mode", v);
  for (const v of f.tag ?? []) p.append("tag", v);
  if (typeof f.salary_min === "number") p.set("salary_min", String(f.salary_min));
  if (f.sort && f.sort !== "newest") p.set("sort", f.sort);
  return p.toString();
}

export function toggleArrayFilter<T>(arr: T[] | undefined, value: T): T[] {
  const cur = arr ?? [];
  return cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
}
