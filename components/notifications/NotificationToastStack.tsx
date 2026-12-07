"use client";

import { Bell, CheckCircle2, ShoppingBag, X } from "@/components/ui/Icons";
import type { NotificationItem } from "@/lib/api";

interface NotificationToastStackProps {
  toasts: NotificationItem[];
  onOpen: (item: NotificationItem) => void;
  onDismiss: (id: number) => void;
}

export function NotificationToastStack({
  toasts,
  onOpen,
  onDismiss,
}: NotificationToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed right-4 top-20 z-[90] flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2.5"
    >
      {toasts.map((item) => {
        const upper = String(item.tipe || "").toUpperCase();
        const isPaid = upper.includes("PEMBAYARAN") || upper.includes("LUNAS");
        const isOrder = upper.includes("PESANAN");
        return (
          <div
            key={item.id}
            className="flex items-start gap-3 rounded-2xl border border-[#DBEAFE] bg-white p-3.5 shadow-xl"
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                isPaid
                  ? "bg-emerald-50 text-emerald-600"
                  : isOrder
                    ? "bg-blue-50 text-[#1565F5]"
                    : "bg-amber-50 text-amber-600"
              }`}
            >
              {isPaid ? (
                <CheckCircle2 className="h-4.5 w-4.5" />
              ) : isOrder ? (
                <ShoppingBag className="h-4.5 w-4.5" />
              ) : (
                <Bell className="h-4.5 w-4.5" />
              )}
            </span>
            <button
              type="button"
              onClick={() => onOpen(item)}
              className="min-w-0 flex-1 text-left"
            >
              <p className="text-xs font-bold text-slate-900">{item.judul}</p>
              <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                {item.pesan}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              aria-label="Tutup notifikasi"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
