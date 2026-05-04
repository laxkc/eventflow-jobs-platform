"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { getProfile, updateProfile, type ProfileIn } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { SkillsInput } from "@/components/profile/SkillsInput";
import { LinksInput } from "@/components/profile/LinksInput";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/Toaster";

export default function ProfilePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { push } = useToast();
  const { accessToken, hydrated, email } = useAuth();

  useEffect(() => {
    if (hydrated && !accessToken) router.replace("/login?next=/profile");
  }, [hydrated, accessToken, router]);

  const profile = useQuery({
    queryKey: ["profile"],
    queryFn: getProfile,
    enabled: !!accessToken,
  });

  const initial = useMemo<ProfileIn>(
    () => ({
      name: profile.data?.name ?? "",
      headline: profile.data?.headline ?? "",
      location: profile.data?.location ?? "",
      skills: profile.data?.skills ?? [],
      links: profile.data?.links ?? {},
    }),
    [profile.data]
  );
  const [form, setForm] = useState<ProfileIn>(initial);
  useEffect(() => setForm(initial), [initial]);

  const save = useMutation({
    mutationFn: () => updateProfile(form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      push({ title: "Profile saved" });
    },
    onError: (e) => push({ title: "Couldn't save", body: (e as Error).message }),
  });

  if (!hydrated || !accessToken) return null;
  if (profile.isLoading) {
    return (
      <div className="max-w-2xl space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="max-w-2xl space-y-6"
    >
      <header>
        <h1 className="text-2xl font-semibold">Profile</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Signed in as <span className="font-mono">{email}</span>
        </p>
      </header>

      <div className="space-y-4">
        <Field label="Full name">
          <input
            value={form.name ?? ""}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Alice Smith"
            className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
          />
        </Field>

        <Field label="Headline" hint="One line about what you do.">
          <input
            value={form.headline ?? ""}
            onChange={(e) => setForm({ ...form, headline: e.target.value })}
            placeholder="Senior Backend Engineer · Python / Postgres"
            className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
          />
        </Field>

        <Field label="Location">
          <input
            value={form.location ?? ""}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            placeholder="Berlin"
            className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
          />
        </Field>

        <Field label="Skills" hint="Press Enter or comma to add.">
          <SkillsInput
            value={form.skills}
            onChange={(skills) => setForm({ ...form, skills })}
          />
        </Field>

        <Field label="Links" hint="GitHub, LinkedIn, personal site, etc.">
          <LinksInput
            value={form.links}
            onChange={(links) => setForm({ ...form, links })}
          />
        </Field>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={save.isPending}
          className="rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          {save.isPending ? "Saving…" : "Save profile"}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{label}</span>
      {hint && <span className="block text-xs text-zinc-500">{hint}</span>}
      {children}
    </label>
  );
}
