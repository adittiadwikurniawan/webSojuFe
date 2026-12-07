"use client";

import { useState, useEffect, useMemo } from "react";
import { api, type VoucherItem } from "@/lib/api";
import { OrderModal } from "../_components/OrderModal";
import { PageHeader } from "../_components/PageHeader";
import { ProductCard } from "../_components/ProductCard";
import { VoucherStrip } from "../_components/VoucherStrip";
import { PageErrorCard } from "@/components/ui/PageErrorCard";
import { parseVarian } from "@/lib/whatsapp";

const SearchIcon = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);

type MenuFilter = "SEMUA" | "PROMO" | "UNGGULAN";

export default function CustomerMenuPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [starredIds, setStarredIds] = useState<number[]>([]);
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<MenuFilter>("SEMUA");

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const [res, promoRes, featuredRes] = await Promise.all([
        api.publicProducts.getAll(),
        api.publicPromos
          .getAll()
          .catch(() => ({ success: false, data: { rules: [], vouchers: [] } })),
        api.publicCms.getContentByKey("produk_unggulan").catch(() => null),
      ]);
      if (res.success) setProducts(res.data);
      else setFailed(true);
      if (promoRes?.success && Array.isArray(promoRes.data?.vouchers)) {
        setVouchers(promoRes.data.vouchers);
      }
      if (featuredRes?.success && featuredRes.data?.konten) {
        try {
          const parsed = JSON.parse(featuredRes.data.konten);
          if (Array.isArray(parsed)) setStarredIds(parsed.map(Number).filter(Boolean));
        } catch {
          setStarredIds(
            String(featuredRes.data.konten)
              .split(",")
              .map((s) => parseInt(s.trim(), 10))
              .filter(Boolean)
          );
        }
      }
    } catch (error) {
      console.error("Error loading products:", error);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const promoCount = useMemo(
    () => products.filter((p) => p?.promo && Number(p.promo.diskonNominal || 0) > 0).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === "PROMO" && !(p?.promo && Number(p.promo.diskonNominal || 0) > 0)) {
        return false;
      }
      if (filter === "UNGGULAN" && !starredIds.includes(Number(p.id))) {
        return false;
      }
      if (!q) return true;
      return (
        p.namaBarang?.toLowerCase().includes(q) ||
        parseVarian(p.varian).some((v) => v.toLowerCase().includes(q))
      );
    });
  }, [products, searchQuery, filter, starredIds]);

  const filterPills: Array<{ id: MenuFilter; label: string }> = [
    { id: "SEMUA", label: `Semua (${products.length})` },
    { id: "PROMO", label: `Sedang Promo (${promoCount})` },
    ...(starredIds.length > 0 ? [{ id: "UNGGULAN" as MenuFilter, label: "Menu Unggulan" }] : []),
  ];

  return (
    <>
      <PageHeader
        title="Menu Makanan"
        description="Pilih hidangan favorit Anda, tentukan varian dan jumlahnya, lalu lanjutkan ke keranjang untuk pembayaran praktis."
      >
        <div className="relative w-full max-w-md">
          <span
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
            style={{ color: "#757682" }}
          >
            {SearchIcon}
          </span>
          <input
            type="search"
            aria-label="Cari menu"
            placeholder="Cari menu atau varian"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="c-field h-12 w-full rounded-full border pl-11 pr-5 text-[15px]"
            style={{ backgroundColor: "#FFFFFF", borderColor: "#DAE2FD", color: "#131B2E" }}
          />
        </div>
      </PageHeader>

      <section className="pb-16 pt-4" style={{ backgroundColor: "#FAF8FF" }}>
        <div className="mx-auto max-w-[1280px] px-5 sm:px-6">
          {!loading && vouchers.length > 0 && <VoucherStrip vouchers={vouchers} className="mb-6" />}

          {!loading && !failed && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {filterPills.map((pill) => {
                  const active = filter === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setFilter(pill.id)}
                      className={`inline-flex h-10 items-center rounded-full px-4 text-[13.5px] font-semibold transition ${
                        active
                          ? "bg-[#1565F5] text-white shadow-xs"
                          : "border border-[#DAE2FD] bg-white text-[#334155] hover:bg-[#F2F5FF]"
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[13px]" style={{ color: "#757682" }} aria-live="polite">
                Menampilkan {filteredProducts.length} menu
              </p>
            </div>
          )}

          {loading ? (
            <div
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              aria-busy="true"
              aria-label="Memuat menu"
            >
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="overflow-hidden rounded-2xl bg-white"
                  style={{ border: "1px solid #E2E7FF" }}
                >
                  <div className="c-skeleton h-[200px] w-full" />
                  <div className="flex flex-col gap-3 p-4">
                    <div className="c-skeleton h-4 w-3/4 rounded-md" />
                    <div className="c-skeleton h-3 w-1/3 rounded-md" />
                    <div className="mt-3 flex items-center justify-between">
                      <div className="c-skeleton h-5 w-24 rounded-md" />
                      <div className="c-skeleton h-9 w-20 rounded-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : failed ? (
            <PageErrorCard
              title="Menu belum berhasil dimuat"
              message="Periksa koneksi internet Anda lalu klik Coba Lagi."
              onRetry={() => void load()}
              className="mx-auto max-w-lg"
            />
          ) : filteredProducts.length === 0 ? (
            <div className="mx-auto flex max-w-sm flex-col items-center gap-2 py-16 text-center">
              <p className="text-[17px] font-semibold" style={{ color: "#131B2E" }}>
                {searchQuery
                  ? `Tidak ada menu untuk “${searchQuery.trim()}”`
                  : filter === "PROMO"
                    ? "Belum ada menu yang sedang promo"
                    : "Menu belum tersedia"}
              </p>
              <p className="text-[14px] leading-[22px]" style={{ color: "#757682" }}>
                {searchQuery || filter !== "SEMUA"
                  ? "Coba tampilkan semua menu atau gunakan kata kunci pencarian lain."
                  : "Menu sedang disiapkan. Silakan kembali lagi nanti."}
              </p>
              {(searchQuery || filter !== "SEMUA") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setFilter("SEMUA");
                  }}
                  className="c-press mt-3 inline-flex h-10 items-center rounded-full border px-5 text-[14px] font-semibold"
                  style={{ borderColor: "#DAE2FD", color: "#00236F", backgroundColor: "#FFFFFF" }}
                >
                  Tampilkan Semua Menu
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onOpen={setSelectedProduct}
                  badge={starredIds.includes(Number(product.id)) ? "Unggulan" : undefined}
                  imageHeight={200}
                  showDescription
                  className="h-full"
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <OrderModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </>
  );
}
