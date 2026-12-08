"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Sparkles,
} from "@/components/ui/Icons";
import { ProductVisual } from "./ProductVisual";
import type { PromoRuleItem } from "@/lib/api";

export interface HeroHeadlineContent {
  judul?: string | null;
  subJudul?: string | null;
  konten?: string | null;
}

export interface HeroProductPromo {
  tipe?: string | null;
  badgeLabel?: string | null;
  namaAturan?: string | null;
  hargaNormal?: number | string | null;
  hargaPromo?: number | string | null;
  diskonNominal?: number | string | null;
  berlakuSampai?: string | null;
  grosirHint?: string | null;
}

export interface HeroProductItem {
  id: number;
  namaBarang: string;
  deskripsi?: string | null;
  hargaDefault?: number | string | null;
  gambar?: string | null;
  promo?: HeroProductPromo | null;
}

interface HeroPromoShowcaseProps {
  headline: HeroHeadlineContent | null;
  products: HeroProductItem[];
  featuredProducts: HeroProductItem[];
  rules: PromoRuleItem[];
  onSelectProduct: (product: HeroProductItem) => void;
}

type HeroSlide =
  | { id: string; kind: "cms" }
  | {
      id: string;
      kind: "flash_sale";
      product: HeroProductItem;
      endIso: string | null;
    };

const AUTO_SLIDE_INTERVAL_MS = 5000;
const MAX_FLASH_SALE_SLIDES = 5;

function resolveProductEndIso(
  product: HeroProductItem,
  rules: PromoRuleItem[]
): string | null {
  if (product?.promo?.berlakuSampai) return product.promo.berlakuSampai;
  const matchingRule = rules.find(
    (r) =>
      r.aktif &&
      String(r.tipe || "").toUpperCase() === "FLASH_SALE" &&
      (r.produkId === product?.id || r.produkId === null) &&
      r.berlakuSampai
  );
  return matchingRule?.berlakuSampai ?? null;
}

function formatCountdown(targetIso?: string | null, nowMs?: number): string | null {
  if (!targetIso) return null;
  const end = new Date(targetIso).getTime();
  if (!Number.isFinite(end)) return null;
  const diff = end - (nowMs ?? Date.now());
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
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const heroItem = featuredProducts[0] || products[0] || null;

  // Kumpulkan semua produk dengan promo FLASH_SALE yang masih aktif (belum kadaluwarsa)
  const activeFlashSales = useMemo(() => {
    const items = products
      .filter((p) => {
        if (!p?.promo) return false;
        if (String(p.promo.tipe || "").toUpperCase() !== "FLASH_SALE") return false;
        if (Number(p.promo.diskonNominal || 0) <= 0) return false;
        const endIso = resolveProductEndIso(p, rules);
        if (endIso) {
          const endMs = new Date(endIso).getTime();
          if (Number.isFinite(endMs) && endMs <= nowMs) return false;
        }
        return true;
      })
      .map((product) => ({
        product,
        endIso: resolveProductEndIso(product, rules),
      }))
      .sort((a, b) => {
        const diffNominal =
          Number(b.product.promo?.diskonNominal || 0) -
          Number(a.product.promo?.diskonNominal || 0);
        if (diffNominal !== 0) return diffNominal;
        const aEnd = a.endIso ? new Date(a.endIso).getTime() : Number.MAX_SAFE_INTEGER;
        const bEnd = b.endIso ? new Date(b.endIso).getTime() : Number.MAX_SAFE_INTEGER;
        return aEnd - bEnd;
      });

    return items.slice(0, MAX_FLASH_SALE_SLIDES);
  }, [products, rules, nowMs]);

  // Gabungkan Slide CMS (selalu tampil) + Slide Flash Sale aktif (bila ada)
  const slides = useMemo<HeroSlide[]>(() => {
    const list: HeroSlide[] = [{ id: "cms-banner", kind: "cms" }];
    for (const entry of activeFlashSales) {
      list.push({
        id: `flash-sale-${entry.product.id}`,
        kind: "flash_sale",
        product: entry.product,
        endIso: entry.endIso,
      });
    }
    return list;
  }, [activeFlashSales]);

  const hasCarousel = slides.length > 1;
  const hasTimedFlashSale = useMemo(
    () => activeFlashSales.some((entry) => Boolean(entry.endIso)),
    [activeFlashSales]
  );

  // Timer countdown 1 detik hanya berjalan saat ada Flash Sale berbatas waktu
  useEffect(() => {
    if (!hasTimedFlashSale) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasTimedFlashSale]);

  // Indeks aman tanpa setState sinkron di dalam useEffect
  const safeIndex = activeIndex >= slides.length ? 0 : activeIndex;

  const goToNext = useCallback(() => {
    setActiveIndex((prev) => ((prev >= slides.length ? 0 : prev) + 1) % slides.length);
  }, [slides.length]);

  const goToPrev = useCallback(() => {
    setActiveIndex(
      (prev) => ((prev >= slides.length ? 0 : prev) - 1 + slides.length) % slides.length
    );
  }, [slides.length]);

  // Auto-slide setiap 5 detik saat ada >1 slide, jeda otomatis saat hover/fokus
  useEffect(() => {
    if (!hasCarousel || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => ((prev >= slides.length ? 0 : prev) + 1) % slides.length);
    }, AUTO_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [hasCarousel, isPaused, slides.length]);

  const renderCmsSlide = () => (
    <div className="grid h-full grid-cols-1 items-center gap-7 rounded-[28px] border border-[#E2E7FF] bg-white p-6 shadow-[0_14px_38px_-18px_rgba(0,35,111,0.16)] sm:p-8 lg:grid-cols-12 lg:p-10">
      <div className="flex flex-col gap-5 lg:col-span-7">
        <div className="inline-flex w-fit items-center gap-2 rounded-full bg-[#EAEDFF] px-3.5 py-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#1565F5]" />
          <span className="text-[12.5px] font-semibold text-[#00236F]">
            Masakan Segar &amp; Frozen Food Pilihan SOJU
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="whitespace-pre-line text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#00236F] sm:text-[40px] lg:text-[42px]">
            {headline?.judul || "Sajian Lezat & Frozen Food Higienis dari Dapur SOJU"}
          </h1>
          {headline?.subJudul && (
            <p className="whitespace-pre-line text-[16.5px] font-semibold text-[#006C4A] sm:text-[17px]">
              {headline.subJudul}
            </p>
          )}
        </div>

        <p className="max-w-[50ch] whitespace-pre-line text-[14.5px] leading-[24px] text-[#444651] sm:text-[15px] sm:leading-[25px]">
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
  );

  const renderFlashSaleSlide = (
    promoProduct: HeroProductItem,
    endIso: string | null
  ) => {
    const promo = promoProduct.promo;
    const normalPrice = Number(promo?.hargaNormal ?? promoProduct.hargaDefault ?? 0);
    const promoPrice = Number(promo?.hargaPromo ?? normalPrice);
    const countdown = formatCountdown(endIso, nowMs);

    return (
      <div className="relative h-full overflow-hidden rounded-[28px] bg-gradient-to-br from-[#00236F] via-[#1346B8] to-[#1565F5] p-6 text-white shadow-[0_20px_50px_-16px_rgba(0,35,111,0.42)] sm:p-8 lg:p-10">
        <div className="grid h-full grid-cols-1 items-center gap-7 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-white">
                <Flame className="h-3.5 w-3.5" />
                {promo?.badgeLabel || "Flash Sale"}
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
                {promo?.namaAturan || "Flash Sale Terbatas Hari Ini"}
              </p>
              <h2 className="mt-1.5 text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] sm:text-[38px] lg:text-[42px]">
                {promoProduct.namaBarang}
              </h2>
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
              {promo?.grosirHint && (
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
    );
  };

  // Tidak ada Flash Sale aktif → tampilkan Banner CMS saja secara normal tanpa panah/dots slider
  if (!hasCarousel) {
    return (
      <section className="relative overflow-hidden bg-[#FAF8FF] pb-8 pt-6 sm:pt-10">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-6">{renderCmsSlide()}</div>
      </section>
    );
  }

  // Ada Flash Sale aktif → Carousel gabungan (Slide CMS + Slide Flash Sale aktif)
  return (
    <section
      className="relative overflow-hidden bg-[#FAF8FF] pb-6 pt-6 sm:pt-8"
      aria-roledescription="carousel"
      aria-label="Sorotan Beranda & Flash Sale SOJU"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsPaused(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          goToPrev();
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          goToNext();
        }
      }}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
        setIsPaused(true);
      }}
      onTouchEnd={(e) => {
        const start = touchStartX.current;
        const end = e.changedTouches[0]?.clientX ?? null;
        touchStartX.current = null;
        if (start !== null && end !== null) {
          const delta = end - start;
          if (delta <= -45) goToNext();
          else if (delta >= 45) goToPrev();
        }
        setIsPaused(false);
      }}
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-6">
        <div className="relative">
          {/* Track Carousel */}
          <div className="overflow-hidden rounded-[28px]">
            <div
              className="flex items-stretch transition-transform duration-500 ease-out"
              style={{ transform: `translateX(-${safeIndex * 100}%)` }}
            >
              {slides.map((slide, index) => (
                <div
                  key={slide.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`Slide ${index + 1} dari ${slides.length}`}
                  className="w-full shrink-0"
                >
                  {slide.kind === "cms"
                    ? renderCmsSlide()
                    : renderFlashSaleSlide(slide.product, slide.endIso)}
                </div>
              ))}
            </div>
          </div>

          {/* Tombol Prev / Next mengambang di sisi kiri-kanan pada desktop */}
          <button
            type="button"
            onClick={goToPrev}
            aria-label="Slide sebelumnya"
            className="c-press absolute -left-3 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#DAE2FD] bg-white/95 text-[#00236F] shadow-[0_8px_24px_-6px_rgba(0,35,111,0.3)] backdrop-blur-sm transition hover:bg-[#F2F5FF] lg:inline-flex"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={goToNext}
            aria-label="Slide berikutnya"
            className="c-press absolute -right-3 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#DAE2FD] bg-white/95 text-[#00236F] shadow-[0_8px_24px_-6px_rgba(0,35,111,0.3)] backdrop-blur-sm transition hover:bg-[#F2F5FF] lg:inline-flex"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Bilah Indikator Dots + Tombol Prev/Next responsif untuk mobile & tablet */}
        <div className="mt-4 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={goToPrev}
            aria-label="Slide sebelumnya"
            className="c-press inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DAE2FD] bg-white text-[#00236F] shadow-sm transition hover:bg-[#F2F5FF] lg:hidden"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div
            role="tablist"
            aria-label="Pilih slide banner"
            className="flex items-center gap-2 rounded-full bg-white/90 px-3 py-2 shadow-sm ring-1 ring-[#E2E7FF]"
          >
            {slides.map((slide, index) => {
              const active = index === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={
                    slide.kind === "cms"
                      ? `Slide ${index + 1}: Banner Beranda`
                      : `Slide ${index + 1}: Flash Sale ${slide.product.namaBarang}`
                  }
                  onClick={() => setActiveIndex(index)}
                  className={`h-2.5 rounded-full transition-all duration-300 ${
                    active
                      ? "w-7 bg-[#1565F5]"
                      : "w-2.5 bg-[#C7D2FE] hover:bg-[#93A8F8]"
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={goToNext}
            aria-label="Slide berikutnya"
            className="c-press inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DAE2FD] bg-white text-[#00236F] shadow-sm transition hover:bg-[#F2F5FF] lg:hidden"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
