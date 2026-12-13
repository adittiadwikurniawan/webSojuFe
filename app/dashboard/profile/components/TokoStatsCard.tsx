"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Icon } from "./Icon";
import { Panel } from "./Panel";
import { SectionTitle } from "./SectionTitle";

interface StoreSnapshot {
  totalProduk: number;
  totalVarian: number;
  stokMenipis: number;
  totalPelanggan: number;
  pesananMenunggu: number;
  pesananSelesai: number;
}

export function TokoStatsCard() {
  const [stats, setStats] = useState<StoreSnapshot | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.products.getAll(undefined, true).catch(() => ({ success: false, data: [] })),
      api.customerOrders.getAll().catch(() => ({ success: false, data: [] })),
      api.customersAdmin.getSummary().catch(() => ({
        success: false,
        data: { total: 0, aktif: 0, nonaktif: 0, promosiDiizinkan: 0 },
      })),
    ]).then(([prodRes, orderRes, custRes]) => {
      if (!active) return;
      const products = Array.isArray(prodRes.data) ? prodRes.data : [];
      const orders = Array.isArray(orderRes.data) ? orderRes.data : [];
      const allVariants = products.flatMap((p: any) => (Array.isArray(p.varianList) ? p.varianList : []));
      const stokMenipis = allVariants.filter((v: any) => Number(v.stok) <= Number(v.stokMinimum ?? 5)).length;
      const pesananMenunggu = orders.filter((o: any) => o.status === "MENUNGGU_KONFIRMASI").length;
      const pesananSelesai = orders.filter((o: any) => o.status === "SELESAI").length;

      setStats({
        totalProduk: products.filter((p: any) => p.aktif !== false).length,
        totalVarian: allVariants.length,
        stokMenipis,
        totalPelanggan: Number((custRes.data as any)?.total ?? 0),
        pesananMenunggu,
        pesananSelesai,
      });
    });

    return () => {
      active = false;
    };
  }, []);

  const cards = [
    { label: "Menu Aktif", value: stats ? `${stats.totalProduk} menu` : "Memuat…", tone: "text-[#1E3A8A]" },
    { label: "Total Varian", value: stats ? `${stats.totalVarian} varian` : "Memuat…", tone: "text-[#1565F5]" },
    {
      label: "Stok Menipis",
      value: stats ? `${stats.stokMenipis} varian` : "Memuat…",
      tone: stats && stats.stokMenipis > 0 ? "text-amber-700" : "text-emerald-700",
    },
    { label: "Total Pelanggan", value: stats ? `${stats.totalPelanggan} akun` : "Memuat…", tone: "text-[#1E3A8A]" },
    { label: "Menunggu Konfirmasi", value: stats ? `${stats.pesananMenunggu} order` : "Memuat…", tone: "text-amber-700" },
    { label: "Pesanan Selesai", value: stats ? `${stats.pesananSelesai} order` : "Memuat…", tone: "text-emerald-700" },
  ];

  return (
    <Panel padding="md" className="flex flex-col gap-5 lg:col-span-2">
      <SectionTitle icon="table" tone="bg-[#EEF4FF] text-[#1E3A8A]">
        Ringkasan Data Toko (Live)
      </SectionTitle>

      <div className="grid grid-cols-2 gap-3">
        {cards.map((s) => (
          <div
            key={s.label}
            className="flex flex-col gap-1 rounded-2xl border border-slate-100 bg-[#F8FAFC] px-4 py-3.5"
          >
            <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-slate-500">
              {s.label}
            </span>
            <span className={`text-[18px] font-extrabold tabular-nums tracking-[-0.01em] ${s.tone}`}>
              {s.value}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2.5 rounded-2xl border border-[#BFDBFE] bg-[#EEF4FF] p-4">
        <div className="flex items-center gap-2 text-[#1E3A8A]">
          <Icon name="shield" size={18} />
          <span className="text-[14px] font-bold">Operasional SOJU FnB Frozen Food</span>
        </div>
        <p className="text-[13.5px] leading-relaxed text-slate-700">
          Seluruh statistik di atas dihitung langsung dari database aktif (katalog produk, varian stok freezer, pelanggan, dan pesanan masuk).
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href="/dashboard/cms"
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-white px-3.5 text-[13px] font-semibold text-[#1E3A8A] shadow-xs transition hover:bg-slate-50"
          >
            Kelola Menu &amp; Stok
          </Link>
          <Link
            href="/dashboard/orders"
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#1E3A8A] px-3.5 text-[13px] font-semibold text-white transition hover:bg-[#1565F5]"
          >
            Buka Pesanan Masuk
          </Link>
        </div>
      </div>
    </Panel>
  );
}
