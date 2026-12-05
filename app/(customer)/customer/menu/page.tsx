"use client";

import { useState, useEffect, useMemo } from "react";
import { api, type VoucherItem } from "@/lib/api";
import { OrderModal } from "../_components/OrderModal";
import { PageHeader } from "../_components/PageHeader";
import { ProductCard } from "../_components/ProductCard";
import { parseVarian } from "@/lib/whatsapp";

const SearchIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);

export default function CustomerMenuPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const [res, promoRes] = await Promise.all([
        api.publicProducts.getAll(),
        api.publicPromos.getAll().catch(() => ({ success: false, data: { rules: [], vouchers: [] } })),
      ]);
      if (res.success) setProducts(res.data);
      else setFailed(true);
      if (promoRes?.success && Array.isArray(promoRes.data?.vouchers)) {
        setVouchers(promoRes.data.vouchers);
      }
    } catch (error) {
      console.error("Error loading products:", error);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const copyVoucherCode = async (kode: string) => {
    try {
      await navigator.clipboard.writeText(kode);
      setCopiedCode(kode);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === kode ? null : prev));
      }, 2200);
    } catch {
      setCopiedCode(kode);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.namaBarang?.toLowerCase().includes(q) ||
        parseVarian(p.varian).some((v) => v.toLowerCase().includes(q))
    );
  }, [products, searchQuery]);

  return (
    <>
      <PageHeader
        title="Menu Makanan"
        description="Pilih hidangan favorit Anda, tentukan varian dan jumlahnya, lalu lanjutkan ke keranjang atau pesan lewat WhatsApp."
      >
        <div className="relative w-full max-w-md">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" style={{ color: "#757682" }}>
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
          {!loading && vouchers.length > 0 && (
            <div className="mb-6 rounded-2xl border border-[#D8E2FF] bg-white p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#1565F5]">
                    Voucher Toko Aktif
                  </p>
                  <p className="text-[13.5px] text-slate-600">
                    Salin kode di bawah ini lalu tempel di halaman Checkout untuk potongan langsung.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                {vouchers.map((v) => {
                  const benefit =
                    v.tipePotongan === "PERSEN"
                      ? `Diskon ${v.nilai}%`
                      : `Potong Rp ${Math.round(Number(v.nilai) || 0).toLocaleString("id-ID")}`;
                  const minText =
                    Number(v.minBelanja) > 0
                      ? `Min. belanja Rp ${Math.round(Number(v.minBelanja)).toLocaleString("id-ID")}`
                      : "Tanpa minimal belanja";
                  const copied = copiedCode === v.kode;
                  return (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[#1565F5] bg-[#F5F8FF] px-3.5 py-2.5"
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
                        <p className="mt-0.5 text-[12px] text-slate-600">
                          {v.nama} · {minText}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyVoucherCode(v.kode)}
                        className="min-h-9 shrink-0 rounded-lg bg-[#1E3A8A] px-3 text-[12px] font-semibold text-white transition hover:bg-[#1565F5]"
                      >
                        {copied ? "Tersalin!" : "Salin"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Memuat menu">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="overflow-hidden rounded-2xl bg-white" style={{ border: "1px solid #E2E7FF" }}>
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
            <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
              <p className="text-[17px] font-semibold" style={{ color: "#131B2E" }}>
                Menu belum berhasil dimuat
              </p>
              <p className="text-[14px] leading-[22px]" style={{ color: "#757682" }}>
                Periksa koneksi internet Anda, lalu coba lagi.
              </p>
              <button
                type="button"
                onClick={load}
                className="c-press mt-2 inline-flex h-11 items-center rounded-full px-6 text-[14px] font-semibold text-white"
                style={{ backgroundColor: "#1E3A8A" }}
              >
                Coba lagi
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="mx-auto flex max-w-sm flex-col items-center gap-2 py-16 text-center">
              <p className="text-[17px] font-semibold" style={{ color: "#131B2E" }}>
                {searchQuery ? `Tidak ada menu untuk “${searchQuery.trim()}”` : "Menu belum tersedia"}
              </p>
              <p className="text-[14px] leading-[22px]" style={{ color: "#757682" }}>
                {searchQuery ? "Coba kata kunci lain, misalnya nama makanan atau varian." : "Menu sedang disiapkan. Silakan kembali lagi nanti."}
              </p>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="c-press mt-3 inline-flex h-10 items-center rounded-full border px-5 text-[14px] font-semibold"
                  style={{ borderColor: "#DAE2FD", color: "#00236F", backgroundColor: "#FFFFFF" }}
                >
                  Hapus pencarian
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="mb-5 text-[13.5px]" style={{ color: "#757682" }} aria-live="polite">
                {filteredProducts.length} menu{searchQuery ? " ditemukan" : ""}
              </p>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} onOpen={setSelectedProduct} imageHeight={200} showDescription className="h-full" />
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      <OrderModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </>
  );
}
