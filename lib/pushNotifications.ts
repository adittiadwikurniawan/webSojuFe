"use client";

import { api } from "@/lib/api";
import { customerApi } from "@/lib/customerApi";

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function isWebPushSupported(): boolean {
  return (
    isBrowserNotificationSupported() &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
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

export async function enableWebPush(
  mode: "admin" | "customer"
): Promise<{ status: "granted" | "denied" | "unsupported"; pushRegistered: boolean }> {
  if (!isBrowserNotificationSupported()) {
    return { status: "unsupported", pushRegistered: false };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { status: "denied", pushRegistered: false };
  }

  if (!isWebPushSupported()) {
    return { status: "granted", pushRegistered: false };
  }

  try {
    const notifClient = mode === "admin" ? api.notifications : customerApi.notifications;
    const vapidRes = await notifClient.getVapidPublicKey();
    const publicKey = vapidRes?.data?.publicKey?.trim();
    if (!publicKey || !vapidRes?.data?.configured) {
      return { status: "granted", pushRegistered: false };
    }

    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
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
      return { status: "granted", pushRegistered: true };
    }
  } catch {
    // Tetap sukses menggunakan Browser Notification + SSE saat Service Worker/VAPID tidak aktif di lokal.
  }

  return { status: "granted", pushRegistered: false };
}
