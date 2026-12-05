"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type NotificationItem } from "@/lib/api";
import { customerApi } from "@/lib/customerApi";
import { isDemoPreviewSession } from "@/lib/demo-preview";
import {
  enableWebPush,
  getNotificationPermission,
} from "@/lib/pushNotifications";
import { useDismiss } from "./useDismiss";

type NotificationMenuProps = {
  mode?: "admin" | "customer";
};

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "Baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  return date.toLocaleDateString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function isToday(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function NotifTypeIcon({ tipe }: { tipe: string }) {
  const upper = tipe.toUpperCase();
  if (upper.includes("PEMBAYARAN") || upper.includes("LUNAS")) {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <path d="m9 11 3 3L22 4" />
        </svg>
      </span>
    );
  }
  if (upper.includes("PESANAN")) {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF4FF] text-brand">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
          <path d="M3 6h18" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      </span>
    );
  }
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
    </span>
  );
}

export function NotificationMenu({ mode = "admin" }: NotificationMenuProps) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const [enablingPush, setEnablingPush] = useState(false);

  const notifClient = mode === "admin" ? api.notifications : customerApi.notifications;

  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, ref);

  const loadNotifications = useCallback(async () => {
    if (isDemoPreviewSession()) return;
    setLoading(true);
    try {
      const res = await notifClient.getAll({ limit: 40 });
      if (res.success && Array.isArray(res.data?.notifications)) {
        setItems(res.data.notifications);
      }
    } catch {
      // Abaikan jika sesi belum aktif atau endpoint belum siap
    } finally {
      setLoading(false);
    }
  }, [notifClient]);

  useEffect(() => {
    setPushPermission(getNotificationPermission());
    void loadNotifications();

    if (isDemoPreviewSession() || typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }

    const source = new EventSource(notifClient.streamUrl, { withCredentials: true });
    source.addEventListener("notification", (event) => {
      try {
        const incoming = JSON.parse((event as MessageEvent).data) as NotificationItem;
        if (!incoming?.id) return;
        setItems((prev) => {
          if (prev.some((n) => n.id === incoming.id)) return prev;
          return [incoming, ...prev].slice(0, 50);
        });
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification(incoming.judul, {
              body: incoming.pesan,
              icon: "/soju.png",
            });
          } catch {
            // Safari/mobile browser mungkin menolak new Notification langsung tanpa SW
          }
        }
      } catch {
        // Payload SSE tidak valid
      }
    });

    return () => {
      source.close();
    };
  }, [loadNotifications, notifClient.streamUrl]);

  const unread = useMemo(() => items.filter((n) => !n.dibacaPada).length, [items]);
  const shown = useMemo(
    () => (onlyUnread ? items.filter((n) => !n.dibacaPada) : items),
    [items, onlyUnread]
  );

  const grouped = useMemo(() => {
    const today: NotificationItem[] = [];
    const earlier: NotificationItem[] = [];
    for (const item of shown) {
      if (isToday(item.dibuatPada)) today.push(item);
      else earlier.push(item);
    }
    return { today, earlier };
  }, [shown]);

  const handleOpenItem = async (item: NotificationItem) => {
    if (!item.dibacaPada) {
      const nowIso = new Date().toISOString();
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, dibacaPada: nowIso } : n)));
      void notifClient.markRead(item.id).catch(() => undefined);
    }
    close();
    if (item.actionUrl) {
      router.push(item.actionUrl);
    }
  };

  const handleMarkAll = async () => {
    if (!unread) return;
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((n) => ({ ...n, dibacaPada: n.dibacaPada ?? nowIso })));
    void notifClient.markAllRead().catch(() => undefined);
  };

  const handleEnablePush = async () => {
    setEnablingPush(true);
    try {
      const res = await enableWebPush(mode);
      setPushPermission(res.status);
    } finally {
      setEnablingPush(false);
    }
  };

  const footerHref = mode === "admin" ? "/dashboard/orders" : "/dashboard-customer/pesanan";
  const footerLabel = mode === "admin" ? "Lihat semua pesanan masuk" : "Lihat semua pesanan saya";

  const renderItem = (n: NotificationItem) => {
    const isUnread = !n.dibacaPada;
    return (
      <li key={n.id}>
        <button
          type="button"
          onClick={() => void handleOpenItem(n)}
          className={
            "flex w-full items-start gap-3 border-b border-[#EEF0F5] px-4 py-3.5 text-left transition hover:bg-[#F7FAFF] " +
            (isUnread ? "bg-[#F5F9FF]" : "bg-white")
          }
        >
          <span
            className={
              "mt-2 size-2 shrink-0 rounded-full " +
              (isUnread ? "bg-brand" : "bg-transparent")
            }
          />
          <NotifTypeIcon tipe={n.tipe} />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className={"text-[14px] leading-snug text-ink " + (isUnread ? "font-bold" : "font-semibold")}>
              {n.judul}
            </span>
            <span className="text-[13px] leading-relaxed text-body">{n.pesan}</span>
            <span className="mt-0.5 text-[12px] font-medium text-faint">
              {formatRelativeTime(n.dibuatPada)}
            </span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void loadNotifications();
        }}
        aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
        aria-expanded={open}
        className={
          "relative flex size-11 items-center justify-center rounded-xl border transition " +
          (open ? "border-[#c5d8ff] bg-[#e8f0ff] text-brand" : "border-line bg-white text-ink shadow-btn hover:bg-app")
        }
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-bad px-1 text-[11px] font-extrabold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-40 mt-2.5 w-[400px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-line bg-white shadow-pop">
          <div className="flex items-center justify-between border-b border-line-soft px-4 py-3.5">
            <span className="text-[16px] font-bold text-ink">Notifikasi</span>
            <button
              type="button"
              onClick={() => void handleMarkAll()}
              disabled={!unread}
              className="min-h-[36px] rounded-lg px-2 text-[13px] font-semibold text-brand transition hover:bg-[#EEF4FF] disabled:text-faint disabled:hover:bg-transparent"
            >
              Tandai semua dibaca
            </button>
          </div>

          {pushPermission === "default" && (
            <div className="flex items-center justify-between gap-3 border-b border-line-soft bg-[#F2F6FF] px-4 py-2.5">
              <p className="text-[12.5px] font-medium leading-snug text-[#1E3A8A]">
                Aktifkan notifikasi browser agar langsung tahu pesanan baru.
              </p>
              <button
                type="button"
                disabled={enablingPush}
                onClick={() => void handleEnablePush()}
                className="shrink-0 rounded-lg bg-brand px-3 py-1.5 text-[12px] font-bold text-white transition hover:opacity-95 disabled:opacity-60"
              >
                {enablingPush ? "..." : "Aktifkan"}
              </button>
            </div>
          )}

          <div className="flex gap-1.5 border-b border-line-soft px-4 py-2.5">
            <button
              type="button"
              onClick={() => setOnlyUnread(false)}
              className={
                "min-h-[36px] rounded-full px-3.5 text-[13px] transition " +
                (!onlyUnread ? "bg-brand font-bold text-white" : "bg-[#EEF2FB] font-semibold text-body hover:text-ink")
              }
            >
              Semua ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setOnlyUnread(true)}
              className={
                "min-h-[36px] rounded-full px-3.5 text-[13px] transition " +
                (onlyUnread ? "bg-brand font-bold text-white" : "bg-[#EEF2FB] font-semibold text-body hover:text-ink")
              }
            >
              Belum dibaca ({unread})
            </button>
          </div>

          <ul className="max-h-[360px] overflow-y-auto">
            {loading && items.length === 0 ? (
              <li className="px-4 py-10 text-center text-[14px] text-muted">Memuat notifikasi…</li>
            ) : shown.length === 0 ? (
              <li className="px-4 py-10 text-center text-[14px] text-muted">
                {onlyUnread ? "Semua notifikasi sudah dibaca." : "Belum ada notifikasi."}
              </li>
            ) : (
              <>
                {grouped.today.length > 0 && (
                  <>
                    <li className="bg-app/60 px-4 py-1.5 text-[11.5px] font-bold uppercase tracking-wider text-faint">
                      Hari ini
                    </li>
                    {grouped.today.map(renderItem)}
                  </>
                )}
                {grouped.earlier.length > 0 && (
                  <>
                    <li className="bg-app/60 px-4 py-1.5 text-[11.5px] font-bold uppercase tracking-wider text-faint">
                      Sebelumnya
                    </li>
                    {grouped.earlier.map(renderItem)}
                  </>
                )}
              </>
            )}
          </ul>

          <Link
            href={footerHref}
            onClick={close}
            className="block border-t border-line-soft bg-[#F8FAFC] px-4 py-3 text-center text-[13.5px] font-bold text-brand hover:underline"
          >
            {footerLabel}
          </Link>
        </div>
      )}
    </div>
  );
}
