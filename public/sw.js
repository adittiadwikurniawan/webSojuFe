self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Notifikasi SOJU FnB",
    body: "Ada pembaruan terbaru dari SOJU FnB.",
    url: "/",
    tag: "soju-notif",
    tipe: "INFO",
    meta: null,
  };
  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || payload.body,
        url: parsed.url || payload.url,
        tag: parsed.tag || `soju-${parsed.tipe || "notif"}-${Date.now()}`,
        tipe: parsed.tipe || payload.tipe,
        meta: parsed.meta || null,
      };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const isOrderAction =
    payload.tipe === "PESANAN_BARU" || payload.tipe === "PEMBAYARAN_LUNAS";

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/soju.png",
      badge: "/soju.png",
      tag: payload.tag,
      renotify: false,
      actions: isOrderAction
        ? [{ action: "open_order", title: "Buka Pesanan" }]
        : undefined,
      data: { url: payload.url, meta: payload.meta, tipe: payload.tipe },
    })
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "SHOW_NOTIFICATION") return;
  event.waitUntil(
    self.registration.showNotification(data.title || "Notifikasi SOJU FnB", {
      body: data.body || "",
      icon: "/soju.png",
      badge: "/soju.png",
      tag: data.tag || `soju-local-${Date.now()}`,
      renotify: true,
      data: { url: data.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.navigate(targetUrl).catch(() => undefined);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
