"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { FormEvent, useState } from "react";
import { listJobs } from "@/lib/api";
import { JobCard } from "@/components/jobs/JobCard";

const TRENDING = ["python", "react", "remote", "senior"];

export default function LandingPage() {
  const router = useRouter();
  const [q, setQ] = useState("");

  const featured = useQuery({
    queryKey: ["jobs", { sort: "newest", limit: 4 }],
    queryFn: () => listJobs({ sort: "newest" }),
    select: (rows) => rows.slice(0, 4),
  });

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    router.push(params.toString() ? `/jobs?${params}` : "/jobs");
  };

  return (
    <div className="space-y-12">
      <section className="text-center space-y-4 pt-6">
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">
          Find your next role.
        </h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-400 max-w-xl mx-auto">
          Real salaries. Real teams. No recruiter spam.
        </p>
        <form onSubmit={onSearch} className="max-w-xl mx-auto flex gap-2 pt-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="role, skill, company"
              className="w-full pl-10 pr-3 py-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 text-sm font-medium"
          >
            Find jobs
          </button>
        </form>
        <div className="flex items-center justify-center gap-2 text-sm text-zinc-500">
          <span>Trending:</span>
          {TRENDING.map((t) => (
            <Link
              key={t}
              href={`/jobs?q=${encodeURIComponent(t)}`}
              className="hover:text-zinc-900 dark:hover:text-zinc-50 underline-offset-2 hover:underline"
            >
              {t}
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <header className="flex items-baseline justify-between">
          <h2 className="text-xl font-semibold">Latest roles</h2>
          <Link
            href="/jobs"
            className="text-sm text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            All jobs →
          </Link>
        </header>
        {featured.data?.map((j) => <JobCard key={j.id} job={j} />)}
      </section>
    </div>
  );
}
