"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Bell } from "lucide-react";
import { unreadCount } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export function NotificationsBell() {
  const { accessToken, hydrated } = useAuth();
  const q = useQuery({
    queryKey: ["notifications-unread"],
    queryFn: unreadCount,
    enabled: !!accessToken,
    refetchInterval: 30_000,
  });

  if (!hydrated || !accessToken) return null;
  const count = q.data?.count ?? 0;

  return (
    <Link
      href="/notifications"
      aria-label="Notifications"
      className="relative inline-flex items-center justify-center rounded-md p-1.5 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
    >
      <Bell className="h-5 w-5" />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-semibold text-white">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
