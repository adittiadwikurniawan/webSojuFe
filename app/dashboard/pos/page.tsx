"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, getImageUrl, type PricingSimulationResponse, type ProductVariantItem } from "@/lib/api";

interface PosProduct {
  id: number;
  kode: string;
  namaBarang: string;
  satuan: string;
  hargaDefault: number;
  gambar?: string | null;
  gambarUrl?: string | null;
  aktif: boolean;
  varianList?: ProductVariantItem[];
}

interface CartLine {
  key: string;
  produkId: number;
  produkVarianId: number | null;
  nama: string;
  harga: number;
  hargaMinimum: number;
  stokTersedia: number | null;
  qty: number;
}

interface HoldBillTab {
  id: string;
  label: string;
  kanal: "Order WA" | "Ambil di Toko" | "Kurir Instant";
  namaPelanggan: string;
  metodeBayar: "Tunai" | "QRIS" | "Transfer Bank";
  voucherKode: string;
  isMember: boolean;
  catatan: string;
  items: CartLine[];
}

const STORAGE_KEY = "soju_mdi_pos_tabs_v1";

function formatRp(n: number): string {
  return `Rp ${Math.round(Number(n) || 0).toLocaleString("id-ID")}`;
}

function makeTab(index: number, kanal: HoldBillTab["kanal"] = "Order WA"): HoldBillTab {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: `Pesanan #${index}`,
    kanal,
    namaPelanggan: "",
    metodeBayar: "Tunai",
    voucherKode: "",
    isMember: false,
    catatan: "",
    items: [],
  };
}

export default function PosMdiPage() {
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [search, setSearch] = useState("");
  const [tabs, setTabs] = useState<HoldBillTab[]>([makeTab(1, "Order WA")]);
  const [activeTabId, setActiveTabId] = useState<string>("");
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simulation, setSimulation] = useState<PricingSimulationResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Restore saved Hold Bill tabs from sessionStorage
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as HoldBillTab[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTabs(parsed);
          setActiveTabId(parsed[0].id);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    setActiveTabId((prev) => prev || tabs[0]?.id || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeTabId && tabs[0]) {
      setActiveTabId(tabs[0].id);
    }
  }, [activeTabId, tabs]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(tabs));
    } catch {
      // ignore storage errors
    }
  }, [tabs]);

  const loadProducts = async () => {
    setLoadingProducts(true);
    try {
      const res = await api.products.getAll();
      const list = Array.isArray(res.data) ? res.data : [];
      setProducts(
        list.map((p: any) => ({
          id: p.id,
          kode: p.kode,
          namaBarang: p.namaBarang,
          satuan: p.satuan || "pcs",
          hargaDefault: Number(p.hargaDefault) || 0,
          gambar: p.gambarUrl || p.gambar || null,
          aktif: p.aktif !== false,
          varianList: Array.isArray(p.varianList)
            ? p.varianList.map((v: any) => ({
                ...v,
                harga: Number(v.harga) || 0,
                hargaMinimum: Number(v.hargaMinimum) || 0,
                stok: Number(v.stok) || 0,
                stokMinimum: Number(v.stokMinimum) || 5,
              }))
            : [],
        }))
      );
    } catch {
      setToast({ kind: "err", text: "Gagal memuat daftar menu. Coba muat ulang halaman." });
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, []);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  // Live simulate pricing whenever active tab items / voucher / member changes
  useEffect(() => {
    if (!activeTab || activeTab.items.length === 0) {
      setSimulation(null);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSimulating(true);
      try {
        const res = await api.promos.simulate({
          items: activeTab.items.map((line) => ({
            produkId: line.produkId,
            produkVarianId: line.produkVarianId,
            nama: line.nama,
            qty: line.qty,
            hargaNormal: line.harga,
            hargaMinimum: line.hargaMinimum,
          })),
          voucherKode: activeTab.voucherKode.trim() || undefined,
          isMember: activeTab.isMember,
        });
        if (!cancelled && res.success) {
          setSimulation(res.data);
        }
      } catch {
        if (!cancelled) setSimulation(null);
      } finally {
        if (!cancelled) setSimulating(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeTab]);

  const updateActiveTab = (updater: (tab: HoldBillTab) => HoldBillTab) => {
    if (!activeTab) return;
    setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? updater(t) : t)));
  };

  const openNewTab = (kanal: HoldBillTab["kanal"]) => {
    const nextNum = tabs.length + 1;
    const newTab = makeTab(nextNum, kanal);
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setQuickCreateOpen(false);
  };

  const closeTab = (tabId: string) => {
    const target = tabs.find((t) => t.id === tabId);
    if (!target) return;
    if (target.items.length > 0) {
      const ok = window.confirm(
        `Tab "${target.label}" masih memiliki ${target.items.length} item belum disimpan. Yakin ingin menutup tab ini?`
      );
      if (!ok) return;
    }
    const remaining = tabs.filter((t) => t.id !== tabId);
    if (remaining.length === 0) {
      const fresh = makeTab(1, "Order WA");
      setTabs([fresh]);
      setActiveTabId(fresh.id);
      return;
    }
    setTabs(remaining);
    if (activeTabId === tabId) {
      setActiveTabId(remaining[0].id);
    }
  };

  const addItemToTab = (product: PosProduct, variant?: ProductVariantItem) => {
    const produkVarianId = variant ? variant.id : null;
    const key = `${product.id}:${produkVarianId ?? "base"}`;
    const nama = variant ? `${product.namaBarang} (${variant.namaVarian})` : product.namaBarang;
    const harga = variant ? variant.harga : product.hargaDefault;
    const hargaMinimum = variant ? variant.hargaMinimum : Math.round(harga * 0.8);
    const stokTersedia = variant ? variant.stok : null;

    if (stokTersedia !== null && stokTersedia <= 0) {
      setToast({ kind: "err", text: `Stok ${nama} sedang habis.` });
      return;
    }

    updateActiveTab((tab) => {
      const existing = tab.items.find((i) => i.key === key);
      if (existing) {
        if (stokTersedia !== null && existing.qty >= stokTersedia) {
          setToast({ kind: "err", text: `Maksimal stok tersedia untuk ${nama} adalah ${stokTersedia}.` });
          return tab;
        }
        return {
          ...tab,
          items: tab.items.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i)),
        };
      }
      return {
        ...tab,
        items: [
          ...tab.items,
          { key, produkId: product.id, produkVarianId, nama, harga, hargaMinimum, stokTersedia, qty: 1 },
        ],
      };
    });
  };

  const changeQty = (key: string, delta: number) => {
    updateActiveTab((tab) => ({
      ...tab,
      items: tab.items
        .map((i) => {
          if (i.key !== key) return i;
          const next = i.qty + delta;
          if (i.stokTersedia !== null && next > i.stokTersedia) return i;
          return { ...i, qty: next };
        })
        .filter((i) => i.qty > 0),
    }));
  };

  const handleCheckoutPos = async () => {
    if (!activeTab || activeTab.items.length === 0) return;
    setSubmitting(true);
    setToast(null);
    try {
      const res = await api.pos.createOrder({
        namaPelanggan: activeTab.namaPelanggan.trim() || "Pelanggan Kasir",
        kanal: activeTab.kanal,
        metodeBayar: activeTab.metodeBayar,
        catatan: activeTab.catatan.trim() || undefined,
        voucherKode: activeTab.voucherKode.trim() || undefined,
        isMember: activeTab.isMember,
        items: activeTab.items.map((i) => ({
          produkId: i.produkId,
          produkVarianId: i.produkVarianId,
          qty: i.qty,
        })),
      });

      const kodeNota = res.data?.transaksi?.kode || "INV";
      const totalAkhir = res.data?.pricing?.totalAkhir ?? 0;
      setToast({
        kind: "ok",
        text: `Transaksi ${kodeNota} berhasil dicatat (${formatRp(totalAkhir)}). Stok otomatis diperbarui.`,
      });

      // Reset current tab cleanly
      updateActiveTab((tab) => ({
        ...tab,
        namaPelanggan: "",
        voucherKode: "",
        catatan: "",
        items: [],
      }));
      void loadProducts();
    } catch (err: unknown) {
      setToast({
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal menyimpan pesanan kasir.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.namaBarang.toLowerCase().includes(q) ||
        p.kode.toLowerCase().includes(q) ||
        (p.varianList || []).some((v) => v.namaVarian.toLowerCase().includes(q))
    );
  }, [products, search]);

  const rawSubtotal = activeTab
    ? activeTab.items.reduce((sum, i) => sum + i.harga * i.qty, 0)
    : 0;
  const displayTotal = simulation ? simulation.totalAkhir : rawSubtotal;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#1565F5]">
            Tab-Based MDI Workspace · Hold Bill
          </p>
          <h1 className="text-[24px] font-bold tracking-[-0.02em] text-[#111827]">
            Kasir &amp; Tahan Pesanan
          </h1>
          <p className="text-[14px] text-slate-600">
            Buka beberapa tab pesanan bersamaan (Order WA, Ambil di Toko, Kurir Instant) tanpa kehilangan isian keranjang.
          </p>
        </div>
      </div>

      {/* Baris Tab MDI (Sticky Keep-Alive + Tombol + Tab Baru) */}
      <div className="relative rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => {
            const isActive = activeTab?.id === tab.id;
            const isDirty = tab.items.length > 0;
            const titleText = tab.namaPelanggan.trim()
              ? `${tab.label} · ${tab.namaPelanggan.trim()}`
              : `${tab.label} (${tab.kanal})`;

            return (
              <div
                key={tab.id}
                className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-[13.5px] transition ${
                  isActive
                    ? "border-[#1565F5] bg-[#EEF4FF] font-semibold text-[#1E3A8A]"
                    : "border-slate-200 bg-slate-50 font-medium text-slate-700 hover:bg-slate-100"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveTabId(tab.id)}
                  className="flex items-center gap-2 py-2 text-left"
                >
                  {isDirty && (
                    <span
                      title="Ada item belum disimpan"
                      className="size-2 shrink-0 rounded-full bg-amber-500"
                    />
                  )}
                  <span className="max-w-[200px] truncate">{titleText}</span>
                  {tab.items.length > 0 && (
                    <span className="rounded-full bg-[#1E3A8A] px-2 py-0.5 text-[11px] font-bold text-white">
                      {tab.items.reduce((s, i) => s + i.qty, 0)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => closeTab(tab.id)}
                  aria-label={`Tutup ${tab.label}`}
                  className="inline-flex size-6 items-center justify-center rounded-md text-slate-500 hover:bg-white hover:text-red-600"
                >
                  ×
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setQuickCreateOpen((v) => !v)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-dashed border-[#1565F5] bg-white px-3.5 text-[13.5px] font-semibold text-[#1565F5] transition hover:bg-[#EEF4FF]"
          >
            <span>+ Tab Baru</span>
          </button>
        </div>

        {/* Quick Create Modal 2-Kolom ala Video Referensi */}
        {quickCreateOpen && (
          <div className="mt-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[14px] font-bold text-[#111827]">Buat Tab Kerja Baru</p>
              <button
                type="button"
                onClick={() => setQuickCreateOpen(false)}
                className="text-[13px] font-semibold text-slate-500 hover:text-slate-800"
              >
                Tutup
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <button
                type="button"
                onClick={() => openNewTab("Order WA")}
                className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-[#1565F5] hover:bg-[#EEF4FF]/40"
              >
                <span className="text-[14px] font-bold text-[#111827]">Pesanan WhatsApp</span>
                <span className="mt-0.5 text-[12.5px] text-slate-500">Tahan pesanan masuk dari chat WA pelanggan</span>
              </button>
              <button
                type="button"
                onClick={() => openNewTab("Ambil di Toko")}
                className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-[#1565F5] hover:bg-[#EEF4FF]/40"
              >
                <span className="text-[14px] font-bold text-[#111827]">Ambil Sendiri di Toko</span>
                <span className="mt-0.5 text-[12.5px] text-slate-500">Transaksi langsung pelanggan datang ke toko</span>
              </button>
              <button
                type="button"
                onClick={() => openNewTab("Kurir Instant")}
                className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-[#1565F5] hover:bg-[#EEF4FF]/40"
              >
                <span className="text-[14px] font-bold text-[#111827]">Kurir Instant (Ongkir Rp 0)</span>
                <span className="mt-0.5 text-[12.5px] text-slate-500">Diantar motor sendiri kemasan dingin</span>
              </button>
              <Link
                href="/dashboard/cms"
                className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-[#1565F5]"
              >
                <span className="text-[14px] font-bold text-[#1E3A8A]">Cek Stok &amp; Studio Menu ↗</span>
                <span className="mt-0.5 text-[12.5px] text-slate-500">Buka editor menu &amp; stok freezer</span>
              </Link>
              <Link
                href="/dashboard/promo"
                className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-[#1565F5]"
              >
                <span className="text-[14px] font-bold text-[#1E3A8A]">Pusat Promo &amp; Voucher ↗</span>
                <span className="mt-0.5 text-[12.5px] text-slate-500">Atur diskon &amp; simulator harga (Super Admin)</span>
              </Link>
            </div>
          </div>
        )}
      </div>

      {toast && (
        <div
          role={toast.kind === "err" ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-[14px] font-medium ${
            toast.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* Workspace 2 Kolom: Kiri Katalog Menu & Varian | Kanan Keranjang Tab Aktif */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-[17px] font-bold text-[#111827]">Pilih Menu &amp; Varian Frozen Food</h2>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari menu atau varian…"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-[14px] text-[#111827] placeholder:text-slate-400 focus:border-[#1565F5] focus:outline-none sm:w-64"
            />
          </div>

          {loadingProducts ? (
            <p className="py-8 text-center text-[14px] text-slate-500">Memuat menu frozen food…</p>
          ) : filteredProducts.length === 0 ? (
            <p className="py-8 text-center text-[14px] text-slate-500">Menu tidak ditemukan.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredProducts.map((product) => {
                const activeVariants = (product.varianList || []).filter((v) => v.aktif);
                return (
                  <article
                    key={product.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4"
                  >
                    <div className="flex items-start gap-3">
                      {product.gambar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={getImageUrl(product.gambar)}
                          alt={product.namaBarang}
                          className="size-14 shrink-0 rounded-xl border border-slate-200 object-cover"
                        />
                      ) : (
                        <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-[20px]">
                          🥟
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[15px] font-bold text-[#111827]">{product.namaBarang}</h3>
                        <p className="text-[13px] font-semibold tabular-nums text-[#1565F5]">
                          {formatRp(product.hargaDefault)} / {product.satuan}
                        </p>
                      </div>
                    </div>

                    {activeVariants.length > 0 ? (
                      <div className="flex flex-col gap-2">
                        {activeVariants.map((variant) => {
                          const lowStock = variant.stok <= variant.stokMinimum;
                          return (
                            <div
                              key={variant.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-[13.5px] font-semibold text-[#111827]">
                                  {variant.namaVarian}
                                </p>
                                <p className="text-[12px] tabular-nums text-slate-500">
                                  {formatRp(variant.harga)} ·{" "}
                                  <span className={lowStock ? "font-bold text-amber-700" : "text-emerald-700"}>
                                    Stok {variant.stok}
                                  </span>
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={variant.stok <= 0}
                                onClick={() => addItemToTab(product, variant)}
                                className="inline-flex min-h-9 shrink-0 items-center rounded-lg bg-[#1E3A8A] px-3 text-[13px] font-semibold text-white transition hover:bg-[#1565F5] disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                {variant.stok <= 0 ? "Habis" : "+ Pilih"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addItemToTab(product)}
                        className="inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-[#1E3A8A] px-4 text-[13.5px] font-semibold text-white transition hover:bg-[#1565F5]"
                      >
                        + Tambah ke {activeTab?.label}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Panel Kanan: Keranjang & Simulasi Diskon Tab Aktif */}
        {activeTab && (
          <section className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-[17px] font-bold text-[#111827]">{activeTab.label}</h2>
                <p className="text-[13px] text-slate-500">Tersimpan otomatis saat pindah tab</p>
              </div>
              <span className="rounded-full bg-[#EEF4FF] px-3 py-1 text-[12px] font-bold text-[#1E3A8A]">
                {activeTab.kanal}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                Nama Pelanggan
                <input
                  type="text"
                  value={activeTab.namaPelanggan}
                  onChange={(e) => updateActiveTab((t) => ({ ...t, namaPelanggan: e.target.value }))}
                  placeholder="Mis. Kak Rani"
                  className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px] font-normal text-[#111827] focus:border-[#1565F5] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                Kanal Pesanan
                <select
                  value={activeTab.kanal}
                  onChange={(e) =>
                    updateActiveTab((t) => ({ ...t, kanal: e.target.value as HoldBillTab["kanal"] }))
                  }
                  className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px] font-normal text-[#111827] focus:border-[#1565F5] focus:outline-none"
                >
                  <option value="Order WA">Order WA</option>
                  <option value="Ambil di Toko">Ambil di Toko</option>
                  <option value="Kurir Instant">Kurir Instant</option>
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                Metode Bayar
                <select
                  value={activeTab.metodeBayar}
                  onChange={(e) =>
                    updateActiveTab((t) => ({
                      ...t,
                      metodeBayar: e.target.value as HoldBillTab["metodeBayar"],
                    }))
                  }
                  className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px] font-normal text-[#111827] focus:border-[#1565F5] focus:outline-none"
                >
                  <option value="Tunai">Tunai</option>
                  <option value="QRIS">QRIS</option>
                  <option value="Transfer Bank">Transfer Bank</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                Kode Voucher (Opsional)
                <input
                  type="text"
                  value={activeTab.voucherKode}
                  onChange={(e) =>
                    updateActiveTab((t) => ({ ...t, voucherKode: e.target.value.toUpperCase() }))
                  }
                  placeholder="Mis. HEMAT2K"
                  className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px] font-semibold uppercase text-[#111827] placeholder:font-normal placeholder:normal-case focus:border-[#1565F5] focus:outline-none"
                />
              </label>
            </div>

            {/* Toggle iOS Member */}
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5">
              <span className="text-[13.5px] font-semibold text-slate-700">
                Terapkan Diskon Member
              </span>
              <input
                type="checkbox"
                checked={activeTab.isMember}
                onChange={(e) => updateActiveTab((t) => ({ ...t, isMember: e.target.checked }))}
                className="size-5 accent-[#10B981]"
              />
            </label>

            {/* Daftar Item Keranjang */}
            <div className="flex flex-col gap-2">
              {activeTab.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center text-[14px] text-slate-500">
                  Belum ada item di tab ini. Klik <strong>+ Pilih</strong> pada menu di sebelah kiri.
                </div>
              ) : (
                activeTab.items.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-[#111827]">{item.nama}</p>
                      <p className="text-[12.5px] tabular-nums text-slate-500">
                        {formatRp(item.harga)} × {item.qty} ={" "}
                        <strong className="text-[#111827]">{formatRp(item.harga * item.qty)}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => changeQty(item.key, -1)}
                        className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-[16px] font-bold text-slate-700 hover:bg-slate-50"
                      >
                        −
                      </button>
                      <span className="w-7 text-center text-[14px] font-bold tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => changeQty(item.key, 1)}
                        className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-[16px] font-bold text-slate-700 hover:bg-slate-50"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
              Catatan Pesanan (Opsional)
              <input
                type="text"
                value={activeTab.catatan}
                onChange={(e) => updateActiveTab((t) => ({ ...t, catatan: e.target.value }))}
                placeholder="Mis. Tambah ice gel / diambil jam 5 sore"
                className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px] font-normal text-[#111827] focus:border-[#1565F5] focus:outline-none"
              />
            </label>

            {/* Ringkasan Harga + Guardrail Harga Minimum */}
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-[14px]">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Normal</span>
                <span className="font-semibold tabular-nums">{formatRp(rawSubtotal)}</span>
              </div>
              {simulation && simulation.diskonPromo > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Potongan Promo</span>
                  <span className="font-semibold tabular-nums">− {formatRp(simulation.diskonPromo)}</span>
                </div>
              )}
              {simulation && simulation.diskonVoucher > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Voucher ({simulation.voucherDipakai?.kode})</span>
                  <span className="font-semibold tabular-nums">− {formatRp(simulation.diskonVoucher)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Ongkir (Motor Sendiri / Ambil)</span>
                <span className="font-semibold text-emerald-700">Gratis (Rp 0)</span>
              </div>
              {simulation?.terkunciHargaMinimum && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] font-semibold text-amber-800">
                  Guardrail aktif: diskon otomatis dibatasi agar tidak di bawah total harga minimum ({formatRp(simulation.totalHargaMinimum)}).
                </p>
              )}
              {simulation?.alasanVoucherDitolak && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] font-medium text-red-700">
                  {simulation.alasanVoucherDitolak}
                </p>
              )}
              <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-[17px] font-extrabold text-[#111827]">
                <span>Total Bayar {simulating ? "…" : ""}</span>
                <span className="tabular-nums text-[#1E3A8A]">{formatRp(displayTotal)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting || activeTab.items.length === 0}
              onClick={() => void handleCheckoutPos()}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#1565F5] px-5 text-[15px] font-bold text-white shadow-sm transition hover:bg-[#0B57D0] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Menyimpan Transaksi…" : `Simpan & Catat Transaksi (${formatRp(displayTotal)})`}
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
