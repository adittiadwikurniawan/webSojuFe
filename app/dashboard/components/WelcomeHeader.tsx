"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { greeting } from "./format";

export type SummaryRangeKey = "7d" | "30d" | "month";

type WelcomeHeaderProps = {
  period: string | null;
  summaryRange: SummaryRangeKey;
  onSummaryRangeChange: (next: SummaryRangeKey) => void;
};

const RANGE_OPTIONS: Array<{ id: SummaryRangeKey; label: string }> = [
  { id: "7d", label: "7 Hari" },
  { id: "30d", label: "30 Hari" },
  { id: "month", label: "Bulan Ini" },
];

export function WelcomeHeader({
  period,
  summaryRange,
  onSummaryRangeChange,
}: WelcomeHeaderProps) {
  const [ownerName, setOwnerName] = useState("Pengelola");
  const [role, setRole] = useState<string>("ADMIN");

  useEffect(() => {
    let active = true;
    api.auth
      .getMe()
      .then((res) => {
        if (active && res.success && res.data) {
          if (res.data.nama) setOwnerName(String(res.data.nama));
          if (res.data.peran) setRole(String(res.data.peran));
        }
      })
      .catch(() => {});

    const handleProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ nama?: string }>).detail;
      if (active && detail?.nama) {
        setOwnerName(String(detail.nama));
      }
    };

    window.addEventListener("soju-profile-updated", handleProfileUpdated);
    return () => {
      active = false;
      window.removeEventListener("soju-profile-updated", handleProfileUpdated);
    };
  }, []);

  return (
    <section className="rounded-3xl border border-slate-200 bg-white px-5 py-6 shadow-[0_4px_16px_rgba(15,23,42,0.04)] sm:px-7">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#1565F5]">
            SOJU FnB · Ringkasan Operasional
          </p>
          <h1 className="text-[26px] font-bold leading-tight tracking-[-0.025em] text-[#111827] sm:text-[30px]">
            {greeting()}, {ownerName}
          </h1>
          <p className="max-w-2xl text-[14.5px] leading-relaxed text-slate-600">
            Pantau pesanan masuk, catat transaksi kasir, dan kelola katalog kuliner serta frozen food dari satu tempat.
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-1.5 self-start lg:items-end">
          <span className="text-[12px] font-semibold text-slate-500">
            Periode Ringkasan{period ? ` · ${period}` : ""}
          </span>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {RANGE_OPTIONS.map((opt) => {
              const active = summaryRange === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSummaryRangeChange(opt.id)}
                  className={`min-h-9 rounded-lg px-3.5 text-[13px] font-semibold transition ${
                    active
                      ? "bg-[#1565F5] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Jalan pintas ramah semua usia */}
      <div className="mt-5 flex flex-wrap gap-2.5 border-t border-slate-100 pt-5">
        <Link
          href="/dashboard/pos"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#1565F5]"
        >
          <span>+ Kasir &amp; Tahan Pesanan</span>
        </Link>
        <Link
          href="/dashboard/orders"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[14px] font-semibold text-slate-800 transition hover:bg-slate-50"
        >
          <span>Pesanan Masuk</span>
        </Link>
        <Link
          href="/dashboard/cms"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[14px] font-semibold text-slate-800 transition hover:bg-slate-50"
        >
          <span>Kelola Menu</span>
        </Link>
        {role === "SUPER_ADMIN" && (
          <Link
            href="/dashboard/promo"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#BFDBFE] bg-[#EEF4FF] px-4 py-2.5 text-[14px] font-semibold text-[#1E3A8A] transition hover:bg-[#DBEAFE]"
          >
            <span>Pusat Promo &amp; Voucher</span>
          </Link>
        )}
      </div>
    </section>
  );
}
