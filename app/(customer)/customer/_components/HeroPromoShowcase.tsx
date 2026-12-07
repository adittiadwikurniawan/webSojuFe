"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Clock, Flame, Sparkles, Tag } from "@/components/ui/Icons";
import { ProductVisual } from "./ProductVisual";
import type { PromoRuleItem } from "@/lib/api";

interface HeroPromoShowcaseProps {
  headline: any;
  products: any[];
  featuredProducts: any[];
  rules: PromoRuleItem[];
  onSelectProduct: (product: any) => void;
}

function formatCountdown(targetIso?: string | null): string | null {
  if (!targetIso) return null;
  const end = new Date(targetIso).getTime();
  if (!Number.isFinite(end)) return null;
  const diff = end - Date.now();
  if (diff <= 0) return null;
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return days > 0
    ? `${days}h ${pad(hours)}:${pad(mins)}:${pad(secs)}`
    : `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

export function HeroPromoShowcase({
  headline,
  products,
  featuredProducts,
  rules,
  onSelectProduct,
}: HeroPromoShowcaseProps) {
  const [, setTick] = useState(0);

  // Prioritas 1: Produk yang punya promo aktif (utamakan FLASH_SALE, lalu diskon terbesar)
  const promoProduct = useMemo(() => {
    const withPromo = products.filter(
      (p) => p?.promo && Number(p.promo.diskonNominal || 0) > 0
    );
    if (withPromo.length === 0) return null;
    return [...withPromo].sort((a, b) => {
      const aFlash = a.promo?.tipe === "FLASH_SALE" ? 1 : 0;
      const bFlash = b.promo?.tipe === "FLASH_SALE" ? 1 : 0;
      if (aFlash !== bFlash) return bFlash - aFlash;
      return Number(b.promo?.diskonNominal || 0) - Number(a.promo?.diskonNominal || 0);
    })[0];
  }, [products]);

  const promoEndIso = useMemo(() => {
    if (promoProduct?.promo?.berlakuSampai) return promoProduct.promo.berlakuSampai;
    const matchingRule = rules.find(
      (r) =>
        r.aktif &&
        (r.produkId === promoProduct?.id || r.produkId === null) &&
        r.berlakuSampai
    );
    return matchingRule?.berlakuSampai ?? null;
  }, [promoProduct, rules]);

  useEffect(() => {
    if (!promoEndIso) return;
    const timer = window.setInterval(() => setTick((t) => (t + 1) % 3600), 1000);
    return () => window.clearInterval(timer);
  }, [promoEndIso]);

  const countdown = formatCountdown(promoEndIso);

  // Prioritas 1 — Banner Promo Aktif (Hero Biru Royal SOJU + Countdown Live)
  if (promoProduct) {
    const promo = promoProduct.promo;
    const normalPrice = Number(promo.hargaNormal ?? promoProduct.hargaDefault ?? 0);
    const promoPrice = Number(promo.hargaPromo ?? normalPrice);
    const isFlash = promo.tipe === "FLASH_SALE";

    return (
      <section className="relative overflow-hidden bg-[#FAF8FF] pb-6 pt-6 sm:pt-8">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-6">
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#00236F] via-[#1346B8] to-[#1565F5] p-6 text-white shadow-[0_20px_50px_-16px_rgba(0,35,111,0.42)] sm:p-8 lg:p-10">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="flex flex-col gap-4 lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider ${
                      isFlash ? "bg-red-500 text-white" : "bg-[#82F5C1] text-[#00236F]"
                    }`}
                  >
                    {isFlash ? <Flame className="h-3.5 w-3.5" /> : <Tag className="h-3.5 w-3.5" />}
                    {promo.badgeLabel || (isFlash ? "Flash Sale" : "Promo Spesial")}
                  </span>
                  {countdown && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/20 tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-[#82F5C1]" />
                      Berakhir dalam {countdown}
                    </span>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-blue-200">
                    {promo.namaAturan || "Penawaran Terbaik Hari Ini"}
                  </p>
                  <h1 className="mt-1.5 text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] sm:text-[38px] lg:text-[42px]">
                    {promoProduct.namaBarang}
                  </h1>
                  {promoProduct.deskripsi && (
                    <p className="mt-2.5 max-w-[50ch] line-clamp-2 text-[14.5px] leading-relaxed text-blue-100">
                      {promoProduct.deskripsi}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-[28px] font-extrabold tabular-nums text-[#82F5C1] sm:text-[32px]">
                    Rp {promoPrice.toLocaleString("id-ID")}
                  </span>
                  <span className="text-[16px] font-medium line-through tabular-nums text-blue-200/80">
                    Rp {normalPrice.toLocaleString("id-ID")}
                  </span>
                  {promo.grosirHint && (
                    <span className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                      {promo.grosirHint}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(promoProduct)}
                    className="c-press inline-flex h-12 items-center justify-center rounded-full bg-white px-7 text-[15px] font-bold text-[#00236F] shadow-md transition hover:bg-blue-50"
                  >
                    Pesan Sekarang →
                  </button>
                  <Link
                    href="/customer/menu"
                    className="c-press inline-flex h-12 items-center justify-center rounded-full border border-white/30 bg-white/10 px-6 text-[14.5px] font-semibold text-white transition hover:bg-white/20"
                  >
                    Lihat Semua Menu
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <button
                  type="button"
                  onClick={() => onSelectProduct(promoProduct)}
                  aria-label={`Pesan ${promoProduct.namaBarang}`}
                  className="group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-white/10 ring-2 ring-white/25 transition hover:ring-white/60"
                >
                  <ProductVisual
                    src={promoProduct.gambar}
                    alt={promoProduct.namaBarang}
                    eager
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Prioritas 2 — Fallback CMS Headline + Menu Unggulan (foto penuh rapi, bukan lingkaran terpotong)
  const heroItem = featuredProducts[0] || products[0] || null;

  return (
    <section className="relative overflow-hidden bg-[#FAF8FF] pb-8 pt-6 sm:pt-10">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-6">
        <div className="grid grid-cols-1 items-center gap-8 rounded-[28px] border border-[#E2E7FF] bg-white p-6 shadow-[0_14px_38px_-18px_rgba(0,35,111,0.16)] sm:p-8 lg:grid-cols-12 lg:p-10">
          <div className="flex flex-col gap-5 lg:col-span-7">
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-[#EAEDFF] px-3.5 py-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#1565F5]" />
              <span className="text-[12.5px] font-semibold text-[#00236F]">
                Masakan Segar &amp; Frozen Food Pilihan SOJU
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="whitespace-pre-line text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#00236F] sm:text-[42px]">
                {headline?.judul || "Sajian Lezat & Frozen Food Higienis dari Dapur SOJU"}
              </h1>
              {headline?.subJudul && (
                <p className="whitespace-pre-line text-[17px] font-semibold text-[#006C4A]">
                  {headline.subJudul}
                </p>
              )}
            </div>

            <p className="max-w-[50ch] whitespace-pre-line text-[15px] leading-[25px] text-[#444651]">
              {headline?.konten ||
                "Dibuat dari bahan pilihan segar tanpa pengawet sintetik, praktis disiapkan kapan saja untuk keluarga di rumah."}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/customer/menu"
                className="c-press inline-flex h-12 items-center justify-center rounded-full bg-[#1565F5] px-7 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#0B57D0]"
              >
                Lihat Semua Menu
              </Link>
              {heroItem && (
                <button
                  type="button"
                  onClick={() => onSelectProduct(heroItem)}
                  className="c-press inline-flex h-12 items-center justify-center rounded-full border border-[#DAE2FD] bg-white px-6 text-[14.5px] font-semibold text-[#00236F] transition hover:bg-[#F5F8FF]"
                >
                  Pesan {heroItem.namaBarang}
                </button>
              )}
            </div>
          </div>

          {heroItem && (
            <div className="lg:col-span-5">
              <button
                type="button"
                onClick={() => onSelectProduct(heroItem)}
                aria-label={`Pesan ${heroItem.namaBarang}`}
                className="group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#F2F3FF]"
              >
                <ProductVisual
                  src={heroItem.gambar}
                  alt={heroItem.namaBarang}
                  eager
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#001B54]/85 via-[#001B54]/30 to-transparent p-4 text-left text-white">
                  <span className="inline-block rounded-full bg-[#82F5C1] px-2.5 py-0.5 text-[11px] font-bold text-[#00236F]">
                    Menu Unggulan
                  </span>
                  <p className="mt-1 text-base font-bold">{heroItem.namaBarang}</p>
                  <p className="text-sm font-semibold text-blue-100 tabular-nums">
                    Rp {Number(heroItem.hargaDefault || 0).toLocaleString("id-ID")}
                  </p>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
