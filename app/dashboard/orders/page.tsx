"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageCircle, RefreshCw, Store, Truck } from "@/components/ui/Icons";
import { api } from "@/lib/api";
import { isDemoPreviewSession } from "@/lib/demo-preview";
import { humanizeApiError } from "@/lib/errorHumanizer";
import { normalizeWaNumber, openWhatsApp } from "@/lib/whatsapp";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { PageErrorCard } from "@/components/ui/PageErrorCard";

const labels: Record<string, string> = {
  MENUNGGU_KONFIRMASI: "Menunggu konfirmasi",
  DIPROSES: "Diproses",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

const paymentBadges: Record<string, { label: string; className: string }> = {
  PAID: { label: "Lunas", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  SETTLEMENT: { label: "Lunas", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  PENDING: { label: "Menunggu Bayar", className: "bg-amber-50 text-amber-700 border-amber-200" },
  UNPAID: { label: "Belum Dibayar", className: "bg-amber-50 text-amber-700 border-amber-200" },
  EXPIRED: { label: "Kedaluwarsa", className: "bg-red-50 text-red-700 border-red-200" },
  EXPIRE: { label: "Kedaluwarsa", className: "bg-red-50 text-red-700 border-red-200" },
  CANCEL: { label: "Batal Bayar", className: "bg-red-50 text-red-700 border-red-200" },
  FAILED: { label: "Gagal Bayar", className: "bg-red-50 text-red-700 border-red-200" },
  FAILURE: { label: "Gagal Bayar", className: "bg-red-50 text-red-700 border-red-200" },
};

const money = (value: unknown) => `Rp ${Number(value || 0).toLocaleString("id-ID")}`;
const statuses = Object.keys(labels);

type OrderFilter = "SEMUA" | "MENUNGGU_KONFIRMASI" | "DIPROSES" | "SELESAI" | "DIBATALKAN";

type OrderItem = {
  id: number;
  namaProduk: string;
  varian?: string | null;
  jumlah: number;
  catatan?: string | null;
  subtotal: number | string;
};

type CustomerOrder = {
  id: number;
  kode: string;
  namaPenerima: string;
  emailPenerima: string;
  noTelepon: string;
  alamat: string;
  dibuatPada: string;
  status: string;
  paymentStatus?: string | null;
  paymentMethod?: string | null;
  paymentType?: string | null;
  paidAt?: string | null;
  total: number | string;
  item: OrderItem[];
};

export default function CustomerOrdersAdminPage() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [filterStatus, setFilterStatus] = useState<OrderFilter>("SEMUA");
  const [highlightedKode, setHighlightedKode] = useState<string | null>(null);

  const load = useCallback(async (opts?: { sync?: boolean; silent?: boolean }) => {
    if (opts?.sync && !opts?.silent) setSyncing(true);
    if (!opts?.silent) setLoadError("");
    try {
      const result = await api.customerOrders.getAll({ sync: opts?.sync });
      setOrders(Array.isArray(result.data) ? result.data : []);
    } catch (cause) {
      if (!opts?.silent) {
        setLoadError(humanizeApiError(cause, "Gagal memuat daftar pesanan masuk."));
      }
    } finally {
      setLoading(false);
      if (opts?.sync && !opts?.silent) setSyncing(false);
    }
  }, []);

  useEffect(() => {
    // Tampilkan daftar pesanan seketika (<200ms), lalu sinkronisasi Midtrans diam-diam di latar belakang
    void load({ sync: false }).then(() => load({ sync: true, silent: true }));
    if (typeof window !== "undefined") {
      const kode = new URLSearchParams(window.location.search).get("kode")?.trim();
      if (kode) setHighlightedKode(kode);
    }
  }, [load]);

  // Fallback polling ringan 6 detik saat tab aktif agar pesanan/pembayaran baru tetap cepat masuk
  // meskipun proxy cloud menahan koneksi SSE
  useEffect(() => {
    if (isDemoPreviewSession()) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void load({ sync: false, silent: true });
      }
    }, 6000);
    const onFocus = () => void load({ sync: true, silent: true });
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  // SSE auto-refresh saat pesanan baru masuk atau pembayaran lunas (dengan auto-reconnect)
  useEffect(() => {
    if (isDemoPreviewSession()) return;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let attempts = 0;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      try {
        source = new EventSource(api.notifications.streamUrl, { withCredentials: true });
        source.onopen = () => {
          attempts = 0;
        };
        source.addEventListener("notification", (evt) => {
          try {
            const payload = JSON.parse((evt as MessageEvent).data || "{}");
            if (
              payload?.tipe === "PEMBAYARAN_LUNAS" ||
              payload?.tipe === "PESANAN_BARU"
            ) {
              void load();
            }
          } catch {
            void load();
          }
        });
        source.onerror = () => {
          source?.close();
          source = null;
          if (disposed || attempts >= 5) return;
          const delay = Math.min(12000, 3000 * Math.pow(2, attempts));
          attempts += 1;
          reconnectTimer = window.setTimeout(connect, delay);
        };
      } catch {
        // ignore SSE fallback
      }
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      source?.close();
    };
  }, [load]);

  async function changeStatus(order: CustomerOrder, status: string) {
    const payKey = String(order.paymentStatus || "UNPAID").toUpperCase();
    const isPaid = payKey === "PAID" || payKey === "SETTLEMENT";
    if (status === "SELESAI" && !isPaid) {
      setActionError(
        `Pesanan ${order.kode} belum terkonfirmasi lunas. Klik "Muat Ulang & Cek Pembayaran" atau tunggu pembayaran lunas sebelum menandai Selesai.`
      );
      return;
    }

    setBusyId(order.id);
    setActionError("");
    try {
      const res = await api.customerOrders.updateStatus(order.id, status);
      if (res?.data && typeof res.data === "object") {
        setOrders((prev) =>
          prev.map((item) => (item.id === order.id ? { ...item, ...res.data } : item))
        );
      } else {
        setOrders((prev) =>
          prev.map((item) => (item.id === order.id ? { ...item, status } : item))
        );
      }
      // Sinkronisasi ringan di latar belakang tanpa memblokir tombol Admin
      void load({ sync: false, silent: true });
    } catch (cause) {
      setActionError(humanizeApiError(cause, "Status pesanan belum dapat diperbarui."));
    } finally {
      setBusyId(null);
    }
  }

  const counts = useMemo(() => {
    const map: Record<string, number> = { SEMUA: orders.length };
    for (const s of statuses) {
      map[s] = orders.filter((o) => o.status === s).length;
    }
    return map;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (filterStatus === "SEMUA") return orders;
    return orders.filter((o) => o.status === filterStatus);
  }, [orders, filterStatus]);

  return (
    <div className="mx-auto max-w-6xl py-1 sm:p-2">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-ink">Pesanan Masuk</h1>
          <p className="mt-1 text-sm text-slate-500">
            Pantau pembayaran lunas secara otomatis, siapkan pesanan dapur, dan hubungi pembeli jika diperlukan.
          </p>
        </div>
        <button
          type="button"
          disabled={syncing}
          onClick={() => void load({ sync: true })}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:bg-app disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Menyinkronkan…" : "Muat Ulang & Cek Pembayaran"}
        </button>
      </div>

      {/* Filter Status Pills */}
      <div className="mb-5 flex flex-wrap gap-2">
        {(["SEMUA", "MENUNGGU_KONFIRMASI", "DIPROSES", "SELESAI", "DIBATALKAN"] as OrderFilter[]).map(
          (key) => {
            const active = filterStatus === key;
            const title = key === "SEMUA" ? "Semua" : labels[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilterStatus(key)}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-bold transition ${
                  active
                    ? "bg-[#1565F5] text-white shadow-xs"
                    : "border border-line bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span>{title}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {counts[key] ?? 0}
                </span>
              </button>
            );
          }
        )}
      </div>

      <FormErrorCard
        title="Perubahan status diblokir"
        message={actionError}
        onDismiss={() => setActionError("")}
        className="mb-4"
      />

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton-shimmer h-40 rounded-2xl bg-white" />
          ))}
        </div>
      ) : loadError ? (
        <PageErrorCard
          title="Pesanan belum berhasil dimuat"
          message={loadError}
          onRetry={() => void load({ sync: true })}
        />
      ) : !filteredOrders.length ? (
        <div className="rounded-2xl border border-line-soft bg-white p-10 text-center text-sm text-slate-500">
          {filterStatus === "SEMUA"
            ? "Belum ada pesanan pelanggan masuk."
            : `Tidak ada pesanan dengan status "${labels[filterStatus]}".`}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredOrders.map((order) => {
            const payKey = String(order.paymentStatus || "UNPAID").toUpperCase();
            const isPaid = payKey === "PAID" || payKey === "SETTLEMENT";
            const badge = paymentBadges[payKey] || paymentBadges.UNPAID;
            const method = order.paymentMethod || order.paymentType;
            const isPickup = /ambil di toko/i.test(order.alamat || "");

            return (
              <article
                key={order.id}
                className={`rounded-2xl border bg-white p-4 shadow-card transition sm:p-5 ${
                  highlightedKode && order.kode === highlightedKode
                    ? "border-brand ring-2 ring-brand/30"
                    : "border-line-soft"
                }`}
              >
                <div className="flex flex-col justify-between gap-3 border-b border-line-soft pb-4 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-mono font-bold text-ink">{order.kode}</h2>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                      >
                        {badge.label}
                        {method ? ` · ${method.toUpperCase()}` : ""}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isPickup
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {isPickup ? <Store className="h-3 w-3" /> : <Truck className="h-3 w-3" />}
                        {isPickup ? "Ambil di Toko" : "Antar ke Alamat"}
                      </span>
                    </div>
                    <p className="mt-1.5 break-words text-sm font-medium text-slate-700">
                      {order.namaPenerima} · {order.noTelepon}
                    </p>
                    {!isPickup && (
                      <p className="mt-0.5 break-words text-xs text-slate-500">{order.alamat}</p>
                    )}
                    <p className="mt-1 text-xs text-slate-400">
                      {new Date(order.dibuatPada).toLocaleString("id-ID")}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.status === "MENUNGGU_KONFIRMASI" && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void changeStatus(order, "DIPROSES")}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#1565F5] px-3.5 text-xs font-bold text-white transition hover:bg-[#0B57D0] disabled:opacity-60"
                      >
                        {busyId === order.id ? "Memproses…" : "Proses Pesanan"}
                      </button>
                    )}
                    {order.status === "DIPROSES" && isPaid && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void changeStatus(order, "SELESAI")}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {busyId === order.id ? "Menyimpan…" : "Tandai Selesai"}
                      </button>
                    )}
                    {order.noTelepon && (
                      <button
                        type="button"
                        onClick={() =>
                          openWhatsApp(
                            normalizeWaNumber(order.noTelepon),
                            `Halo Kak ${order.namaPenerima}, kami dari SOJU FnB ingin mengonfirmasi pesanan ${order.kode}.`
                          )
                        }
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Chat WA
                      </button>
                    )}
                    <select
                      aria-label={`Status ${order.kode}`}
                      disabled={busyId === order.id}
                      value={order.status}
                      onChange={(event) => void changeStatus(order, event.target.value)}
                      className="h-10 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-ink"
                    >
                      {statuses.map((status) => (
                        <option
                          key={status}
                          value={status}
                          disabled={status === "SELESAI" && !isPaid}
                        >
                          {labels[status]}
                          {status === "SELESAI" && !isPaid ? " (Tunggu Lunas)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="divide-y divide-line-soft">
                  {order.item.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-ink">
                          {item.namaProduk}
                          {item.varian ? ` · ${item.varian}` : ""} × {item.jumlah}
                        </span>
                        {item.catatan && (
                          <p className="mt-0.5 text-xs italic text-amber-700">
                            Catatan: {item.catatan}
                          </p>
                        )}
                      </div>
                      <span className="tabular shrink-0 whitespace-nowrap font-semibold">
                        {money(item.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-line-soft pt-3 font-bold text-ink">
                  <span>Total Pesanan</span>
                  <span className="tabular text-base text-[#1565F5]">{money(order.total)}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
