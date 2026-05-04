"use client";

import { useSyncExternalStore } from "react";
import { decodeJwt } from "@/lib/jwt";

const ACCESS_KEY = "jp.access_token";
const REFRESH_KEY = "jp.refresh_token";

export type AuthState = {
  accessToken: string | null;
  refreshToken: string | null;
  userId: string | null;
  email: string | null;
  exp: number | null;       // epoch seconds; access-token expiry
  hydrated: boolean;        // false until we've read localStorage
};

const EMPTY: AuthState = {
  accessToken: null,
  refreshToken: null,
  userId: null,
  email: null,
  exp: null,
  hydrated: false,
};

let state: AuthState = EMPTY;
const listeners = new Set<() => void>();

function notify() {
  for (const l of listeners) l();
}

function buildState(access: string | null, refresh: string | null): AuthState {
  if (!access) {
    return { ...EMPTY, hydrated: true };
  }
  const claims = decodeJwt(access);
  return {
    accessToken: access,
    refreshToken: refresh,
    userId: (claims?.sub as string) ?? null,
    email: (claims?.email as string) ?? null,
    exp: typeof claims?.exp === "number" ? claims.exp : null,
    hydrated: true,
  };
}

function readLocalStorage(): AuthState {
  if (typeof window === "undefined") return EMPTY;
  try {
    return buildState(localStorage.getItem(ACCESS_KEY), localStorage.getItem(REFRESH_KEY));
  } catch {
    return { ...EMPTY, hydrated: true };
  }
}

function ensureInitialised() {
  if (typeof window === "undefined" || state.hydrated) return;
  state = readLocalStorage();
  // Cross-tab sync: another tab logs in / out and we react.
  window.addEventListener("storage", (e) => {
    if (e.key !== ACCESS_KEY && e.key !== REFRESH_KEY) return;
    state = readLocalStorage();
    notify();
  });
}

export function getAuthState(): AuthState {
  ensureInitialised();
  return state;
}

function getServerSnapshot(): AuthState {
  return EMPTY;
}

export function useAuth(): AuthState {
  return useSyncExternalStore(
    (cb) => {
      ensureInitialised();
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getAuthState,
    getServerSnapshot
  );
}

export function setTokens(tokens: { access_token: string; refresh_token: string }) {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACCESS_KEY, tokens.access_token);
  localStorage.setItem(REFRESH_KEY, tokens.refresh_token);
  state = buildState(tokens.access_token, tokens.refresh_token);
  notify();
}

export function clearTokens() {
  if (typeof window !== "undefined") {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  }
  state = { ...EMPTY, hydrated: true };
  notify();
}

/** Read the latest tokens directly. Use inside non-React code (e.g. fetch wrapper). */
export function readTokens(): { access: string | null; refresh: string | null } {
  ensureInitialised();
  return { access: state.accessToken, refresh: state.refreshToken };
}

/** Update only the access/refresh strings (used by api.ts after a refresh). */
export function applyRefreshedTokens(access: string, refresh: string) {
  setTokens({ access_token: access, refresh_token: refresh });
}
