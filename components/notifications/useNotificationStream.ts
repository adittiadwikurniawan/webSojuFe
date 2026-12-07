"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type NotificationItem } from "@/lib/api";
import { customerApi } from "@/lib/customerApi";
import { isDemoPreviewSession } from "@/lib/demo-preview";
import { isAuthOrRateLimitError } from "@/lib/errorHumanizer";

export type NotificationMode = "admin" | "customer";

export function useNotificationStream(mode: NotificationMode, enabled = true) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState<NotificationItem[]>([]);
  const stoppedRef = useRef(false);

  const client = mode === "admin" ? api.notifications : customerApi.notifications;

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refresh = useCallback(async () => {
    if (!enabled || isDemoPreviewSession() || stoppedRef.current) return;
    setLoading(true);
    try {
      const res = await client.getAll({ limit: 40 });
      if (res.success && Array.isArray(res.data?.notifications)) {
        setItems(res.data.notifications);
      }
    } catch (err) {
      if (isAuthOrRateLimitError(err)) {
        stoppedRef.current = true;
      }
    } finally {
      setLoading(false);
    }
  }, [client, enabled]);

  useEffect(() => {
    stoppedRef.current = false;
    if (!enabled) {
      setItems([]);
      return;
    }

    void refresh();

    if (
      isDemoPreviewSession() ||
      typeof window === "undefined" ||
      typeof EventSource === "undefined"
    ) {
      return;
    }

    const source = new EventSource(client.streamUrl, { withCredentials: true });
    source.addEventListener("notification", (event) => {
      try {
        const incoming = JSON.parse((event as MessageEvent).data) as NotificationItem;
        if (!incoming?.id) return;
        setItems((prev) => {
          if (prev.some((n) => n.id === incoming.id)) return prev;
          return [incoming, ...prev].slice(0, 50);
        });
        setToasts((prev) => {
          if (prev.some((t) => t.id === incoming.id)) return prev;
          return [incoming, ...prev].slice(0, 3);
        });
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== incoming.id));
        }, 6000);

        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification(incoming.judul, {
              body: incoming.pesan,
              icon: "/soju.png",
            });
          } catch {
            // Browser mobile/Safari tertentu butuh SW untuk Notification
          }
        }
      } catch {
        // Abaikan event non-JSON
      }
    });

    source.onerror = () => {
      // Hentikan loop reconnect tak terbatas bila 401/403 atau koneksi terputus permanen
      source.close();
    };

    return () => {
      source.close();
    };
  }, [client.streamUrl, enabled, refresh]);

  const unread = useMemo(() => items.filter((n) => !n.dibacaPada).length, [items]);

  const markRead = useCallback(
    async (id: number) => {
      const nowIso = new Date().toISOString();
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, dibacaPada: nowIso } : n)));
      await client.markRead(id).catch(() => undefined);
    },
    [client]
  );

  const markAllRead = useCallback(async () => {
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((n) => ({ ...n, dibacaPada: n.dibacaPada ?? nowIso })));
    await client.markAllRead().catch(() => undefined);
  }, [client]);

  return {
    items,
    unread,
    loading,
    toasts,
    dismissToast,
    refresh,
    markRead,
    markAllRead,
  };
}
