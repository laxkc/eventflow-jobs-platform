"use client";

import { Search, X } from "lucide-react";
import type { JobFilters as Filters, Level, WorkMode } from "@/lib/api";
import { toggleArrayFilter } from "@/lib/filters";

const LEVELS: Level[] = ["junior", "mid", "senior", "staff", "principal"];
const WORK_MODES: WorkMode[] = ["remote", "hybrid", "on_site"];
const WORK_MODE_LABEL: Record<WorkMode, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  on_site: "On-site",
};

export function JobFilters({
  value,
  onChange,
  totalCount,
}: {
  value: Filters;
  onChange: (next: Filters) => void;
  totalCount: number;
}) {
  const hasFilters =
    !!value.q ||
    (value.level?.length ?? 0) > 0 ||
    (value.work_mode?.length ?? 0) > 0 ||
    (value.tag?.length ?? 0) > 0 ||
    typeof value.salary_min === "number";

  return (
    <aside className="space-y-6">
      <div>
        <label htmlFor="search" className="sr-only">
          Search jobs
        </label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            id="search"
            type="text"
            value={value.q ?? ""}
            onChange={(e) => onChange({ ...value, q: e.target.value || undefined })}
            placeholder="Search role, skill, location"
            className="w-full pl-9 pr-3 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      <FilterSection title="Level">
        {LEVELS.map((l) => (
          <CheckRow
            key={l}
            label={l.charAt(0).toUpperCase() + l.slice(1)}
            checked={(value.level ?? []).includes(l)}
            onChange={() => onChange({ ...value, level: toggleArrayFilter(value.level, l) })}
          />
        ))}
      </FilterSection>

      <FilterSection title="Work mode">
        {WORK_MODES.map((m) => (
          <CheckRow
            key={m}
            label={WORK_MODE_LABEL[m]}
            checked={(value.work_mode ?? []).includes(m)}
            onChange={() => onChange({ ...value, work_mode: toggleArrayFilter(value.work_mode, m) })}
          />
        ))}
      </FilterSection>

      <FilterSection title="Min. salary (max range)">
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            step={5000}
            value={value.salary_min ?? ""}
            onChange={(e) =>
              onChange({
                ...value,
                salary_min: e.target.value ? Number(e.target.value) : undefined,
              })
            }
            placeholder="80000"
            className="w-full px-2 py-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
          />
        </div>
      </FilterSection>

      <div className="flex items-center justify-between text-sm pt-2 border-t border-zinc-200 dark:border-zinc-800">
        <span className="text-zinc-600 dark:text-zinc-400">{totalCount} jobs</span>
        {hasFilters && (
          <button
            onClick={() => onChange({ sort: value.sort })}
            className="inline-flex items-center gap-1 text-zinc-600 hover:text-zinc-900 dark:hover:text-zinc-50"
          >
            <X className="h-3.5 w-3.5" />
            Clear filters
          </button>
        )}
      </div>
    </aside>
  );
}

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
        {title}
      </h3>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm cursor-pointer text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-50">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-600 text-emerald-600 focus:ring-emerald-500"
      />
      {label}
    </label>
  );
}
