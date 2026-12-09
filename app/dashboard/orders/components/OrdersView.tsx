"use client";

import { RefreshCw } from "@/components/ui/Icons";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { PageErrorCard } from "@/components/ui/PageErrorCard";
import { AdminOrderCard } from "./AdminOrderCard";
import { ORDER_STATUS_LABELS, type OrderFilter } from "./types";
import { useAdminOrders } from "./useAdminOrders";

const FILTER_KEYS: OrderFilter[] = [
  "SEMUA",
  "MENUNGGU_KONFIRMASI",
  "DIPROSES",
  "SELESAI",
  "DIBATALKAN",
];

export function OrdersView() {
  const {
    filteredOrders,
    counts,
    loading,
    syncing,
    loadError,
    actionError,
    setActionError,
    busyId,
    filterStatus,
    setFilterStatus,
    highlightedKode,
    load,
    changeStatus,
  } = useAdminOrders();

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

      <div className="mb-5 flex flex-wrap gap-2">
        {FILTER_KEYS.map((key) => {
          const active = filterStatus === key;
          const title = key === "SEMUA" ? "Semua" : ORDER_STATUS_LABELS[key];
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
        })}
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
            : `Tidak ada pesanan dengan status "${ORDER_STATUS_LABELS[filterStatus]}".`}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredOrders.map((order) => (
            <AdminOrderCard
              key={order.id}
              order={order}
              isHighlighted={Boolean(highlightedKode && order.kode === highlightedKode)}
              isBusy={busyId === order.id}
              onChangeStatus={(target, nextStatus) =>
                void changeStatus(target, nextStatus)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
