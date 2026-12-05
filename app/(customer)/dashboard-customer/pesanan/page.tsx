"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { customerApi } from "@/lib/customerApi";
import { useCart } from "@/components/customer/CartContext";
import {
  openMidtransSnapPayment,
  type MidtransPaymentConfig,
} from "@/lib/midtransSnap";

const statusLabel: Record<string, string> = {
  MENUNGGU_KONFIRMASI: "Menunggu konfirmasi dapur",
  DIPROSES: "Sedang disiapkan",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

const paymentBadge: Record<string, { label: string; bg: string; color: string }> = {
  PAID: { label: "Lunas (Midtrans)", bg: "#DCFCE7", color: "#047857" },
  SETTLEMENT: { label: "Lunas (Midtrans)", bg: "#DCFCE7", color: "#047857" },
  PENDING: { label: "Menunggu Pembayaran", bg: "#FEF3C7", color: "#B45309" },
  UNPAID: { label: "Belum Dibayar", bg: "#FEF3C7", color: "#B45309" },
  EXPIRED: { label: "Kedaluwarsa", bg: "#FEE2E2", color: "#B91C1C" },
  EXPIRE: { label: "Kedaluwarsa", bg: "#FEE2E2", color: "#B91C1C" },
  CANCEL: { label: "Dibatalkan", bg: "#FEE2E2", color: "#B91C1C" },
  FAILED: { label: "Gagal", bg: "#FEE2E2", color: "#B91C1C" },
  FAILURE: { label: "Gagal", bg: "#FEE2E2", color: "#B91C1C" },
};

const money = (value: unknown) => `Rp ${Number(value || 0).toLocaleString("id-ID")}`;

function isOrderUnpaidMidtrans(order: any): boolean {
  const payKey = String(order?.paymentStatus || "UNPAID").toUpperCase();
  const isPending = payKey === "PENDING" || payKey === "UNPAID";
  const notCancelled = String(order?.status || "").toUpperCase() !== "DIBATALKAN";
  const hasMidtrans =
    Boolean(order?.snapToken) ||
    (typeof order?.snapRedirectUrl === "string" && /^https?:\/\//i.test(order.snapRedirectUrl));
  return isPending && notCancelled && hasMidtrans;
}

function CustomerOrdersContent() {
  const cart = useCart();
  const searchParams = useSearchParams();
  const [orders, setOrders] = useState<any[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<MidtransPaymentConfig | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [receiptOrderId, setReceiptOrderId] = useState<number | null>(null);
  const [activePayingOrderId, setActivePayingOrderId] = useState<number | null>(null);
  const [highlightedKode, setHighlightedKode] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const autoLaunchHandledRef = useRef<string | null>(null);
  const pollBusyRef = useRef(false);

  const loadOrders = useCallback(async () => {
    setError("");
    try {
      const result = await customerApi.getOrders();
      const list = Array.isArray(result.data) ? result.data : [];
      setOrders(list);
      return list;
    } catch (cause: any) {
      setError(cause?.message || "Gagal memuat pesanan.");
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const copyOrderCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedKey(code);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === code ? null : current));
      }, 2000);
    } catch {
      // Fallback jika clipboard diblokir browser
    }
  };

  const handleSyncPayment = useCallback(
    async (
      orderId: number,
      opts?: { autoOpenReceipt?: boolean; silent?: boolean }
    ) => {
      const silent = opts?.silent === true;
      const autoOpenReceipt = opts?.autoOpenReceipt === true;

      if (!silent) {
        setSyncingId(orderId);
        setError("");
      }

      try {
        const res = await customerApi.syncOrderPayment(orderId, { silent });
        const updated = res.data;
        if (updated) {
          setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
          const payKey = String(updated.paymentStatus || "").toUpperCase();
          if (payKey === "PAID" || payKey === "SETTLEMENT") {
            setActivePayingOrderId((cur) => (cur === orderId ? null : cur));
            setNotice(
              "Pembayaran Berhasil! Pesanan Anda telah lunas dan sedang menunggu konfirmasi dapur SOJU."
            );
            setHighlightedKode(updated.kode);
            if (autoOpenReceipt) {
              setReceiptOrderId(updated.id);
            }
            return true;
          }
          if (
            payKey === "EXPIRED" ||
            payKey === "EXPIRE" ||
            payKey === "FAILED" ||
            payKey === "CANCEL"
          ) {
            setActivePayingOrderId((cur) => (cur === orderId ? null : cur));
            if (!silent) {
              setNotice(res.message || "Pembayaran kedaluwarsa atau dibatalkan.");
            }
            return false;
          }
          if (!silent && res.message) {
            setNotice(res.message);
          }
        }
        return false;
      } catch (cause: any) {
        if (!silent) {
          setError(cause?.message || "Gagal mengecek status pembayaran Midtrans.");
        }
        return false;
      } finally {
        if (!silent) {
          setSyncingId(null);
        }
      }
    },
    []
  );

  const launchPaymentPopup = useCallback(
    async (order: any, cfgOverride?: MidtransPaymentConfig | null) => {
      const cfg = cfgOverride ?? paymentConfig;
      setActivePayingOrderId(order.id);
      setHighlightedKode(order.kode);
      setError("");

      await openMidtransSnapPayment({
        snapToken: order.snapToken,
        snapRedirectUrl: order.snapRedirectUrl,
        config: cfg,
        callbacks: {
          onSuccess: () => {
            void handleSyncPayment(order.id, { autoOpenReceipt: true });
          },
          onPending: () => {
            setNotice(
              "Instruksi pembayaran sudah dibuat. Jika Anda memakai Simulator Midtrans Sandbox, klik tombol Simulator di atas — halaman ini otomatis mendeteksi status Lunas setiap 3 detik."
            );
            void handleSyncPayment(order.id, { autoOpenReceipt: true, silent: true });
          },
          onError: () => {
            setError("Pembayaran belum berhasil diproses di Midtrans. Silakan coba lagi.");
          },
          onClose: () => {
            void handleSyncPayment(order.id, { autoOpenReceipt: true, silent: true });
          },
        },
      });
    },
    [paymentConfig, handleSyncPayment]
  );

  // Inisialisasi daftar pesanan, konfigurasi publik Midtrans, serta auto-launch popup / auto-sync dari URL
  useEffect(() => {
    const payingParam = searchParams.get("paying")?.trim() || "";
    const orderIdParam = searchParams.get("order_id")?.trim() || "";
    const kodeParam = searchParams.get("kode")?.trim() || "";

    if (kodeParam) {
      setHighlightedKode(kodeParam);
    }

    let cancelled = false;

    void Promise.all([
      loadOrders(),
      customerApi
        .getPaymentConfig()
        .then((res) => res.data ?? null)
        .catch(() => null),
    ]).then(async ([list, cfg]) => {
      if (cancelled) return;
      if (cfg) setPaymentConfig(cfg);

      // 1. Baru selesai checkout (?paying=<id>) -> langsung buka popup Snap.js di atas halaman user + mulai auto-polling
      if (payingParam && autoLaunchHandledRef.current !== `paying:${payingParam}`) {
        autoLaunchHandledRef.current = `paying:${payingParam}`;
        const targetId = Number(payingParam);
        const matched = list.find((o: any) => Number(o.id) === targetId);
        if (matched && isOrderUnpaidMidtrans(matched)) {
          await launchPaymentPopup(matched, cfg);
        }
        if (typeof window !== "undefined") {
          window.history.replaceState({}, "", "/dashboard-customer/pesanan");
        }
        return;
      }

      // 2. Kembali dari redirect Midtrans (?order_id=<kode>) -> langsung sync & buka Struk Digital
      if (orderIdParam && autoLaunchHandledRef.current !== `return:${orderIdParam}`) {
        autoLaunchHandledRef.current = `return:${orderIdParam}`;
        setHighlightedKode(orderIdParam);

        const matched = list.find(
          (o: any) => o.midtransOrderId === orderIdParam || o.kode === orderIdParam
        );
        if (matched) {
          const payKey = String(matched.paymentStatus || "").toUpperCase();
          if (payKey === "PAID" || payKey === "SETTLEMENT") {
            setNotice(
              "Pembayaran Berhasil! Pesanan Anda telah lunas dan sedang menunggu konfirmasi dapur SOJU."
            );
            setReceiptOrderId(matched.id);
          } else {
            setActivePayingOrderId(matched.id);
            await handleSyncPayment(matched.id, { autoOpenReceipt: true });
          }
        }
        if (typeof window !== "undefined") {
          window.history.replaceState({}, "", "/dashboard-customer/pesanan");
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [searchParams, loadOrders, launchPaymentPopup, handleSyncPayment]);

  // Tentukan pesanan Midtrans PENDING yang aktif dipantau secara otomatis
  const activePayingOrder = useMemo(() => {
    if (activePayingOrderId !== null) {
      const explicit = orders.find((o) => o.id === activePayingOrderId);
      if (explicit && isOrderUnpaidMidtrans(explicit)) return explicit;
    }
    return orders.find((o) => isOrderUnpaidMidtrans(o)) ?? null;
  }, [orders, activePayingOrderId]);

  // Auto-polling loop setiap 3 detik selama ada pesanan Midtrans yang menunggu pembayaran!
  // Begitu user klik "Bayar" di Midtrans Sandbox Simulator (di tab mana pun), halaman ini otomatis
  // berubah ke Lunas + Menunggu Konfirmasi Dapur dan membuka Struk Digital.
  useEffect(() => {
    if (!activePayingOrder) return;
    const targetId = activePayingOrder.id;

    const tick = async () => {
      if (pollBusyRef.current) return;
      pollBusyRef.current = true;
      try {
        await handleSyncPayment(targetId, { autoOpenReceipt: true, silent: true });
      } finally {
        pollBusyRef.current = false;
      }
    };

    const interval = window.setInterval(() => {
      void tick();
    }, 3000);

    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        void tick();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [activePayingOrder, handleSyncPayment]);

  const isSandboxMode = paymentConfig ? !paymentConfig.isProduction : true;
  const simulatorUrl =
    paymentConfig?.simulatorUrl || "https://simulator.sandbox.midtrans.com/";

  return (
    <div className="flex flex-col gap-5">
      {/* Banner Pemantauan Pembayaran Aktif (Auto-Loop setiap 3 detik + Salin ID + Link Simulator Sandbox) */}
      {activePayingOrder && (
        <section
          role="region"
          aria-label="Pembayaran Midtrans aktif"
          className="rounded-3xl border-2 border-[#93C5FD] bg-[#F0F7FF] p-5 shadow-sm sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="mt-1.5 flex size-3 shrink-0">
                <span className="absolute inline-flex size-3 animate-ping rounded-full bg-[#2563EB] opacity-75" />
                <span className="relative inline-flex size-3 rounded-full bg-[#1D4ED8]" />
              </span>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                  Pemantauan Otomatis Aktif (Cek Tiap 3 Detik)
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#0F172A]">
                  Menunggu Pembayaran · {money(activePayingOrder.total)}
                </h2>
                <p className="mt-1 text-[13.5px] leading-relaxed text-[#334155]">
                  Selesaikan pembayaran di Midtrans. Begitu pembayaran berhasil (termasuk lewat Simulator Midtrans Sandbox), halaman ini akan <strong>otomatis berubah menjadi Lunas</strong> dan menampilkan <strong>Struk Digital</strong> tanpa perlu refresh manual.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[#BFDBFE] bg-white px-4 py-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              ID Pesanan:
            </span>
            <code className="font-mono text-[13.5px] font-bold text-[#0F172A]">
              {activePayingOrder.midtransOrderId || activePayingOrder.kode}
            </code>
            <button
              type="button"
              onClick={() =>
                void copyOrderCode(
                  activePayingOrder.midtransOrderId || activePayingOrder.kode
                )
              }
              className="ml-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-bold text-[#1E3A8A] transition hover:bg-[#EFF6FF]"
            >
              {copiedKey === (activePayingOrder.midtransOrderId || activePayingOrder.kode)
                ? "✓ Tersalin!"
                : "Salin ID Pesanan"}
            </button>
          </div>

          {isSandboxMode && (
            <p className="mt-3 rounded-xl bg-white/80 px-3.5 py-2.5 text-[13px] leading-relaxed text-[#1E3A8A]">
              <strong>Cara Demo Midtrans Sandbox:</strong> Klik <strong>Buka Pembayaran Midtrans</strong> → pilih metode (mis. Virtual Account / QRIS) → salin nomor VA/QR dari layar Midtrans → buka <strong>Simulator Sandbox</strong>, tempel &amp; klik <strong>Bayar</strong>. Dalam 3 detik halaman SOJU otomatis lanjut ke <strong>Lunas &amp; Menunggu Konfirmasi Dapur</strong>.
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void launchPaymentPopup(activePayingOrder)}
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#1E3A8A] px-5 text-[14px] font-bold text-white transition hover:opacity-95"
            >
              Buka Pembayaran Midtrans
            </button>
            {isSandboxMode && (
              <a
                href={simulatorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#1E3A8A] bg-white px-4 text-[13.5px] font-bold text-[#1E3A8A] transition hover:bg-[#EFF6FF]"
              >
                Buka Simulator Sandbox ↗
              </a>
            )}
            {activePayingOrder.snapRedirectUrl && (
              <a
                href={activePayingOrder.snapRedirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#CBD5E1] bg-white px-4 text-[13.5px] font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Buka di Tab Baru ↗
              </a>
            )}
            <button
              type="button"
              disabled={syncingId === activePayingOrder.id}
              onClick={() =>
                void handleSyncPayment(activePayingOrder.id, { autoOpenReceipt: true })
              }
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#059669] bg-white px-4 text-[13.5px] font-bold text-[#047857] transition hover:bg-[#ECFDF5] disabled:opacity-50"
            >
              {syncingId === activePayingOrder.id ? "Mengecek..." : "Cek Status Sekarang"}
            </button>
          </div>
        </section>
      )}

      <section className="rounded-3xl border bg-white p-5 sm:p-6" style={{ borderColor: "#E2E7FF" }}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold" style={{ color: "#131B2E" }}>
              Keranjang Saya ({cart.itemCount})
            </h2>
            <p className="mt-1 text-sm" style={{ color: "#757682" }}>
              Keranjang tersimpan di akun dan dapat dilanjutkan kapan saja.
            </p>
          </div>
          <Link
            href="/customer/menu"
            className="inline-flex min-h-[44px] items-center rounded-full px-5 py-2.5 text-sm font-bold text-white"
            style={{ backgroundColor: "#1E3A8A" }}
          >
            Pilih Menu
          </Link>
        </div>
        {!cart.items.length ? (
          <p className="mt-5 rounded-xl bg-[#F2F3FF] p-4 text-sm text-slate-600">Keranjang masih kosong.</p>
        ) : (
          <>
            <div className="mt-4 divide-y">
              {cart.items.map((item) => (
                <div key={item.key} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <span className="font-semibold">
                    {item.nama}
                    {item.varian ? ` · ${item.varian}` : ""} × {item.jumlah}
                    {item.catatan ? ` — ${item.catatan}` : ""}
                  </span>
                  <span>
                    {money(item.harga * item.jumlah)}{" "}
                    <button
                      type="button"
                      onClick={() => cart.removeItem(item.key)}
                      className="ml-3 text-xs font-semibold text-red-700"
                    >
                      Hapus
                    </button>
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between border-t pt-4">
              <strong>Total sementara (Gratis Ongkir)</strong>
              <strong>{money(cart.total)}</strong>
            </div>
            <Link
              href="/customer/checkout"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-full px-5 py-3 text-sm font-bold text-white"
              style={{ backgroundColor: "#1E3A8A" }}
            >
              Lanjut Checkout
            </Link>
          </>
        )}
      </section>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold" style={{ color: "#131B2E" }}>
          Riwayat Pesanan
        </h2>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="min-h-[40px] rounded-xl border border-[#DAE2FD] bg-white px-4 text-sm font-semibold"
          style={{ color: "#1E3A8A" }}
        >
          Muat ulang
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-[#6EE7B7] bg-[#ECFDF5] px-4 py-3.5 text-[14px] font-semibold text-[#065F46]"
        >
          <svg className="mt-0.5 shrink-0" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <path d="m9 11 3 3L22 4" />
          </svg>
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Memuat pesanan…</p>
      ) : error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border bg-white p-10 text-center" style={{ borderColor: "#E2E7FF" }}>
          <p className="font-semibold" style={{ color: "#131B2E" }}>
            Belum ada pesanan
          </p>
          <p className="mt-1 text-sm" style={{ color: "#757682" }}>
            Pesanan yang dikirim saat checkout akan muncul di sini.
          </p>
        </div>
      ) : (
        orders.map((order) => {
          const payKey = String(order.paymentStatus || "UNPAID").toUpperCase();
          const payInfo = paymentBadge[payKey] || paymentBadge.UNPAID;
          const canPay = isOrderUnpaidMidtrans(order);
          const isPaid = payKey === "PAID" || payKey === "SETTLEMENT";
          const methodLabel = order.paymentMethod || order.paymentType;
          const showReceipt = receiptOrderId === order.id;
          const orderRef = order.midtransOrderId || order.kode;
          const isHighlighted =
            highlightedKode !== null &&
            (order.kode === highlightedKode || order.midtransOrderId === highlightedKode);

          return (
            <article
              key={order.id}
              className={`rounded-3xl border bg-white p-5 transition sm:p-6 ${
                isHighlighted ? "ring-2 ring-[#1E3A8A]" : ""
              }`}
              style={{ borderColor: "#E2E7FF" }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: "#EEF0F5" }}>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-mono text-[14.5px] font-bold" style={{ color: "#131B2E" }}>
                      {order.kode}
                    </p>
                    <button
                      type="button"
                      onClick={() => void copyOrderCode(orderRef)}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11.5px] font-bold text-[#1E3A8A] transition hover:bg-[#EFF6FF]"
                    >
                      {copiedKey === orderRef ? "✓ Tersalin" : "Salin ID"}
                    </button>
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "#757682" }}>
                    {new Date(order.dibuatPada).toLocaleString("id-ID")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full px-3 py-1.5 text-xs font-bold" style={{ backgroundColor: payInfo.bg, color: payInfo.color }}>
                    {payInfo.label}
                  </span>
                  <span className="rounded-full bg-[#F2F3FF] px-3 py-1.5 text-xs font-bold" style={{ color: "#1E3A8A" }}>
                    {statusLabel[order.status] || order.status}
                  </span>
                </div>
              </div>

              <div className="divide-y" style={{ borderColor: "#EEF0F5" }}>
                {(order.item || []).map((item: any) => (
                  <div key={item.id} className="flex justify-between gap-3 py-3 text-[14px]">
                    <span style={{ color: "#444651" }}>
                      {item.namaProduk}
                      {item.varian ? ` · ${item.varian}` : ""} × {item.jumlah}
                    </span>
                    <span className="font-semibold" style={{ color: "#131B2E" }}>
                      {money(item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-[14.5px]" style={{ borderColor: "#EEF0F5" }}>
                <span style={{ color: "#757682" }}>Total (Ongkir Gratis)</span>
                <strong style={{ color: "#00236F" }}>{money(order.total)}</strong>
              </div>

              {(canPay || isPaid) && (
                <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t pt-4" style={{ borderColor: "#EEF0F5" }}>
                  {canPay && (
                    <>
                      <button
                        type="button"
                        onClick={() => void launchPaymentPopup(order)}
                        className="inline-flex min-h-[42px] items-center rounded-full bg-[#1E3A8A] px-5 py-2 text-[13.5px] font-bold text-white transition hover:opacity-90"
                      >
                        Bayar via Midtrans
                      </button>
                      <button
                        type="button"
                        disabled={syncingId === order.id}
                        onClick={() =>
                          void handleSyncPayment(order.id, { autoOpenReceipt: true })
                        }
                        className="inline-flex min-h-[42px] items-center rounded-full border border-[#CBD5E1] bg-white px-4 py-2 text-[13.5px] font-bold text-[#1E3A8A] transition hover:bg-[#F8FAFC] disabled:opacity-50"
                      >
                        {syncingId === order.id ? "Mengecek..." : "Cek Status Pembayaran"}
                      </button>
                    </>
                  )}
                  {isPaid && (
                    <button
                      type="button"
                      onClick={() => setReceiptOrderId(showReceipt ? null : order.id)}
                      className="inline-flex min-h-[42px] items-center rounded-full border border-[#059669] px-5 py-2 text-[13.5px] font-bold text-[#047857] transition hover:bg-[#ECFDF5]"
                    >
                      {showReceipt ? "Tutup Struk Digital" : "Lihat Struk Digital"}
                    </button>
                  )}
                </div>
              )}

              {showReceipt && (
                <div className="mt-4 rounded-2xl border-2 border-dashed border-[#A7F3D0] bg-[#F8FFFB] p-5 text-[13.5px] text-[#064E3B]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#A7F3D0] pb-3">
                    <div>
                      <p className="text-[15px] font-extrabold tracking-tight text-[#065F46]">STRUK DIGITAL SOJU</p>
                      <p className="font-mono text-xs text-[#047857]">{order.kode}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="rounded-lg border border-[#059669] bg-white px-3 py-1.5 text-xs font-bold text-[#047857] transition hover:bg-[#ECFDF5] print:hidden"
                    >
                      Cetak Struk
                    </button>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    <p>
                      Status Pembayaran:{" "}
                      <strong className="text-[#047857]">
                        LUNAS{methodLabel ? ` (${String(methodLabel).toUpperCase()})` : ""}
                      </strong>
                    </p>
                    <p>
                      Status Pesanan: <strong>{statusLabel[order.status] || order.status}</strong>
                    </p>
                    {order.paidAt && (
                      <p>Waktu Bayar: {new Date(order.paidAt).toLocaleString("id-ID")}</p>
                    )}
                    {order.namaPenerima && <p>Penerima: {order.namaPenerima}</p>}
                  </div>

                  <div className="my-3 space-y-1 border-y border-dashed border-[#A7F3D0] py-2.5">
                    {(order.item || []).map((item: any) => (
                      <div key={item.id} className="flex justify-between gap-2 text-[13px]">
                        <span>
                          {item.namaProduk}
                          {item.varian ? ` (${item.varian})` : ""} × {item.jumlah}
                        </span>
                        <span className="font-semibold">{money(item.subtotal)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[13px]">
                      <span>Ongkos Kirim</span>
                      <span className="font-semibold">Gratis (Rp 0)</span>
                    </div>
                    <div className="flex justify-between text-[15px] font-extrabold text-[#065F46]">
                      <span>Total Dibayar</span>
                      <span>{money(order.total)}</span>
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}

export default function CustomerOrdersPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Memuat riwayat pesanan…</p>}>
      <CustomerOrdersContent />
    </Suspense>
  );
}
