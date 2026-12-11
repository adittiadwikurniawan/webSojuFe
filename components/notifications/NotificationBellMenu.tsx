"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, CheckCircle2, ShoppingBag } from "@/components/ui/Icons";
import { api, type NotificationItem } from "@/lib/api";
import { customerApi } from "@/lib/customerApi";
import {
  enableWebPush,
  getNotificationPermission,
  showOsNotification,
  syncWebPushIfGranted,
  type PushPermissionState,
} from "@/lib/pushNotifications";
import { useDismiss } from "@/components/topbar/useDismiss";
import { useNotificationStream, type NotificationMode } from "./useNotificationStream";
import { PushPermissionModal } from "./PushPermissionModal";
import { NotificationToastStack } from "./NotificationToastStack";

const PUSH_DISMISS_KEY = "soju_push_prompt_dismissed_at";

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "Baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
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
        <CheckCircle2 className="h-5 w-5" />
      </span>
    );
  }
  if (upper.includes("PESANAN")) {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#1565F5]">
        <ShoppingBag className="h-5 w-5" />
      </span>
    );
  }
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
      <Bell className="h-5 w-5" />
    </span>
  );
}

interface NotificationBellMenuProps {
  mode?: NotificationMode;
  variant?: "light" | "dark";
}

export function NotificationBellMenu({
  mode = "admin",
  variant = "light",
}: NotificationBellMenuProps) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [pushPermission, setPushPermission] = useState<PushPermissionState>("unsupported");
  const [enablingPush, setEnablingPush] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [processingOrderId, setProcessingOrderId] = useState<number | null>(null);
  const [pushNotice, setPushNotice] = useState<{ type: "ok" | "warn"; text: string } | null>(null);
  const [promptVisible, setPromptVisible] = useState(false);

  const { items, unread, loading, toasts, dismissToast, refresh, markRead, markAllRead } =
    useNotificationStream(mode, true);

  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, ref);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let promptTimer: number | null = null;
    const initTimer = window.setTimeout(() => {
      const perm = getNotificationPermission();
      setPushPermission(perm);

      if (perm === "granted") {
        // Pastikan langganan Web Push tersinkron ke DB backend untuk akun aktif
        void syncWebPushIfGranted(mode);
        return;
      }

      if (perm === "default") {
        const last = Number(window.localStorage.getItem(PUSH_DISMISS_KEY) || "0");
        const sevenDays = 7 * 86_400_000;
        if (!last || Date.now() - last > sevenDays) {
          promptTimer = window.setTimeout(() => setPromptVisible(true), 2000);
        }
      }
    }, 0);

    return () => {
      window.clearTimeout(initTimer);
      if (promptTimer !== null) window.clearTimeout(promptTimer);
    };
  }, [mode]);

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
      await markRead(item.id);
    }
    dismissToast(item.id);
    close();
    if (item.actionUrl) {
      router.push(item.actionUrl);
    }
  };

  const handleQuickProcessOrder = async (item: NotificationItem, orderId: number) => {
    if (mode !== "admin" || processingOrderId === orderId) return;
    setProcessingOrderId(orderId);
    setPushNotice(null);
    try {
      await api.customerOrders.updateStatus(orderId, "DIPROSES");
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("soju:order-updated", {
            detail: { orderId, status: "DIPROSES" },
          })
        );
      }
      if (!item.dibacaPada) {
        await markRead(item.id);
      }
      dismissToast(item.id);
      const kode = typeof item.meta?.kode === "string" ? item.meta.kode : `#${orderId}`;
      setPushNotice({
        type: "ok",
        text: `Pesanan ${kode} berhasil dikonfirmasi dan masuk tahap Diproses.`,
      });
      await refresh(false);
    } catch {
      setPushNotice({
        type: "warn",
        text: "Gagal memproses pesanan langsung. Buka halaman Pesanan Masuk untuk memeriksa status terbaru.",
      });
    } finally {
      setProcessingOrderId(null);
    }
  };

  const handleEnablePush = async () => {
    setEnablingPush(true);
    setPushNotice(null);
    try {
      const res = await enableWebPush(mode);
      setPushPermission(res.status);
      setPromptVisible(false);
      if (res.status === "granted") {
        await showOsNotification(
          "Notifikasi SOJU Aktif!",
          res.pushRegistered
            ? "Push notifikasi browser & pembaruan pesanan kini aktif otomatis."
            : "Notifikasi browser aktif untuk tab SOJU."
        );
        setPushNotice({
          type: "ok",
          text: res.pushRegistered
            ? "Push notifikasi aktif penuh di browser ini."
            : res.reason || "Notifikasi browser aktif.",
        });
      } else {
        setPushNotice({
          type: "warn",
          text: res.reason || "Izin notifikasi belum aktif.",
        });
      }
    } finally {
      setEnablingPush(false);
    }
  };

  const handleTestPush = async () => {
    setTestingPush(true);
    setPushNotice(null);
    try {
      const notifClient = mode === "admin" ? api.notifications : customerApi.notifications;
      // Pastikan subscription tersimpan dulu bila sudah granted
      if (pushPermission === "granted") {
        await syncWebPushIfGranted(mode);
      }
      const res = await notifClient.testPush();
      await refresh(true);

      const webPushConfigured = res?.data?.webPush?.configured !== false;
      const webPushSucceeded = res?.data?.webPush?.succeeded ?? 0;
      if (pushPermission === "granted" && webPushSucceeded === 0) {
        await showOsNotification(
          "Notifikasi SOJU Aktif!",
          mode === "admin"
            ? "Notifikasi pesanan masuk & pembayaran pelanggan siap digunakan."
            : "Notifikasi status pesanan & promo SOJU siap digunakan.",
          mode === "admin" ? "/dashboard/orders" : "/dashboard-customer/pesanan",
          res?.data?.notification?.id
            ? `soju-notif-${res.data.notification.id}`
            : undefined
        );
      }

      setPushNotice({
        type: "ok",
        text:
          webPushSucceeded > 0
            ? `Tes push berhasil terkirim (${webPushSucceeded} perangkat).`
            : !webPushConfigured
              ? "Notifikasi in-app & tab aktif berjalan! (VAPID key belum diisi di env server untuk push saat browser tertutup)."
              : "Tes notifikasi terkirim! Jika banner OS belum muncul, cek izin notifikasi browser di pengaturan OS.",
      });
    } catch {
      setPushNotice({
        type: "warn",
        text: "Gagal mengirim tes notifikasi. Pastikan koneksi ke server aktif.",
      });
    } finally {
      setTestingPush(false);
    }
  };

  const handleDismissPrompt = () => {
    setPromptVisible(false);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(PUSH_DISMISS_KEY, String(Date.now()));
    }
  };

  const footerHref = mode === "admin" ? "/dashboard/orders" : "/dashboard-customer/pesanan";
  const footerLabel = mode === "admin" ? "Lihat semua pesanan masuk" : "Lihat semua pesanan saya";

  const buttonClass =
    variant === "dark"
      ? "relative flex h-10 w-10 items-center justify-center rounded-full border border-white/30 text-white transition hover:bg-white/10"
      : "relative flex size-11 items-center justify-center rounded-xl border transition " +
        (open
          ? "border-[#c5d8ff] bg-[#e8f0ff] text-brand"
          : "border-line bg-white text-ink shadow-btn hover:bg-app");

  const renderItem = (n: NotificationItem) => {
    const isUnread = !n.dibacaPada;
    const upper = String(n.tipe || "").toUpperCase();
    const rawOrderId = n.meta?.pesananId;
    const parsedOrderId = typeof rawOrderId === "number" ? rawOrderId : Number(rawOrderId);
    const canQuickProcess =
      mode === "admin" &&
      (upper === "PESANAN_BARU" || upper === "PEMBAYARAN_LUNAS") &&
      Number.isInteger(parsedOrderId) &&
      parsedOrderId > 0;
    const isProcessing = canQuickProcess && processingOrderId === parsedOrderId;

    return (
      <li
        key={n.id}
        className={
          "border-b border-[#EEF0F5] transition hover:bg-[#F7FAFF] " +
          (isUnread ? "bg-[#F5F9FF]" : "bg-white")
        }
      >
        <div className="flex w-full items-start gap-3 px-4 py-3.5">
          <span
            className={
              "mt-2 size-2 shrink-0 rounded-full " +
              (isUnread ? "bg-[#1565F5]" : "bg-transparent")
            }
          />
          <NotifTypeIcon tipe={n.tipe} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <button
              type="button"
              onClick={() => void handleOpenItem(n)}
              className="flex w-full flex-col gap-0.5 text-left"
            >
              <span
                className={
                  "text-[14px] leading-snug text-slate-900 " +
                  (isUnread ? "font-bold" : "font-semibold")
                }
              >
                {n.judul}
              </span>
              <span className="text-[13px] leading-relaxed text-slate-600">{n.pesan}</span>
              <span className="mt-0.5 text-[12px] font-medium text-slate-400">
                {formatRelativeTime(n.dibuatPada)}
              </span>
            </button>
            {canQuickProcess && (
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => void handleQuickProcessOrder(n, parsedOrderId)}
                  className="inline-flex h-8 items-center justify-center rounded-lg bg-[#1565F5] px-3 text-xs font-bold text-white transition hover:bg-[#0B57D0] disabled:opacity-60"
                >
                  {isProcessing ? "Memproses…" : "Proses Pesanan"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleOpenItem(n)}
                  className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Lihat Detail
                </button>
              </div>
            )}
          </div>
        </div>
      </li>
    );
  };

  return (
    <>
      <div ref={ref} className="relative">
        <button
          type="button"
          onClick={() => {
            const next = !open;
            setOpen(next);
            if (next) void refresh(false);
          }}
          aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
          aria-expanded={open}
          className={buttonClass}
        >
          <Bell className="h-[19px] w-[19px]" />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-red-600 px-1 text-[10.5px] font-extrabold text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 top-full z-50 mt-2.5 w-[390px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
              <span className="text-[16px] font-bold text-slate-900">Notifikasi</span>
              <button
                type="button"
                onClick={() => void markAllRead()}
                disabled={!unread}
                className="min-h-[34px] rounded-lg px-2 text-[13px] font-semibold text-[#1565F5] transition hover:bg-[#EEF4FF] disabled:text-slate-400 disabled:hover:bg-transparent"
              >
                Tandai semua dibaca
              </button>
            </div>

            {pushPermission === "default" && (
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-[#F2F6FF] px-4 py-2.5">
                <p className="text-[12.5px] font-medium leading-snug text-[#1E3A8A]">
                  Aktifkan push notifikasi agar langsung tahu update pesanan.
                </p>
                <button
                  type="button"
                  disabled={enablingPush}
                  onClick={() => void handleEnablePush()}
                  className="shrink-0 rounded-lg bg-[#1565F5] px-3 py-1.5 text-[12px] font-bold text-white transition hover:bg-[#0B57D0] disabled:opacity-60"
                >
                  {enablingPush ? "..." : "Aktifkan"}
                </button>
              </div>
            )}

            {pushPermission === "granted" && (
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-emerald-50/70 px-4 py-2">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Push notifikasi aktif
                </span>
                <button
                  type="button"
                  disabled={testingPush}
                  onClick={() => void handleTestPush()}
                  className="shrink-0 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11.5px] font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
                >
                  {testingPush ? "Mengirim..." : "Tes Push"}
                </button>
              </div>
            )}

            {pushPermission === "denied" && (
              <div className="border-b border-amber-100 bg-amber-50 px-4 py-2.5 text-[12px] leading-snug text-amber-900">
                Notifikasi diblokir browser. Klik ikon gembok di bilah alamat lalu pilih <strong>Izinkan Notifikasi</strong>.
              </div>
            )}

            {pushPermission === "insecure" && (
              <div className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-[12px] leading-snug text-slate-600">
                Push OS butuh <code className="font-mono font-semibold">localhost</code> atau HTTPS. Notifikasi in-app tetap aktif.
              </div>
            )}

            {pushNotice && (
              <div
                className={
                  "border-b px-4 py-2 text-[12px] font-medium " +
                  (pushNotice.type === "ok"
                    ? "border-emerald-100 bg-emerald-50 text-emerald-800"
                    : "border-amber-100 bg-amber-50 text-amber-900")
                }
              >
                {pushNotice.text}
              </div>
            )}

            <div className="flex gap-1.5 border-b border-slate-100 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setOnlyUnread(false)}
                className={
                  "min-h-[34px] rounded-full px-3.5 text-[13px] transition " +
                  (!onlyUnread
                    ? "bg-[#1565F5] font-bold text-white"
                    : "bg-[#EEF2FB] font-semibold text-slate-600 hover:text-slate-900")
                }
              >
                Semua ({items.length})
              </button>
              <button
                type="button"
                onClick={() => setOnlyUnread(true)}
                className={
                  "min-h-[34px] rounded-full px-3.5 text-[13px] transition " +
                  (onlyUnread
                    ? "bg-[#1565F5] font-bold text-white"
                    : "bg-[#EEF2FB] font-semibold text-slate-600 hover:text-slate-900")
                }
              >
                Belum dibaca ({unread})
              </button>
            </div>

            <ul className="max-h-[360px] overflow-y-auto">
              {loading && items.length === 0 ? (
                <li className="px-4 py-10 text-center text-[14px] text-slate-500">
                  Memuat notifikasi…
                </li>
              ) : shown.length === 0 ? (
                <li className="px-4 py-10 text-center text-[14px] text-slate-500">
                  {onlyUnread ? "Semua notifikasi sudah dibaca." : "Belum ada notifikasi."}
                </li>
              ) : (
                <>
                  {grouped.today.length > 0 && (
                    <>
                      <li className="bg-slate-50 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Hari ini
                      </li>
                      {grouped.today.map(renderItem)}
                    </>
                  )}
                  {grouped.earlier.length > 0 && (
                    <>
                      <li className="bg-slate-50 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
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
              className="block border-t border-slate-100 bg-[#F8FAFC] px-4 py-3 text-center text-[13.5px] font-bold text-[#1565F5] hover:underline"
            >
              {footerLabel}
            </Link>
          </div>
        )}
      </div>

      <NotificationToastStack
        toasts={toasts}
        onOpen={(item) => void handleOpenItem(item)}
        onDismiss={dismissToast}
        onQuickProcess={
          mode === "admin"
            ? (item, orderId) => void handleQuickProcessOrder(item, orderId)
            : undefined
        }
        processingOrderId={processingOrderId}
      />

      <PushPermissionModal
        open={promptVisible && pushPermission === "default"}
        mode={mode}
        busy={enablingPush}
        onEnable={() => void handleEnablePush()}
        onDismiss={handleDismissPrompt}
      />
    </>
  );
}
