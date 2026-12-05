"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { customerApi } from "@/lib/customerApi";
import { useCart } from "@/components/customer/CartContext";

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

function CustomerOrdersContent() {
  const cart = useCart();
  const searchParams = useSearchParams();
  const [orders, setOrders] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [receiptOrderId, setReceiptOrderId] = useState<number | null>(null);
  const [highlightedKode, setHighlightedKode] = useState<string | null>(null);
  const autoSyncHandledRef = useRef<string | null>(null);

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

  const handleSyncPayment = useCallback(async (orderId: number, autoOpenReceipt = false) => {
    setSyncingId(orderId);
    setError("");
    try {
      const res = await customerApi.syncOrderPayment(orderId);
      const updated = res.data;
      if (updated) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
        const payKey = String(updated.paymentStatus || "").toUpperCase();
        if (payKey === "PAID" || payKey === "SETTLEMENT") {
          setNotice("Pembayaran Berhasil! Pesanan Anda sedang menunggu konfirmasi dapur SOJU.");
          if (autoOpenReceipt) {
            setReceiptOrderId(updated.id);
          }
        } else if (res.message) {
          setNotice(res.message);
        }
      }
    } catch (cause: any) {
      setError(cause?.message || "Gagal mengecek status pembayaran Midtrans.");
    } finally {
      setSyncingId(null);
    }
  }, []);

  useEffect(() => {
    const orderIdParam = searchParams.get("order_id")?.trim() || "";
    const kodeParam = searchParams.get("kode")?.trim() || "";

    if (kodeParam) {
      setHighlightedKode(kodeParam);
    }

    void loadOrders().then(async (list) => {
      if (!orderIdParam || autoSyncHandledRef.current === orderIdParam) return;
      autoSyncHandledRef.current = orderIdParam;
      setHighlightedKode(orderIdParam);

      const matched = list.find(
        (o: any) => o.midtransOrderId === orderIdParam || o.kode === orderIdParam
      );
      if (matched) {
        const payKey = String(matched.paymentStatus || "").toUpperCase();
        if (payKey === "PAID" || payKey === "SETTLEMENT") {
          setNotice("Pembayaran Berhasil! Pesanan Anda sedang menunggu konfirmasi dapur SOJU.");
          setReceiptOrderId(matched.id);
        } else {
          await handleSyncPayment(matched.id, true);
        }
      }

      if (typeof window !== "undefined") {
        window.history.replaceState({}, "", "/dashboard-customer/pesanan");
      }
    });
  }, [searchParams, loadOrders, handleSyncPayment]);

  // Sinkronkan ulang ketika pengguna kembali dari tab pembayaran Midtrans
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      const pending = orders.find((o) => {
        const key = String(o.paymentStatus || "").toUpperCase();
        return key === "PENDING" || key === "UNPAID";
      });
      if (pending) {
        void handleSyncPayment(pending.id, true);
      } else {
        void loadOrders();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [orders, handleSyncPayment, loadOrders]);

  return (
    <div className="flex flex-col gap-5">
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
          const canPay =
            (payKey === "PENDING" || payKey === "UNPAID") &&
            typeof order.snapRedirectUrl === "string" &&
            /^https?:\/\//i.test(order.snapRedirectUrl);
          const isPaid = payKey === "PAID" || payKey === "SETTLEMENT";
          const methodLabel = order.paymentMethod || order.paymentType;
          const showReceipt = receiptOrderId === order.id;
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
                  <p className="text-[15px] font-bold" style={{ color: "#131B2E" }}>
                    {order.kode}
                  </p>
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
                      <a
                        href={order.snapRedirectUrl}
                        className="inline-flex min-h-[42px] items-center rounded-full bg-[#1E3A8A] px-5 py-2 text-[13.5px] font-bold text-white transition hover:opacity-90"
                      >
                        Bayar via Midtrans
                      </a>
                      <button
                        type="button"
                        disabled={syncingId === order.id}
                        onClick={() => void handleSyncPayment(order.id, true)}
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

                  <div className="my-3 border-y border-dashed border-[#A7F3D0] py-2.5 space-y-1">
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
