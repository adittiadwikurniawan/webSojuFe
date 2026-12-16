"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type NotificationItem } from "@/lib/api";
import { customerApi } from "@/lib/customerApi";
import { isAuthOrRateLimitError } from "@/lib/errorHumanizer";
import { showOsNotification } from "@/lib/pushNotifications";

export type NotificationMode = "admin" | "customer";

const EMPTY_ITEMS: NotificationItem[] = [];

export function useNotificationStream(mode: NotificationMode, enabled = true) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState<NotificationItem[]>([]);
  const stoppedRef = useRef(false);
  const primedRef = useRef(false);
  const seenIdsRef = useRef<Set<number>>(new Set());
  const locallyReadIdsRef = useRef<Set<number>>(new Set());
  const markedAllReadAtRef = useRef<number | null>(null);
  const sseConnectedRef = useRef(false);

  const client = mode === "admin" ? api.notifications : customerApi.notifications;

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const announceIncoming = useCallback(
    (incoming: NotificationItem, fireOsPush = true) => {
      setToasts((prev) => {
        if (prev.some((t) => t.id === incoming.id)) return prev;
        return [incoming, ...prev].slice(0, 3);
      });
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("soju:notification", {
            detail: { mode, notification: incoming },
          })
        );
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== incoming.id));
        }, 6500);
      }
      if (fireOsPush) {
        void showOsNotification(
          incoming.judul,
          incoming.pesan,
          incoming.actionUrl,
          `soju-notif-${incoming.id}`
        );
      }
    },
    [mode]
  );

  const refresh = useCallback(
    async (silent = false) => {
      if (!enabled || stoppedRef.current) return;
      if (!silent) setLoading(true);
      try {
        const res = await client.getAll({ limit: 40 });
        if (res.success && Array.isArray(res.data?.notifications)) {
          const markedAllAt = markedAllReadAtRef.current;
          const nowIso = new Date().toISOString();
          const list = res.data.notifications.map((n) => {
            if (n.dibacaPada) {
              locallyReadIdsRef.current.delete(n.id);
              return n;
            }
            const createdMs = Date.parse(n.dibuatPada);
            const coveredByReadAll =
              markedAllAt !== null && Number.isFinite(createdMs) && createdMs <= markedAllAt;
            if (locallyReadIdsRef.current.has(n.id) || coveredByReadAll) {
              return { ...n, dibacaPada: markedAllAt ? new Date(markedAllAt).toISOString() : nowIso };
            }
            return n;
          });
          if (!primedRef.current) {
            for (const n of list) seenIdsRef.current.add(n.id);
            primedRef.current = true;
          } else {
            for (const n of list) {
              if (!seenIdsRef.current.has(n.id)) {
                seenIdsRef.current.add(n.id);
                if (!n.dibacaPada) {
                  announceIncoming(n, true);
                }
              }
            }
          }
          setItems(list);
        }
      } catch (err) {
        if (isAuthOrRateLimitError(err)) {
          stoppedRef.current = true;
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [announceIncoming, client, enabled]
  );

  useEffect(() => {
    stoppedRef.current = false;
    primedRef.current = false;
    seenIdsRef.current.clear();
    sseConnectedRef.current = false;

    if (!enabled) {
      return;
    }

    let disposed = false;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let reconnectAttempt = 0;

    const connectSse = () => {
      if (
        disposed ||
        stoppedRef.current ||
        typeof window === "undefined" ||
        typeof EventSource === "undefined"
      ) {
        return;
      }

      source?.close();
      source = new EventSource(client.streamUrl, { withCredentials: true });

      source.addEventListener("connected", () => {
        sseConnectedRef.current = true;
        reconnectAttempt = 0;
      });

      source.addEventListener("notification", (event) => {
        try {
          const incoming = JSON.parse((event as MessageEvent).data) as NotificationItem;
          if (!incoming?.id) return;
          const isNew = !seenIdsRef.current.has(incoming.id);
          seenIdsRef.current.add(incoming.id);
          setItems((prev) => {
            if (prev.some((n) => n.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 50);
          });
          if (isNew) {
            announceIncoming(incoming, true);
          }
        } catch {
          // Abaikan event non-JSON
        }
      });

      source.onerror = () => {
        sseConnectedRef.current = false;
        source?.close();
        source = null;
        if (disposed || stoppedRef.current) return;
        // Reconnect terbatas (3x) dengan backoff, sementara polling fallback tetap berjalan
        if (reconnectAttempt < 3) {
          const delayMs = 3000 * Math.pow(2, reconnectAttempt);
          reconnectAttempt += 1;
          reconnectTimer = window.setTimeout(() => {
            void refresh(true).then(() => {
              if (!disposed && !stoppedRef.current) connectSse();
            });
          }, delayMs);
        }
      };
    };

    // Muat awal (sekaligus refresh token cookie bila perlu), lalu buka SSE
    const initTimer = window.setTimeout(() => {
      void refresh(false).then(() => {
        if (!disposed && !stoppedRef.current) {
          connectSse();
        }
      });
    }, 0);

    // Polling pengaman ringan: aktif tiap 6 detik saat tab terbuka agar tetap realtime meski SSE putus
    const pollInterval = window.setInterval(() => {
      if (disposed || stoppedRef.current || document.visibilityState === "hidden") return;
      void refresh(true);
    }, 6000);

    const onFocus = () => {
      if (disposed || stoppedRef.current) return;
      void refresh(true).then(() => {
        // Pulihkan SSE otomatis setelah tab kembali fokus (mis. pasca cold-start server cloud)
        if (!disposed && !stoppedRef.current && !sseConnectedRef.current) {
          reconnectAttempt = 0;
          connectSse();
        }
      });
    };
    window.addEventListener("focus", onFocus);

    return () => {
      disposed = true;
      sseConnectedRef.current = false;
      source?.close();
      window.clearTimeout(initTimer);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      window.clearInterval(pollInterval);
      window.removeEventListener("focus", onFocus);
    };
  }, [announceIncoming, client.streamUrl, enabled, refresh]);

  const effectiveItems = enabled ? items : EMPTY_ITEMS;
  const unread = useMemo(
    () => effectiveItems.filter((n) => !n.dibacaPada).length,
    [effectiveItems]
  );

  const markRead = useCallback(
    async (id: number) => {
      const nowIso = new Date().toISOString();
      locallyReadIdsRef.current.add(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, dibacaPada: nowIso } : n)));
      try {
        await client.markRead(id);
      } catch {
        await new Promise((r) => setTimeout(r, 400));
        await client.markRead(id).catch(() => undefined);
      }
    },
    [client]
  );

  const markAllRead = useCallback(async () => {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    markedAllReadAtRef.current = nowMs;
    setItems((prev) =>
      prev.map((n) => {
        if (!n.dibacaPada) locallyReadIdsRef.current.add(n.id);
        return { ...n, dibacaPada: n.dibacaPada ?? nowIso };
      })
    );
    try {
      await client.markAllRead();
    } catch {
      await new Promise((r) => setTimeout(r, 500));
      await client.markAllRead().catch(() => undefined);
    }
  }, [client]);

  return {
    items: effectiveItems,
    unread,
    loading,
    toasts,
    dismissToast,
    refresh,
    markRead,
    markAllRead,
    announceIncoming,
  };
}
