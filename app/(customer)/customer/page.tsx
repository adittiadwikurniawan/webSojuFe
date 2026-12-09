"use client";

import { useMemo, useState, useEffect, type ComponentProps } from "react";
import Link from "next/link";
import {
  api,
  type HeroBannerSlideItem,
  type PromoRuleItem,
  type VoucherItem,
} from "@/lib/api";
import { OrderModal } from "./_components/OrderModal";
import { ProductCard } from "./_components/ProductCard";
import { HeroPromoShowcase } from "./_components/HeroPromoShowcase";
import {
  CategoryIconRow,
  type CustomerHomeCategory,
} from "./_components/CategoryIconRow";
import { VoucherStrip } from "./_components/VoucherStrip";
import { WhatsAppIcon } from "./_components/icons";
import { openWhatsApp, useContactInfo } from "@/lib/whatsapp";

type HeadlineState = ComponentProps<typeof HeroPromoShowcase>["headline"];
type ProductState = ComponentProps<typeof ProductCard>["product"];

export default function CustomerHomePage() {
  const contact = useContactInfo();
  const [headline, setHeadline] = useState<HeadlineState>(null);
  const [heroBanners, setHeroBanners] = useState<HeroBannerSlideItem[]>([]);
  const [allProducts, setAllProducts] = useState<ProductState[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<ProductState[]>([]);
  const [rules, setRules] = useState<PromoRuleItem[]>([]);
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] =
    useState<CustomerHomeCategory>("semua");
  const [selectedProduct, setSelectedProduct] = useState<ProductState | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [headlineRes, featuredRes, bannersRes, productsRes, promosRes] = await Promise.all([
          api.publicCms.getContentByKey("headline_beranda").catch(() => null),
          api.publicCms.getContentByKey("produk_unggulan").catch(() => null),
          api.publicCms.getContentByKey("hero_banners").catch(() => null),
          api.publicProducts.getAll().catch(() => ({ success: false, data: [] })),
          api.publicPromos
            .getAll()
            .catch(() => ({ success: false, data: { rules: [], vouchers: [] } })),
        ]);

        if (headlineRes?.success && headlineRes.data) setHeadline(headlineRes.data);
        if (bannersRes?.success && bannersRes.data?.konten) {
          try {
            const parsed = JSON.parse(bannersRes.data.konten);
            if (Array.isArray(parsed)) {
              setHeroBanners(
                parsed.filter(
                  (item): item is HeroBannerSlideItem =>
                    Boolean(item && typeof item.imageUrl === "string" && item.imageUrl.trim())
                )
              );
            }
          } catch {
            setHeroBanners([]);
          }
        }
        if (promosRes?.success && promosRes.data) {
          setRules(Array.isArray(promosRes.data.rules) ? promosRes.data.rules : []);
          setVouchers(Array.isArray(promosRes.data.vouchers) ? promosRes.data.vouchers : []);
        }

        let starredIds: number[] = [];
        if (featuredRes?.success && featuredRes.data?.konten) {
          try {
            const parsed = JSON.parse(featuredRes.data.konten);
            if (Array.isArray(parsed)) starredIds = parsed.map(Number).filter(Boolean);
          } catch {
            starredIds = String(featuredRes.data.konten)
              .split(",")
              .map((id: string) => parseInt(id.trim(), 10))
              .filter(Boolean);
          }
        }

        if (productsRes?.success && Array.isArray(productsRes.data)) {
          setAllProducts(productsRes.data);
          const starred = starredIds
            .map((id) =>
              (productsRes.data as ProductState[]).find((p) => p.id === id)
            )
            .filter((p): p is ProductState => Boolean(p))
            .slice(0, 6);
          setFeaturedProducts(starred.length > 0 ? starred : productsRes.data.slice(0, 6));
        }
      } catch (error) {
        console.error("Error loading customer home:", error);
      } finally {
        setLoading(false);
      }
    };
    void loadData();
  }, []);

  const promoProducts = useMemo(
    () =>
      allProducts.filter((p) => p?.promo && Number(p.promo.diskonNominal || 0) > 0),
    [allProducts]
  );

  const visibleProducts = useMemo(() => {
    switch (selectedCategory) {
      case "promo":
        return promoProducts.slice(0, 6);
      case "hemat":
        return allProducts
          .filter(
            (p) =>
              p?.promo?.grosirHint ||
              (p?.promo && Number(p.promo.diskonNominal || 0) > 0)
          )
          .slice(0, 6);
      case "unggulan":
        return featuredProducts;
      case "semua":
      default:
        return featuredProducts.length > 0
          ? featuredProducts
          : allProducts.slice(0, 6);
    }
  }, [selectedCategory, promoProducts, allProducts, featuredProducts]);

  if (loading) {
    return (
      <section style={{ backgroundColor: "#FAF8FF" }}>
        <div className="mx-auto max-w-[1280px] space-y-8 px-5 py-8 sm:px-6">
          <div className="c-skeleton h-[320px] w-full rounded-[28px]" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="c-skeleton h-[280px] rounded-2xl" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      {/* ═════════ HERO DINAMIS (CAROUSEL CMS + MULTI-FOTO + FLASH SALE) ═════════ */}
      <HeroPromoShowcase
        headline={headline}
        heroBanners={heroBanners}
        products={allProducts}
        featuredProducts={featuredProducts}
        rules={rules}
        onSelectProduct={setSelectedProduct}
      />

      {/* ═════════ KATEGORI IKON HORIZONTAL ═════════ */}
      <CategoryIconRow
        selected={selectedCategory}
        promoCount={promoProducts.length}
        onSelect={setSelectedCategory}
      />

      {/* ═════════ VOUCHER TOKO AKTIF ═════════ */}
      {vouchers.length > 0 && (
        <section className="pb-4 pt-2" style={{ backgroundColor: "#FAF8FF" }}>
          <div className="mx-auto max-w-[1280px] px-5 sm:px-6">
            <VoucherStrip vouchers={vouchers} />
          </div>
        </section>
      )}

      {/* ═════════ MENU PILIHAN SOJU ═════════ */}
      {allProducts.length > 0 ? (
        <section className="py-7 sm:py-10" style={{ backgroundColor: "#FAF8FF" }}>
          <div className="mx-auto max-w-[1280px] px-5 sm:px-6">
            <div className="mb-6 flex items-end justify-between gap-4">
              <div className="flex max-w-2xl flex-col gap-1">
                <h2
                  className="text-[22px] font-bold leading-tight sm:text-[28px]"
                  style={{ color: "#00236F", letterSpacing: "-0.025em" }}
                >
                  {selectedCategory === "promo"
                    ? "Menu Sedang Promo"
                    : selectedCategory === "hemat"
                      ? "Paket Grosir & Hemat"
                      : "Menu Pilihan SOJU"}
                </h2>
                <p className="text-[14px] leading-[22px]" style={{ color: "#444651" }}>
                  Hidangan favorit pelanggan — langsung pilih varian dan masukkan keranjang.
                </p>
              </div>
              <Link
                href="/customer/menu"
                className="c-press inline-flex h-10 shrink-0 items-center justify-center rounded-full px-5 text-[13.5px] font-semibold text-white transition hover:opacity-95"
                style={{ backgroundColor: "#1E3A8A" }}
              >
                Lihat Semua →
              </Link>
            </div>

            {visibleProducts.length > 0 ? (
              <div className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
                {visibleProducts.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onOpen={setSelectedProduct}
                    badge={idx === 0 && selectedCategory === "semua" ? "Favorit" : undefined}
                    imageHeight={200}
                    showDescription
                    className="h-full w-[78vw] max-w-[300px] shrink-0 snap-start sm:w-full sm:max-w-none"
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E2E7FF] bg-white p-8 text-center">
                <p className="text-[14.5px] font-medium text-[#444651]">
                  Belum ada menu untuk kategori ini saat ini.
                </p>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="py-14" style={{ backgroundColor: "#FAF8FF" }}>
          <p className="mx-auto max-w-md px-6 text-center text-[15px]" style={{ color: "#757682" }}>
            Menu sedang disiapkan. Silakan kembali sebentar lagi atau hubungi kami lewat WhatsApp.
          </p>
        </section>
      )}

      {/* ═════════ BANTUAN / PESAN VIA WHATSAPP ═════════ */}
      <section className="px-5 py-10 sm:px-6 sm:py-12" style={{ backgroundColor: "#F2F3FF" }}>
        <div
          className="mx-auto flex max-w-[960px] flex-col items-center justify-between gap-6 rounded-3xl bg-white p-7 sm:flex-row sm:p-9"
          style={{ boxShadow: "0px 12px 32px -12px rgba(0, 35, 111, 0.16)" }}
        >
          <div className="flex flex-col gap-1.5 text-center sm:text-left">
            <h2
              className="text-[21px] font-bold sm:text-[24px]"
              style={{ color: "#00236F", letterSpacing: "-0.02em" }}
            >
              Butuh Pesanan Khusus atau Acara?
            </h2>
            <p className="text-[14px] leading-[22px]" style={{ color: "#444651" }}>
              Tim SOJU siap membantu pesanan dalam jumlah besar maupun konsultasi menu lewat WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              openWhatsApp(contact.waNumber, "Halo kak, saya mau tanya menu SOJU.")
            }
            className="c-press inline-flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-7 text-[15px] font-semibold text-white"
            style={{ backgroundColor: "#25D366" }}
          >
            {WhatsAppIcon}
            Chat WhatsApp
          </button>
        </div>
      </section>

      <OrderModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </>
  );
}
