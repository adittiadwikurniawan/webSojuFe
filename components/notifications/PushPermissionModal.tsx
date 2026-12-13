"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BellRing, X } from "@/components/ui/Icons";

interface PushPermissionModalProps {
  open: boolean;
  mode: "admin" | "customer";
  busy: boolean;
  onEnable: () => void;
  onDismiss: () => void;
}

export function PushPermissionModal({
  open,
  mode,
  busy,
  onEnable,
  onDismiss,
}: PushPermissionModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!open || !mounted || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed bottom-4 right-4 z-[95] w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#BFDBFE] bg-white p-4 shadow-2xl">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#1565F5]">
          <BellRing className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              Aktifkan Notifikasi Langsung?
            </h3>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Tutup"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {mode === "admin"
              ? "Dapatkan pemberitahuan seketika saat ada pesanan masuk atau pembayaran lunas dari pelanggan."
              : "Dapatkan pemberitahuan langsung saat pembayaran terverifikasi, pesanan sedang disiapkan, atau ada promo terbaru."}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onEnable}
              className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-xl bg-[#1565F5] px-3.5 text-xs font-bold text-white transition hover:bg-[#0B57D0] disabled:opacity-60"
            >
              {busy ? "Mengaktifkan…" : "Aktifkan Sekarang"}
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Nanti Saja
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
