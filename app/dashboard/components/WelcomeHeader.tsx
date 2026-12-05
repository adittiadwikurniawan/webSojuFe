"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Icon } from "./Icon";
import { greeting } from "./format";

type WelcomeHeaderProps = { period: string | null };

export function WelcomeHeader({ period }: WelcomeHeaderProps) {
  const [selectedDate, setSelectedDate] = useState("");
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

  const displayedDate = selectedDate
    ? new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(`${selectedDate}T00:00:00`))
    : period || "Hari ini";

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
            Pantau pesanan masuk, catat transaksi kasir, dan kelola katalog frozen food dari satu tempat.
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-1.5 self-start lg:items-end">
          <span className="text-[12px] font-semibold text-slate-500">Periode acuan</span>
          <label className="relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-[14px] font-semibold text-[#1E3A8A] transition hover:bg-slate-50">
            <Icon name="calendar" size={17} stroke={1.65} className="text-[#1565F5]" />
            <span>{displayedDate}</span>
            <Icon name="down" size={14} stroke={1.8} className="ml-1 text-slate-500" />
            <input
              aria-label="Pilih tanggal"
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
              className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        </div>
      </div>

      {/* Jalan pintas ramah usia 20–50+ (target klik >= 44px, selalu berlabel jelas) */}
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
          <span>Atur Menu &amp; Stok</span>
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
