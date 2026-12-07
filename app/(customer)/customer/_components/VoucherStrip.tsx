"use client";

import { useState } from "react";
import { Check, Copy, Ticket } from "@/components/ui/Icons";
import type { VoucherItem } from "@/lib/api";

interface VoucherStripProps {
  vouchers: VoucherItem[];
  className?: string;
}

export function VoucherStrip({ vouchers, className = "" }: VoucherStripProps) {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  if (!vouchers || vouchers.length === 0) return null;

  const copyCode = async (kode: string) => {
    try {
      await navigator.clipboard.writeText(kode);
    } catch {
      // Fallback silent
    }
    setCopiedCode(kode);
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === kode ? null : prev));
    }, 2200);
  };

  return (
    <div
      className={`rounded-2xl border border-[#D8E2FF] bg-white p-4 shadow-xs ${className}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#1565F5]">
            <Ticket className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#1565F5]">
              Voucher Belanja Aktif
            </p>
            <p className="text-xs text-slate-600">
              Salin atau pilih langsung saat Checkout untuk potongan tambahan.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        {vouchers.map((v) => {
          const benefit =
            v.tipePotongan === "PERSEN"
              ? `Diskon ${v.nilai}%`
              : `Hemat Rp ${Math.round(Number(v.nilai) || 0).toLocaleString("id-ID")}`;
          const minText =
            Number(v.minBelanja) > 0
              ? `Min. Rp ${Math.round(Number(v.minBelanja)).toLocaleString("id-ID")}`
              : "Tanpa min. belanja";
          const copied = copiedCode === v.kode;

          return (
            <div
              key={v.id}
              className="flex min-w-[240px] flex-1 items-center justify-between gap-3 rounded-xl border border-dashed border-[#1565F5]/60 bg-[#F5F8FF] px-3.5 py-2.5 sm:flex-initial"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[13px] font-extrabold text-[#1E3A8A]">
                    {v.kode}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    {benefit}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[12px] text-slate-600">
                  {v.nama} · {minText}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyCode(v.kode)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                  copied
                    ? "bg-emerald-600 text-white"
                    : "bg-[#1E3A8A] text-white hover:bg-[#1565F5]"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Salin
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
