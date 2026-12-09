import { MessageCircle, Store, Truck } from "@/components/ui/Icons";
import { normalizeWaNumber, openWhatsApp } from "@/lib/whatsapp";
import {
  ORDER_STATUS_KEYS,
  ORDER_STATUS_LABELS,
  PAYMENT_BADGES,
  formatOrderMoney,
  type AdminCustomerOrder,
} from "./types";

interface AdminOrderCardProps {
  order: AdminCustomerOrder;
  isHighlighted: boolean;
  isBusy: boolean;
  onChangeStatus: (order: AdminCustomerOrder, status: string) => void;
}

export function AdminOrderCard({
  order,
  isHighlighted,
  isBusy,
  onChangeStatus,
}: AdminOrderCardProps) {
  const payKey = String(order.paymentStatus || "UNPAID").toUpperCase();
  const isPaid = payKey === "PAID" || payKey === "SETTLEMENT";
  const badge = PAYMENT_BADGES[payKey] || PAYMENT_BADGES.UNPAID;
  const method = order.paymentMethod || order.paymentType;
  const isPickup = /ambil di toko/i.test(order.alamat || "");

  return (
    <article
      className={`rounded-2xl border bg-white p-4 shadow-card transition sm:p-5 ${
        isHighlighted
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
              disabled={isBusy}
              onClick={() => onChangeStatus(order, "DIPROSES")}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#1565F5] px-3.5 text-xs font-bold text-white transition hover:bg-[#0B57D0] disabled:opacity-60"
            >
              {isBusy ? "Memproses…" : "Proses Pesanan"}
            </button>
          )}
          {order.status === "DIPROSES" && isPaid && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onChangeStatus(order, "SELESAI")}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {isBusy ? "Menyimpan…" : "Tandai Selesai"}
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
            disabled={isBusy}
            value={order.status}
            onChange={(event) => onChangeStatus(order, event.target.value)}
            className="h-10 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-ink"
          >
            {ORDER_STATUS_KEYS.map((status) => (
              <option
                key={status}
                value={status}
                disabled={status === "SELESAI" && !isPaid}
              >
                {ORDER_STATUS_LABELS[status]}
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
              {formatOrderMoney(item.subtotal)}
            </span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-line-soft pt-3 font-bold text-ink">
        <span>Total Pesanan</span>
        <span className="tabular text-base text-[#1565F5]">
          {formatOrderMoney(order.total)}
        </span>
      </div>
    </article>
  );
}
