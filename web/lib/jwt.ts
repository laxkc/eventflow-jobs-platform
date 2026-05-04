export type DecodedJwt = {
  sub?: string;
  email?: string;
  exp?: number;
  iat?: number;
  type?: "access" | "refresh";
  [k: string]: unknown;
};

export function decodeJwt(token: string): DecodedJwt | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    let b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const json =
      typeof atob === "function"
        ? atob(b64)
        : Buffer.from(b64, "base64").toString("utf-8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** Seconds until the token expires. Negative if expired. NaN if no exp. */
export function secondsUntilExpiry(token: string): number {
  const c = decodeJwt(token);
  if (!c?.exp) return Number.NaN;
  return c.exp - Math.floor(Date.now() / 1000);
}
