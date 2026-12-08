"use client";

import { api } from "@/lib/api";
import { customerApi } from "@/lib/customerApi";

export type PushPermissionState =
  | NotificationPermission
  | "insecure"
  | "unsupported";

export function isSecureOriginForPush(): boolean {
  if (typeof window === "undefined") return false;
  if (window.isSecureContext) return true;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function isWebPushSupported(): boolean {
  return (
    isBrowserNotificationSupported() &&
    isSecureOriginForPush() &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

export function getNotificationPermission(): PushPermissionState {
  if (typeof window === "undefined") return "unsupported";
  if (!isSecureOriginForPush()) return "insecure";
  if (!isBrowserNotificationSupported()) return "unsupported";
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Menampilkan notifikasi OS melalui Service Worker (kompatibel Desktop + Android + iOS PWA),
 * dengan fallback ke `new Notification(...)` bila Service Worker belum siap.
 */
export async function showOsNotification(
  title: string,
  body: string,
  url?: string | null,
  tag?: string
): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission !== "granted") return false;

  const notifOptions: NotificationOptions = {
    body,
    icon: "/soju.png",
    badge: "/soju.png",
    tag: tag || `soju-${Date.now()}`,
    data: { url: url || "/" },
  };

  try {
    if ("serviceWorker" in navigator && isSecureOriginForPush()) {
      let reg = await navigator.serviceWorker.getRegistration("/sw.js");
      if (!reg) {
        reg = await navigator.serviceWorker.register("/sw.js");
      }
      await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, notifOptions);
        return true;
      }
    }
  } catch {
    // Lanjut ke fallback Notification constructor
  }

  try {
    const n = new Notification(title, {
      body,
      icon: "/soju.png",
      tag: tag || `soju-${Date.now()}`,
    });
    if (url) {
      n.onclick = () => {
        window.focus();
        window.location.href = url;
      };
    }
    return true;
  } catch {
    return false;
  }
}

async function registerPushSubscription(
  mode: "admin" | "customer"
): Promise<{ pushRegistered: boolean; reason?: string }> {
  if (!isWebPushSupported()) {
    return {
      pushRegistered: false,
      reason: "Browser hanya mendukung notifikasi tab aktif (Web Push latar belakang tidak didukung).",
    };
  }

  try {
    const notifClient = mode === "admin" ? api.notifications : customerApi.notifications;
    const vapidRes = await notifClient.getVapidPublicKey();
    const publicKey = vapidRes?.data?.publicKey?.trim();
    if (!publicKey || !vapidRes?.data?.configured) {
      return {
        pushRegistered: false,
        reason: "Notifikasi tab aktif siap; kunci Web Push server belum aktif.",
      };
    }

    const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      try {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      } catch {
        // Jika subscription lama korup/kunci VAPID berubah, coba bersihkan lalu daftar ulang
        const stale = await registration.pushManager.getSubscription();
        if (stale) await stale.unsubscribe().catch(() => undefined);
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }
    }

    const json = subscription.toJSON();
    if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
      await notifClient.subscribe({
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
      });
      return { pushRegistered: true };
    }
    return {
      pushRegistered: false,
      reason: "Langganan push browser belum mengembalikan kunci enkripsi.",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    return {
      pushRegistered: false,
      reason: msg
        ? `Notifikasi tab aktif siap (push latar belakang terkendala: ${msg}).`
        : "Notifikasi tab aktif siap; push latar belakang belum tersambung.",
    };
  }
}

export async function enableWebPush(mode: "admin" | "customer"): Promise<{
  status: PushPermissionState;
  pushRegistered: boolean;
  reason?: string;
}> {
  if (!isSecureOriginForPush()) {
    return {
      status: "insecure",
      pushRegistered: false,
      reason: "Buka lewat localhost atau HTTPS agar Push Notifikasi browser bisa diaktifkan.",
    };
  }
  if (!isBrowserNotificationSupported()) {
    return {
      status: "unsupported",
      pushRegistered: false,
      reason: "Browser ini belum mendukung fitur Push Notifikasi OS.",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      status: permission,
      pushRegistered: false,
      reason:
        permission === "denied"
          ? "Izin notifikasi diblokir browser. Klik ikon gembok di address bar lalu ubah Notifikasi ke Izinkan."
          : "Izin notifikasi belum disetujui.",
    };
  }

  const reg = await registerPushSubscription(mode);
  return {
    status: "granted",
    pushRegistered: reg.pushRegistered,
    reason: reg.reason,
  };
}

/**
 * Sinkronisasi diam-diam saat pengguna sudah login dan izin notifikasi browser = granted,
 * memastikan langganan PushSubscription selalu tersimpan di DB backend untuk akun aktif.
 */
export async function syncWebPushIfGranted(mode: "admin" | "customer"): Promise<boolean> {
  if (getNotificationPermission() !== "granted") return false;
  const res = await registerPushSubscription(mode);
  return res.pushRegistered;
}
