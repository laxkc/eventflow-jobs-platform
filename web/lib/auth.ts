"use client";

// Compatibility shim — the canonical store lives in `authStore.ts`.
// Keeping these named exports stable so existing imports continue to work.

export {
  applyRefreshedTokens,
  clearTokens,
  getAuthState,
  readTokens,
  setTokens as saveTokens,
  useAuth,
} from "@/lib/authStore";

import { getAuthState } from "@/lib/authStore";

export type Tokens = { access_token: string; refresh_token: string };

export function getAccessToken(): string | null {
  return getAuthState().accessToken;
}

export function isAuthed(): boolean {
  return !!getAuthState().accessToken;
}
