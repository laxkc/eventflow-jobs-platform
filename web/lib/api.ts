"use client";

import { GATEWAY_URL } from "@/lib/config";
import { applyRefreshedTokens, clearTokens, readTokens } from "@/lib/authStore";
import { secondsUntilExpiry } from "@/lib/jwt";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// ── Single-flight refresh ────────────────────────────────────────────
//
// Multiple in-flight requests can hit 401 simultaneously. They all share
// the same refresh promise so we don't fire a stampede of /auth/refresh.

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  const { refresh } = readTokens();
  if (!refresh) return null;

  refreshInFlight = (async () => {
    try {
      const r = await fetch(`${GATEWAY_URL}/auth/refresh`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ refresh_token: refresh }),
      });
      if (!r.ok) return null;
      const body = (await r.json()) as { access_token: string; refresh_token: string };
      applyRefreshedTokens(body.access_token, body.refresh_token);
      return body.access_token;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

function expireSession() {
  clearTokens();
  if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login?next=${next}`;
  }
}

// ── Core request wrapper with refresh-on-401 ─────────────────────────

async function request<T>(
  path: string,
  init: RequestInit = {},
  { auth = false, _retried = false }: { auth?: boolean; _retried?: boolean } = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("content-type") && init.body) {
    headers.set("content-type", "application/json");
  }

  if (auth) {
    let { access } = readTokens();
    // Pre-emptive refresh: <30s left, swap before we send
    if (access && secondsUntilExpiry(access) < 30) {
      access = (await refreshAccessToken()) ?? access;
    }
    if (access) headers.set("authorization", `Bearer ${access}`);
  }

  const res = await fetch(`${GATEWAY_URL}${path}`, { ...init, headers });

  if (res.status === 401 && auth && !_retried) {
    const fresh = await refreshAccessToken();
    if (fresh) return request<T>(path, init, { auth, _retried: true });
    expireSession();
    throw new ApiError(401, "Session expired");
  }

  if (!res.ok) {
    let msg = res.statusText;
    try {
      const body = await res.json();
      msg = body.detail ?? msg;
    } catch {}
    throw new ApiError(res.status, msg);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// ── Types ────────────────────────────────────────────────────────────

export type Company = {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  website: string | null;
  size: string | null;
  industry: string | null;
  description_md: string;
};

export type WorkMode = "remote" | "hybrid" | "on_site";
export type EmploymentType = "full_time" | "contract" | "intern";
export type Level = "junior" | "mid" | "senior" | "staff" | "principal";

export type JobCard = {
  id: string;
  title: string;
  location: string;
  work_mode: WorkMode;
  employment_type: EmploymentType;
  level: Level;
  salary_min: number | null;
  salary_max: number | null;
  currency: string;
  tags: string[];
  created_at: string;
  company: Company;
};

export type Job = JobCard & {
  description_md: string;
  requirements_md: string;
  benefits_md: string;
  status: string;
  expires_at: string | null;
};

export type JobMini = {
  id: string;
  title: string;
  location: string;
  work_mode: WorkMode;
  company: Company;
};

export type ApplicationStatus = "submitted" | "reviewing" | "accepted" | "rejected";

export type Application = {
  id: string;
  user_id: string;
  job_id: string;
  status: ApplicationStatus;
  cover_letter: string;
  created_at: string;
  job: JobMini | null;
};

export type StatusHistory = {
  id: string;
  from_status: string | null;
  to_status: string;
  changed_at: string;
};

export type ApplicationDetail = Application & { history: StatusHistory[] };

export type SavedJob = { job_id: string; saved_at: string; job: JobCard };

export type Tokens = { access_token: string; refresh_token: string };
export type UserOut = { id: string; email: string; created_at: string };

// ── Filter codec ─────────────────────────────────────────────────────

export type JobFilters = {
  q?: string;
  level?: Level[];
  work_mode?: WorkMode[];
  tag?: string[];
  salary_min?: number;
  sort?: "newest" | "salary_desc";
};

function buildJobsQuery(f: JobFilters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  for (const v of f.level ?? []) p.append("level", v);
  for (const v of f.work_mode ?? []) p.append("work_mode", v);
  for (const v of f.tag ?? []) p.append("tag", v);
  if (typeof f.salary_min === "number") p.set("salary_min", String(f.salary_min));
  if (f.sort) p.set("sort", f.sort);
  const s = p.toString();
  return s ? `?${s}` : "";
}

// ── Auth ─────────────────────────────────────────────────────────────

export const register = (email: string, password: string) =>
  request<UserOut>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

export const login = (email: string, password: string) =>
  request<Tokens>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

// ── Jobs ─────────────────────────────────────────────────────────────

export const listJobs = (filters: JobFilters = {}) =>
  request<JobCard[]>(`/jobs${buildJobsQuery(filters)}`, { method: "GET" });

export const getJob = (id: string) =>
  request<Job>(`/jobs/${id}`, { method: "GET" });

export const applyToJob = (jobId: string, coverLetter = "") =>
  request<Application>(
    `/jobs/${jobId}/apply`,
    { method: "POST", body: JSON.stringify({ cover_letter: coverLetter }) },
    { auth: true }
  );

// ── Applications ─────────────────────────────────────────────────────

export const listMyApplications = () =>
  request<Application[]>("/applications", { method: "GET" }, { auth: true });

export const getApplication = (id: string) =>
  request<ApplicationDetail>(`/applications/${id}`, { method: "GET" }, { auth: true });

// ── Saved ────────────────────────────────────────────────────────────

export const saveJob = (jobId: string) =>
  request<void>(`/jobs/${jobId}/save`, { method: "POST" }, { auth: true });

export const unsaveJob = (jobId: string) =>
  request<void>(`/jobs/${jobId}/save`, { method: "DELETE" }, { auth: true });

export const listSaved = () =>
  request<SavedJob[]>("/saved", { method: "GET" }, { auth: true });

// ── Profile ──────────────────────────────────────────────────────────

export type Profile = {
  name: string | null;
  headline: string | null;
  location: string | null;
  skills: string[];
  links: Record<string, string>;
  updated_at?: string | null;
};

export type ProfileIn = Omit<Profile, "updated_at">;

export const getProfile = () =>
  request<Profile>("/profile", { method: "GET" }, { auth: true });

export const updateProfile = (p: ProfileIn) =>
  request<Profile>(
    "/profile",
    { method: "PUT", body: JSON.stringify(p) },
    { auth: true }
  );

// ── Notifications ────────────────────────────────────────────────────

export type Notification = {
  id: string;
  event_type: string;
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
};

export const listNotifications = () =>
  request<Notification[]>("/notifications", { method: "GET" }, { auth: true });

export const unreadCount = () =>
  request<{ count: number }>("/notifications/unread_count", { method: "GET" }, { auth: true });

export const markAllRead = () =>
  request<void>("/notifications/read-all", { method: "POST" }, { auth: true });

export const markRead = (id: string) =>
  request<void>(`/notifications/${id}/read`, { method: "POST" }, { auth: true });

// ── Companies ────────────────────────────────────────────────────────

export type CompanyDetail = Company & { open_roles: JobCard[] };

export const listCompanies = () =>
  request<Company[]>("/companies", { method: "GET" });

export const getCompany = (slug: string) =>
  request<CompanyDetail>(`/companies/${slug}`, { method: "GET" });
