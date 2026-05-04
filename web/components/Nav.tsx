"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Briefcase } from "lucide-react";
import { clearTokens, useAuth } from "@/lib/auth";
import { NotificationsBell } from "@/components/notifications/NotificationsBell";

export default function Nav() {
  const router = useRouter();
  const { accessToken, hydrated } = useAuth();
  const authed = !!accessToken;

  const logout = () => {
    clearTokens();
    router.push("/login");
  };

  return (
    <nav className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 backdrop-blur">
      <div className="mx-auto max-w-5xl px-4 h-14 flex items-center justify-between">
        <Link
          href="/"
          className="flex items-center gap-2 font-bold text-zinc-900 dark:text-zinc-50"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-emerald-600 text-white">
            <Briefcase className="h-4 w-4" />
          </span>
          Roleup
        </Link>
        <div className="flex gap-4 items-center text-sm">
          <Link
            href="/jobs"
            className="text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-50"
          >
            Jobs
          </Link>
          <Link
            href="/companies"
            className="text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-50"
          >
            Companies
          </Link>
          {!hydrated ? null : authed ? (
            <>
              <Link
                href="/saved"
                className="text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-50"
              >
                Saved
              </Link>
              <Link
                href="/applications"
                className="text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-50"
              >
                Applications
              </Link>
              <NotificationsBell />
              <Link
                href="/profile"
                className="text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-50"
              >
                Profile
              </Link>
              <button
                onClick={logout}
                className="text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-50"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-50"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-sm font-medium"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
