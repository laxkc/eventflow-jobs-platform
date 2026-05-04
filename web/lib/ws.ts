"use client";

import { useEffect, useRef } from "react";
import { WS_URL } from "@/lib/config";
import { getAccessToken } from "@/lib/auth";

export type EventEnvelope = {
  event_id: string;
  trace_id: string;
  occurred_at: string;
  event_type: string;
  payload: Record<string, unknown>;
};

export function useNotifications(onEvent: (env: EventEnvelope) => void) {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;

    let socket: WebSocket | null = null;
    let cancelled = false;
    let attempt = 0;

    const connect = () => {
      if (cancelled) return;
      socket = new WebSocket(`${WS_URL}/ws/updates?token=${encodeURIComponent(token)}`);

      socket.onopen = () => {
        attempt = 0;
      };

      socket.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data?.type === "ping") return;
          onEventRef.current(data as EventEnvelope);
        } catch {
          // ignore non-JSON messages
        }
      };

      socket.onclose = () => {
        if (cancelled) return;
        const delay = Math.min(30_000, 1_000 * 2 ** attempt);
        attempt += 1;
        setTimeout(connect, delay);
      };

      socket.onerror = () => socket?.close();
    };

    connect();
    return () => {
      cancelled = true;
      socket?.close();
    };
  }, []);
}
