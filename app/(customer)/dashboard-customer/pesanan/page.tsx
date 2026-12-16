"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, CheckCircle2, Copy, CreditCard, RefreshCw, RotateCcw, ShoppingBag } from "@/components/ui/Icons";
import { customerApi } from "@/lib/customerApi";
import { useCart } from "@/components/customer/CartContext";
import { humanizeApiError, isAuthOrRateLimitError } from "@/lib/errorHumanizer";
import { PageErrorCard } from "@/components/ui/PageErrorCard";
import { FormErrorCard } from "@/components/ui/FormErrorCard";

const statusLabel: Record<string, string> = {
  MENUNGGU_KONFIRMASI: "Menunggu konfirmasi dapur",
  DIPROSES: "Sedang disiapkan",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

const paymentBadge: Record<string, { label: string; bg: string; color: string }> = {
  PAID: { label: "Lunas", bg: "#DCFCE7", color: "#047857" },
  SETTLEMENT: { label: "Lunas", bg: "#DCFCE7", color: "#047857" },
  PENDING: { label: "Menunggu Bayar", bg: "#FEF3C7", color: "#B45309" },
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

function getOrderStepIndex(order: any): number {
  const payKey = String(order?.paymentStatus || "UNPAID").toUpperCase();
  const isPaid = payKey === "PAID" || payKey === "SETTLEMENT";
  const st = String(order?.status || "").toUpperCase();
  if (st === "SELESAI") return 3;
  if (st === "DIPROSES") return 2;
  if (isPaid) return 1;
  return 0;
}

const STEP_LABELS = ["Bayar", "Lunas", "Disiapkan", "Selesai"] as const;

function OrderStatusStepper({ order }: { order: any }) {
  const cancelled =
    String(order?.status || "").toUpperCase() === "DIBATALKAN" ||
    ["EXPIRED", "EXPIRE", "CANCEL", "FAILED", "FAILURE"].includes(
      String(order?.paymentStatus || "").toUpperCase()
    );

  if (cancelled) {
    return (
      <div className="my-4 rounded-2xl border border-red-100 bg-red-50/70 px-4 py-2.5 text-xs font-semibold text-red-700">
        Pesanan ini dibatalkan atau batas waktu pembayaran telah berakhir.
      </div>
    );
  }

  const currentIdx = getOrderStepIndex(order);

  return (
    <div className="my-4 rounded-2xl border border-[#EEF2FF] bg-[#FAFBFD] px-3 py-3.5 sm:px-4">
      <div className="grid grid-cols-4 gap-1">
        {STEP_LABELS.map((label, idx) => {
          const done = idx <= currentIdx;
          const active = idx === currentIdx;
          return (
            <div key={label} className="relative flex flex-col items-center text-center">
              {idx > 0 && (
                <div
                  className={`absolute left-[-50%] right-[50%] top-3 h-0.5 ${
                    idx <= currentIdx ? "bg-[#1565F5]" : "bg-slate-200"
                  }`}
                />
              )}
              <span
                className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition ${
                  done
                    ? "bg-[#1565F5] text-white"
                    : "border border-slate-300 bg-white text-slate-400"
                } ${active ? "ring-4 ring-blue-100" : ""}`}
              >
                {idx < currentIdx ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </span>
              <span
                className={`mt-1.5 text-[11px] font-semibold ${
                  done ? "text-[#00236F]" : "text-slate-400"
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CustomerOrdersContent() {
  const cart = useCart();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [orders, setOrders] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [receiptOrderId, setReceiptOrderId] = useState<number | null>(null);
  const [highlightedKode, setHighlightedKode] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const autoLaunchHandledRef = useRef<string | null>(null);
  const pollBusyRef = useRef(false);
  const pollingStoppedRef = useRef(false);

  const loadOrders = useCallback(async () => {
    setError("");
    try {
      const result = await customerApi.getOrders();
      const list = Array.isArray(result.data) ? result.data : [];
      setOrders(list);
      return list;
    } catch (cause: unknown) {
      if (isAuthOrRateLimitError(cause)) {
        pollingStoppedRef.current = true;
      }
      setError(humanizeApiError(cause, "Gagal memuat riwayat pesanan."));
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
      // Fallback silent
    }
  };

  const handleSyncPayment = useCallback(
    async (orderId: number, opts?: { autoOpenReceipt?: boolean; silent?: boolean }) => {
      const silent = opts?.silent === true;
      const autoOpenReceipt = opts?.autoOpenReceipt === true;

      if (!silent) {
        setSyncingId(orderId);
        setActionError("");
      }

      try {
        const res = await customerApi.syncOrderPayment(orderId, { silent });
        const updated = res.data;
        if (updated) {
          setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
          const payKey = String(updated.paymentStatus || "").toUpperCase();
          if (payKey === "PAID" || payKey === "SETTLEMENT") {
            setNotice(
              "Pembayaran Berhasil! Pesanan Anda telah lunas dan sedang diteruskan ke dapur SOJU."
            );
            setHighlightedKode(updated.kode);
            if (autoOpenReceipt) {
              setReceiptOrderId(updated.id);
            }
            return true;
          }
          if (!silent && res.message) {
            setNotice(res.message);
          }
        }
        return false;
      } catch (cause: unknown) {
        if (isAuthOrRateLimitError(cause)) {
          pollingStoppedRef.current = true;
        }
        if (!silent) {
          setActionError(
            humanizeApiError(cause, "Belum dapat mengecek status pembayaran saat ini.")
          );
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

  // 1-Tap Pesan Lagi: masukkan semua item pesanan ke keranjang & arahkan ke checkout
  const handleReorder = (order: any) => {
    const items = Array.isArray(order?.item) ? order.item : [];
    if (items.length === 0) return;
    let added = 0;
    for (const item of items) {
      const productId = item.produkId ?? item.productId;
      if (!productId) continue;
      const qty = Math.max(1, Number(item.jumlah || 1));
      const unitPrice = Math.round(Number(item.hargaSatuan ?? Number(item.subtotal || 0) / qty));
      cart.addItem(
        {
          id: productId,
          namaBarang: item.namaProduk || "Menu SOJU",
          hargaDefault: unitPrice,
          satuan: item.satuan || "pcs",
          gambar: item.produk?.gambar || null,
        },
        item.varian || "",
        qty,
        item.catatan || ""
      );
      added++;
    }
    if (added > 0) {
      setNotice(`Item dari pesanan ${order.kode} ditambahkan kembali ke keranjang!`);
      cart.openCart();
    }
  };

  useEffect(() => {
    const payingParam = searchParams.get("paying")?.trim() || "";
    const orderIdParam = searchParams.get("order_id")?.trim() || "";
    const kodeParam = searchParams.get("kode")?.trim() || "";

    if (kodeParam) setHighlightedKode(kodeParam);

    let cancelled = false;
    pollingStoppedRef.current = false;

    void loadOrders().then(() => {
      if (cancelled) return;
      if (payingParam && autoLaunchHandledRef.current !== `paying:${payingParam}`) {
        autoLaunchHandledRef.current = `paying:${payingParam}`;
        router.replace(`/customer/pembayaran/${encodeURIComponent(payingParam)}`);
        return;
      }
      if (orderIdParam && autoLaunchHandledRef.current !== `return:${orderIdParam}`) {
        autoLaunchHandledRef.current = `return:${orderIdParam}`;
        router.replace(`/customer/pembayaran/${encodeURIComponent(orderIdParam)}`);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [searchParams, loadOrders, router]);

  const activePayingOrder = useMemo(
    () => orders.find((o) => isOrderUnpaidMidtrans(o)) ?? null,
    [orders]
  );

  // SSE real-time refresh saat status pesanan/pembayaran berubah
  useEffect(() => {
    let source: EventSource | null = null;
    try {
      source = new EventSource(customerApi.notifications.streamUrl, {
        withCredentials: true,
      });
      source.addEventListener("notification", () => {
        void loadOrders();
      });
      source.onerror = () => {
        source?.close();
      };
    } catch {
      // Fallback silent
    }
    return () => {
      source?.close();
    };
  }, [loadOrders]);

  // Backup polling 6 detik untuk pesanan pending (berhenti pada 401/403/429)
  useEffect(() => {
    if (!activePayingOrder) return;
    const targetId = activePayingOrder.id;

    const tick = async () => {
      if (pollBusyRef.current || pollingStoppedRef.current) return;
      pollBusyRef.current = true;
      try {
        await handleSyncPayment(targetId, { autoOpenReceipt: true, silent: true });
      } finally {
        pollBusyRef.current = false;
      }
    };

    const interval = window.setInterval(() => {
      void tick();
    }, 6000);

    const onVisible = () => {
      if (document.visibilityState === "visible" && !pollingStoppedRef.current) {
        void tick();
      }
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [activePayingOrder, handleSyncPayment]);

  return (
    <div className="flex flex-col gap-5">
      {/* Banner Ringkas Pembayaran Tertunda (Bersih tanpa teks simulator) */}
      {activePayingOrder && (
        <section
          role="region"
          aria-label="Pembayaran menunggu"
          className="rounded-3xl border border-[#BFDBFE] bg-gradient-to-r from-[#EFF6FF] to-[#F8FAFF] p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="mt-1.5 flex size-2.5 shrink-0">
                <span className="absolute inline-flex size-2.5 animate-ping rounded-full bg-[#2563EB] opacity-75" />
                <span className="relative inline-flex size-2.5 rounded-full bg-[#1565F5]" />
              </span>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#1565F5]">
                  Menunggu Pembayaran
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-[#0F172A]">
                  {activePayingOrder.kode} · {money(activePayingOrder.total)}
                </h2>
                <p className="mt-1 text-[13px] text-slate-600">
                  Selesaikan pembayaran via Midtrans agar pesanan segera diproses oleh dapur SOJU.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/customer/pembayaran/${activePayingOrder.id}`}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#1565F5] px-5 text-[13.5px] font-bold text-white shadow-xs transition hover:bg-[#0B57D0]"
              >
                <CreditCard className="h-4 w-4" />
                Bayar Sekarang
              </Link>
              <button
                type="button"
                disabled={syncingId === activePayingOrder.id}
                onClick={() =>
                  void handleSyncPayment(activePayingOrder.id, { autoOpenReceipt: true })
                }
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-4 text-[13px] font-semibold text-[#1E3A8A] transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncingId === activePayingOrder.id ? "animate-spin" : ""}`}
                />
                {syncingId === activePayingOrder.id ? "Mengecek…" : "Cek Status"}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Ringkasan Keranjang Aktif */}
      <section className="rounded-3xl border bg-white p-5 sm:p-6" style={{ borderColor: "#E2E7FF" }}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#1565F5]">
              <ShoppingBag className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold" style={{ color: "#131B2E" }}>
                Keranjang Saya ({cart.itemCount})
              </h2>
              <p className="text-xs" style={{ color: "#757682" }}>
                Keranjang tersimpan otomatis di akun Anda.
              </p>
            </div>
          </div>
          <Link
            href="/customer/menu"
            className="inline-flex min-h-[42px] items-center rounded-full bg-[#1565F5] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#0B57D0]"
          >
            Pilih Menu
          </Link>
        </div>

        {!cart.items.length ? (
          <p className="mt-4 rounded-xl bg-[#F5F8FF] p-4 text-sm text-slate-600">
            Keranjang masih kosong.
          </p>
        ) : (
          <>
            <div className="mt-4 divide-y">
              {cart.items.map((item) => (
                <div
                  key={item.key}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <span className="font-semibold text-[#131B2E]">
                    {item.nama}
                    {item.varian ? ` · ${item.varian}` : ""} × {item.jumlah}
                    {item.catatan ? ` — ${item.catatan}` : ""}
                  </span>
                  <span className="tabular-nums">
                    {money(item.harga * item.jumlah)}{" "}
                    <button
                      type="button"
                      onClick={() => cart.removeItem(item.key)}
                      className="ml-3 text-xs font-semibold text-red-600 hover:underline"
                    >
                      Hapus
                    </button>
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <div>
                <span className="text-xs text-slate-500">Total sementara (Ongkir Gratis)</span>
                <p className="text-lg font-extrabold text-[#1565F5] tabular-nums">
                  {money(cart.total)}
                </p>
              </div>
              <Link
                href="/customer/checkout"
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#1565F5] px-6 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#0B57D0]"
              >
                Lanjut Checkout →
              </Link>
            </div>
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
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DAE2FD] bg-white px-4 text-sm font-semibold text-[#1E3A8A] transition hover:bg-[#F5F8FF]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat ulang
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-[#6EE7B7] bg-[#ECFDF5] px-4 py-3.5 text-[14px] font-semibold text-[#065F46]"
        >
          <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      <FormErrorCard
        title="Kendala sinkronisasi"
        message={actionError}
        onDismiss={() => setActionError("")}
      />

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="c-skeleton h-48 rounded-3xl" />
          ))}
        </div>
      ) : error ? (
        <PageErrorCard
          title="Pesanan belum berhasil dimuat"
          message={error}
          onRetry={() => void loadOrders()}
        />
      ) : orders.length === 0 ? (
        <div
          className="rounded-3xl border bg-white p-10 text-center"
          style={{ borderColor: "#E2E7FF" }}
        >
          <p className="font-semibold" style={{ color: "#131B2E" }}>
            Belum ada pesanan
          </p>
          <p className="mt-1 text-sm" style={{ color: "#757682" }}>
            Pesanan yang Anda buat saat checkout akan muncul di sini.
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
                isHighlighted ? "ring-2 ring-[#1565F5]" : ""
              }`}
              style={{ borderColor: "#E2E7FF" }}
            >
              <div
                className="flex flex-wrap items-start justify-between gap-3 border-b pb-4"
                style={{ borderColor: "#EEF0F5" }}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-mono text-[14.5px] font-bold" style={{ color: "#131B2E" }}>
                      {order.kode}
                    </p>
                    <button
                      type="button"
                      onClick={() => void copyOrderCode(orderRef)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11.5px] font-bold text-[#1E3A8A] transition hover:bg-[#EFF6FF]"
                    >
                      {copiedKey === orderRef ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedKey === orderRef ? "Tersalin" : "Salin ID"}
                    </button>
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "#757682" }}>
                    {new Date(order.dibuatPada).toLocaleString("id-ID")}
                    {order.alamat ? ` · ${order.alamat}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="rounded-full px-3 py-1 text-xs font-bold"
                    style={{ backgroundColor: payInfo.bg, color: payInfo.color }}
                  >
                    {payInfo.label}
                  </span>
                  <span
                    className="rounded-full bg-[#F2F3FF] px-3 py-1 text-xs font-bold"
                    style={{ color: "#1E3A8A" }}
                  >
                    {statusLabel[order.status] || order.status}
                  </span>
                </div>
              </div>

              {/* 4-Step Visual Progress Stepper */}
              <OrderStatusStepper order={order} />

              <div className="divide-y" style={{ borderColor: "#EEF0F5" }}>
                {(order.item || []).map((item: any) => (
                  <div key={item.id} className="flex justify-between gap-3 py-2.5 text-[14px]">
                    <span style={{ color: "#444651" }}>
                      {item.namaProduk}
                      {item.varian ? ` · ${item.varian}` : ""} × {item.jumlah}
                    </span>
                    <span className="font-semibold tabular-nums" style={{ color: "#131B2E" }}>
                      {money(item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div
                className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-[14.5px]"
                style={{ borderColor: "#EEF0F5" }}
              >
                <span style={{ color: "#757682" }}>Total (Ongkir Gratis)</span>
                <strong className="text-base tabular-nums" style={{ color: "#00236F" }}>
                  {money(order.total)}
                </strong>
              </div>

              <div
                className="mt-4 flex flex-wrap items-center gap-2.5 border-t pt-4"
                style={{ borderColor: "#EEF0F5" }}
              >
                {canPay && (
                  <>
                    <Link
                      href={`/customer/pembayaran/${order.id}`}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#1565F5] px-5 py-2 text-[13.5px] font-bold text-white transition hover:bg-[#0B57D0]"
                    >
                      <CreditCard className="h-4 w-4" />
                      Lanjutkan Pembayaran
                    </Link>
                    <button
                      type="button"
                      disabled={syncingId === order.id}
                      onClick={() =>
                        void handleSyncPayment(order.id, { autoOpenReceipt: true })
                      }
                      className="inline-flex min-h-[42px] items-center rounded-full border border-[#CBD5E1] bg-white px-4 py-2 text-[13.5px] font-bold text-[#1E3A8A] transition hover:bg-[#F8FAFC] disabled:opacity-50"
                    >
                      {syncingId === order.id ? "Mengecek…" : "Cek Status"}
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
                <button
                  type="button"
                  onClick={() => handleReorder(order)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#DAE2FD] bg-[#F5F8FF] px-4 py-2 text-[13.5px] font-bold text-[#1565F5] transition hover:bg-[#E8F0FF]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Pesan Lagi
                </button>
              </div>

              {showReceipt && (() => {
                const isPaid = order.paymentStatus === "PAID";
                const isExpiredOrFailed =
                  order.paymentStatus === "EXPIRED" ||
                  order.paymentStatus === "FAILED" ||
                  order.status === "DIBATALKAN";
                const receiptBorder = isPaid
                  ? "border-[#A7F3D0] bg-[#F8FFFB] text-[#064E3B]"
                  : isExpiredOrFailed
                    ? "border-[#FECACA] bg-[#FEF2F2] text-[#7F1D1D]"
                    : "border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]";
                const receiptDivider = isPaid
                  ? "border-[#A7F3D0]"
                  : isExpiredOrFailed
                    ? "border-[#FECACA]"
                    : "border-[#FDE68A]";
                const paymentBadgeText = isPaid
                  ? `LUNAS${methodLabel ? ` (${String(methodLabel).toUpperCase()})` : ""}`
                  : isExpiredOrFailed
                    ? "KEDALUWARSA / DIBATALKAN"
                    : "MENUNGGU PEMBAYARAN";
                const stageHint = isExpiredOrFailed
                  ? "Pesanan dibatalkan atau batas waktu pembayaran telah berakhir."
                  : !isPaid
                    ? "Menunggu pembayaran Midtrans atau konfirmasi admin. Selesaikan pembayaran lalu klik Cek Status."
                    : order.status === "DIPROSES"
                      ? "Pembayaran lunas dan pesanan sedang disiapkan oleh dapur SOJU."
                      : order.status === "SELESAI"
                        ? "Pesanan telah selesai. Terima kasih telah berbelanja di SOJU!"
                        : "Pembayaran sudah lunas. Pesanan masuk antrean dan menunggu konfirmasi dapur SOJU.";

                return (
                <div className={`mt-4 rounded-2xl border-2 border-dashed p-5 text-[13.5px] ${receiptBorder}`}>
                  <div className={`flex flex-wrap items-center justify-between gap-2 border-b border-dashed pb-3 ${receiptDivider}`}>
                    <div>
                      <p className="text-[15px] font-extrabold tracking-tight">
                        STRUK DIGITAL SOJU FnB
                      </p>
                      <p className="font-mono text-xs opacity-80">{order.kode}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="rounded-lg border border-current/30 bg-white px-3 py-1.5 text-xs font-bold transition hover:bg-white/80 print:hidden"
                    >
                      Cetak Struk
                    </button>
                  </div>

                  <div className="mt-3 rounded-xl bg-white/80 px-3.5 py-2.5 text-[12.5px] font-semibold leading-relaxed">
                    {stageHint}
                  </div>

                  <div className="mt-3 space-y-1.5">
                    <p>
                      Status Pembayaran: <strong>{paymentBadgeText}</strong>
                    </p>
                    <p>
                      Status Pesanan: <strong>{statusLabel[order.status] || order.status}</strong>
                    </p>
                    {order.namaPenerima && <p>Penerima: {order.namaPenerima}</p>}
                    {order.noTelepon && <p>No. HP: {order.noTelepon}</p>}
                    {order.paidAt && (
                      <p>Waktu Bayar: {new Date(order.paidAt).toLocaleString("id-ID")}</p>
                    )}
                    {order.alamat && <p>Pengiriman: {order.alamat}</p>}
                    {order.catatan && <p>Catatan: {order.catatan}</p>}
                  </div>

                  <div className={`my-3 space-y-1 border-y border-dashed py-2.5 ${receiptDivider}`}>
                    {(order.item || []).map((item: any) => (
                      <div key={item.id} className="flex justify-between gap-2 text-[13px]">
                        <span>
                          {item.namaProduk}
                          {item.varian ? ` (${item.varian})` : ""} × {item.jumlah}
                        </span>
                        <span className="font-semibold tabular-nums">{money(item.subtotal)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[13px]">
                      <span>Ongkos Kirim</span>
                      <span className="font-semibold">Gratis (Rp 0)</span>
                    </div>
                    <div className="flex justify-between text-[15px] font-extrabold">
                      <span>{isPaid ? "Total Dibayar" : "Total Tagihan"}</span>
                      <span className="tabular-nums">{money(order.total)}</span>
                    </div>
                  </div>
                </div>
                );
              })()}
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
