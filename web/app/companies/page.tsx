"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { listCompanies } from "@/lib/api";
import { CompanyLogo } from "@/components/jobs/CompanyLogo";
import { Skeleton } from "@/components/ui/Skeleton";

export default function CompaniesPage() {
  const q = useQuery({ queryKey: ["companies"], queryFn: listCompanies });

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold">Companies</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Teams hiring on Roleup.
        </p>
      </header>

      {q.isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      )}

      {q.data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {q.data.map((c) => (
            <Link
              key={c.id}
              href={`/companies/${c.slug}`}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
            >
              <div className="flex items-center gap-3">
                <CompanyLogo company={c} size={44} />
                <div className="min-w-0">
                  <div className="font-semibold truncate">{c.name}</div>
                  <div className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
                    {[c.industry, c.size].filter(Boolean).join(" · ") || "—"}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
