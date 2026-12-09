"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HeroBannerSlideItem, PromoRuleItem } from "@/lib/api";
import { HeroCmsSlide } from "./hero/HeroCmsSlide";
import { HeroPhotoBannerSlide } from "./hero/HeroPhotoBannerSlide";
import { HeroFlashSaleSlide } from "./hero/HeroFlashSaleSlide";
import { HeroCarouselControls } from "./hero/HeroCarouselControls";
import type {
  HeroHeadlineContent,
  HeroProductItem,
  HeroSlide,
} from "./hero/types";

export type { HeroHeadlineContent, HeroProductItem };

interface HeroPromoShowcaseProps {
  headline: HeroHeadlineContent | null;
  heroBanners?: HeroBannerSlideItem[];
  products: HeroProductItem[];
  featuredProducts: HeroProductItem[];
  rules: PromoRuleItem[];
  onSelectProduct: (product: HeroProductItem) => void;
}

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

export function HeroPromoShowcase({
  headline,
  heroBanners = [],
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

  const activePhotoBanners = useMemo(
    () =>
      heroBanners
        .filter((b) => b && b.aktif !== false && Boolean(b.imageUrl?.trim()))
        .slice(0, 8),
    [heroBanners]
  );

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

  const slides = useMemo<HeroSlide[]>(() => {
    const list: HeroSlide[] = [{ id: "cms-banner", kind: "cms" }];
    for (const banner of activePhotoBanners) {
      list.push({
        id: `cms-photo-${banner.id}`,
        kind: "photo_banner",
        banner,
      });
    }
    for (const entry of activeFlashSales) {
      list.push({
        id: `flash-sale-${entry.product.id}`,
        kind: "flash_sale",
        product: entry.product,
        endIso: entry.endIso,
      });
    }
    return list;
  }, [activePhotoBanners, activeFlashSales]);

  const hasCarousel = slides.length > 1;
  const hasTimedFlashSale = useMemo(
    () => activeFlashSales.some((entry) => Boolean(entry.endIso)),
    [activeFlashSales]
  );

  useEffect(() => {
    if (!hasTimedFlashSale) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasTimedFlashSale]);

  const safeIndex = activeIndex >= slides.length ? 0 : activeIndex;

  const goToNext = useCallback(() => {
    setActiveIndex((prev) => ((prev >= slides.length ? 0 : prev) + 1) % slides.length);
  }, [slides.length]);

  const goToPrev = useCallback(() => {
    setActiveIndex(
      (prev) => ((prev >= slides.length ? 0 : prev) - 1 + slides.length) % slides.length
    );
  }, [slides.length]);

  useEffect(() => {
    if (!hasCarousel || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => ((prev >= slides.length ? 0 : prev) + 1) % slides.length);
    }, AUTO_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [hasCarousel, isPaused, slides.length]);

  if (!hasCarousel) {
    return (
      <section className="relative overflow-hidden bg-[#FAF8FF] pb-5 pt-6 sm:pt-8">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-6">
          <HeroCmsSlide
            headline={headline}
            heroItem={heroItem}
            hasCarousel={false}
            onSelectProduct={onSelectProduct}
          />
        </div>
      </section>
    );
  }

  return (
    <section
      className="relative overflow-hidden bg-[#FAF8FF] pb-5 pt-6 sm:pt-8"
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
          <div className="overflow-hidden rounded-[28px]">
            <div
              className="flex items-stretch transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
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
                  {slide.kind === "cms" ? (
                    <HeroCmsSlide
                      headline={headline}
                      heroItem={heroItem}
                      hasCarousel
                      onSelectProduct={onSelectProduct}
                    />
                  ) : slide.kind === "photo_banner" ? (
                    <HeroPhotoBannerSlide banner={slide.banner} />
                  ) : (
                    <HeroFlashSaleSlide
                      product={slide.product}
                      endIso={slide.endIso}
                      nowMs={nowMs}
                      onSelectProduct={onSelectProduct}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          <HeroCarouselControls
            slides={slides}
            safeIndex={safeIndex}
            onSelect={setActiveIndex}
            onPrev={goToPrev}
            onNext={goToNext}
          />
        </div>
      </div>
    </section>
  );
}
