"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { customerApi } from "@/lib/customerApi";
import { useCart } from "@/components/customer/CartContext";

const statusLabel: Record<string, string> = {
  MENUNGGU_KONFIRMASI: "Menunggu konfirmasi",
  DIPROSES: "Diproses",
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

export default function CustomerOrdersPage() {
  const cart = useCart();
  const [orders, setOrders] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [receiptOrderId, setReceiptOrderId] = useState<number | null>(null);

  const loadOrders = () => {
    setError("");
    return customerApi
      .getOrders()
      .then((result) => setOrders(result.data))
      .catch((cause) => setError(cause.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    void loadOrders();
  }, []);

  const handleSyncPayment = async (orderId: number) => {
    setSyncingId(orderId);
    setError("");
    setNotice("");
    try {
      const res = await customerApi.syncOrderPayment(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.data : o)));
      if (res.message) setNotice(res.message);
    } catch (cause: any) {
      setError(cause?.message || "Gagal mengecek status pembayaran Midtrans.");
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-3xl border bg-white p-5 sm:p-6" style={{ borderColor: "#E2E7FF" }}>
        <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-lg font-bold" style={{ color: "#131B2E" }}>Keranjang Saya ({cart.itemCount})</h2><p className="mt-1 text-sm" style={{ color: "#757682" }}>Keranjang tersimpan di akun dan dapat dilanjutkan kapan saja.</p></div><Link href="/customer/menu" className="rounded-full px-5 py-2.5 text-sm font-bold text-white" style={{ backgroundColor: "#1E3A8A" }}>Pilih Menu</Link></div>
        {!cart.items.length ? <p className="mt-5 rounded-xl bg-[#F2F3FF] p-4 text-sm text-slate-500">Keranjang masih kosong.</p> : <><div className="mt-4 divide-y">{cart.items.map((item) => <div key={item.key} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span className="font-semibold">{item.nama}{item.varian ? ` · ${item.varian}` : ""} × {item.jumlah}{item.catatan ? ` — ${item.catatan}` : ""}</span><span>{money(item.harga * item.jumlah)} <button type="button" onClick={() => cart.removeItem(item.key)} className="ml-3 text-xs font-semibold text-red-700">Hapus</button></span></div>)}</div><div className="mt-3 flex items-center justify-between border-t pt-4"><strong>Total sementara</strong><strong>{money(cart.total)}</strong></div><Link href="/customer/checkout" className="mt-4 inline-flex rounded-full px-5 py-3 text-sm font-bold text-white" style={{ backgroundColor: "#1E3A8A" }}>Lanjut Checkout</Link></>}
      </section>
      <div className="flex items-center justify-between"><h2 className="text-lg font-bold" style={{ color: "#131B2E" }}>Riwayat Pesanan</h2><button type="button" onClick={() => void loadOrders()} className="text-sm font-semibold" style={{ color: "#1E3A8A" }}>Muat ulang</button></div>
      {notice && <p className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-medium text-[#047857]">{notice}</p>}
      {loading ? <p className="text-sm text-slate-500">Memuat pesanan…</p> : error ? <p role="alert" className="text-sm text-red-700">{error}</p> : orders.length === 0 ? (
        <div className="rounded-3xl border bg-white p-10 text-center" style={{ borderColor: "#E2E7FF" }}><p className="font-semibold" style={{ color: "#131B2E" }}>Belum ada pesanan</p><p className="mt-1 text-sm" style={{ color: "#757682" }}>Pesanan yang dikirim saat checkout akan muncul di sini.</p></div>
      ) : orders.map((order) => {
        const payKey = String(order.paymentStatus || "UNPAID").toUpperCase();
        const payInfo = paymentBadge[payKey] || paymentBadge.UNPAID;
        const canPay = (payKey === "PENDING" || payKey === "UNPAID") && typeof order.snapRedirectUrl === "string" && /^https?:\/\//i.test(order.snapRedirectUrl);
        const isPaid = payKey === "PAID" || payKey === "SETTLEMENT";
        const methodLabel = order.paymentMethod || order.paymentType;
        const showReceipt = receiptOrderId === order.id;

        return (
          <article key={order.id} className="rounded-3xl border bg-white p-5 sm:p-6" style={{ borderColor: "#E2E7FF" }}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: "#EEF0F5" }}>
              <div><p className="font-bold" style={{ color: "#131B2E" }}>{order.kode}</p><p className="mt-1 text-xs" style={{ color: "#757682" }}>{new Date(order.dibuatPada).toLocaleString("id-ID")}</p></div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full px-3 py-1.5 text-xs font-bold" style={{ backgroundColor: payInfo.bg, color: payInfo.color }}>{payInfo.label}</span>
                <span className="rounded-full bg-[#F2F3FF] px-3 py-1.5 text-xs font-bold" style={{ color: "#1E3A8A" }}>{statusLabel[order.status] || order.status}</span>
              </div>
            </div>
            <div className="divide-y" style={{ borderColor: "#EEF0F5" }}>
              {(order.item || []).map((item: any) => <div key={item.id} className="flex justify-between gap-3 py-3 text-sm"><span style={{ color: "#444651" }}>{item.namaProduk}{item.varian ? ` · ${item.varian}` : ""} × {item.jumlah}</span><span className="font-semibold" style={{ color: "#131B2E" }}>{money(item.subtotal)}</span></div>)}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-sm" style={{ borderColor: "#EEF0F5" }}>
              <span style={{ color: "#757682" }}>Total</span>
              <strong style={{ color: "#00236F" }}>{money(order.total)}</strong>
            </div>
            {(canPay || isPaid) && (
              <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t pt-4" style={{ borderColor: "#EEF0F5" }}>
                {canPay && (
                  <>
                    <a
                      href={order.snapRedirectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center rounded-full bg-[#1E3A8A] px-4 py-2 text-xs font-bold text-white transition hover:opacity-90"
                    >
                      Bayar via Midtrans
                    </a>
                    <button
                      type="button"
                      disabled={syncingId === order.id}
                      onClick={() => void handleSyncPayment(order.id)}
                      className="inline-flex items-center rounded-full border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#1E3A8A] transition hover:bg-[#F8FAFC] disabled:opacity-50"
                    >
                      {syncingId === order.id ? "Mengecek..." : "Cek Status Pembayaran"}
                    </button>
                  </>
                )}
                {isPaid && (
                  <button
                    type="button"
                    onClick={() => setReceiptOrderId(showReceipt ? null : order.id)}
                    className="inline-flex items-center rounded-full border border-[#059669] px-4 py-2 text-xs font-bold text-[#047857] transition hover:bg-[#ECFDF5]"
                  >
                    {showReceipt ? "Tutup Struk Digital" : "Lihat Struk Digital"}
                  </button>
                )}
              </div>
            )}
            {showReceipt && (
              <div className="mt-4 rounded-2xl border border-[#D1FAE5] bg-[#F0FDF4] p-4 text-xs text-[#065F46]">
                <p className="font-bold">Struk Digital SOJU · {order.kode}</p>
                <p className="mt-1">Status Pembayaran: <strong>LUNAS</strong>{methodLabel ? ` (${String(methodLabel).toUpperCase()})` : ""}</p>
                {order.paidAt && <p className="mt-0.5">Waktu Bayar: {new Date(order.paidAt).toLocaleString("id-ID")}</p>}
                <p className="mt-0.5">Total Dibayar: <strong>{money(order.total)}</strong></p>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
