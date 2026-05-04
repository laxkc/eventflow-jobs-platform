"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { login } from "@/lib/api";
import { saveTokens } from "@/lib/auth";

function LoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get("next") || "/jobs";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const tokens = await login(email, password);
      saveTokens(tokens);
      router.push(next);
    } catch (e: unknown) {
      setErr(
        e instanceof Error && e.message.toLowerCase().includes("invalid")
          ? "Invalid email or password"
          : e instanceof Error
            ? e.message
            : "Login failed"
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="max-w-sm space-y-4">
      <h1 className="text-2xl font-semibold">Log in</h1>
      <input
        type="email"
        autoComplete="email"
        required
        autoFocus
        placeholder="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2"
      />
      <input
        type="password"
        autoComplete="current-password"
        required
        placeholder="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2"
      />
      {err && <div className="text-sm text-red-600">{err}</div>}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-md bg-emerald-600 hover:bg-emerald-700 text-white py-2 disabled:opacity-50"
      >
        {busy ? "Signing in…" : "Log in"}
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
