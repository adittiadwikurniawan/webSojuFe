"use client";

import { useEffect, useState } from "react";
import { api, getImageUrl, type ProductVariantItem } from "@/lib/api";
import type { Product } from "./types";

interface MenuStudioDrawerProps {
  product: Product | null;
  isSuperAdmin: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

function formatRp(n: number): string {
  return `Rp ${Math.round(Number(n) || 0).toLocaleString("id-ID")}`;
}

export function MenuStudioDrawer({
  product,
  isSuperAdmin,
  onClose,
  onUpdated,
}: MenuStudioDrawerProps) {
  const [variants, setVariants] = useState<ProductVariantItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | "new" | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Form varian
  const [namaVarian, setNamaVarian] = useState("");
  const [harga, setHarga] = useState("");
  const [hargaMinimum, setHargaMinimum] = useState("");
  const [stok, setStok] = useState("20");
  const [stokMinimum, setStokMinimum] = useState("5");
  const [beratGram, setBeratGram] = useState("");
  const [expiredPada, setExpiredPada] = useState("");
  const [aktif, setAktif] = useState(true);

  const loadVariants = async (productId: number) => {
    setLoading(true);
    try {
      const res = await api.productVariants.getByProduct(productId);
      const list = res.data || [];
      setVariants(list);
      if (list.length > 0) {
        selectVariant(list[0]);
      } else if (isSuperAdmin) {
        startNewVariant(Number(product?.hargaDefault) || 0);
      } else {
        setSelectedId(null);
      }
    } catch {
      setFeedback({ kind: "err", text: "Gagal memuat daftar varian produk." });
    } finally {
      setLoading(false);
    }
  };

  const selectVariant = (v: ProductVariantItem) => {
    setSelectedId(v.id);
    setNamaVarian(v.namaVarian);
    setHarga(String(v.harga));
    setHargaMinimum(String(v.hargaMinimum));
    setStok(String(v.stok));
    setStokMinimum(String(v.stokMinimum));
    setBeratGram(v.beratGram ? String(v.beratGram) : "");
    setExpiredPada(v.expiredPada ? v.expiredPada.slice(0, 10) : "");
    setAktif(v.aktif);
    setFeedback(null);
  };

  const startNewVariant = (basePrice: number) => {
    setSelectedId("new");
    setNamaVarian("");
    setHarga(String(basePrice || 25000));
    setHargaMinimum(String(Math.round((basePrice || 25000) * 0.8)));
    setStok("20");
    setStokMinimum("5");
    setBeratGram("500");
    setExpiredPada("");
    setAktif(true);
    setFeedback(null);
  };

  useEffect(() => {
    if (!product) return;
    void loadVariants(product.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  if (!product) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      if (selectedId === "new") {
        const res = await api.productVariants.create(product.id, {
          namaVarian: namaVarian.trim(),
          harga: Number(harga),
          hargaMinimum: Number(hargaMinimum),
          stok: Math.max(0, Number(stok) || 0),
          stokMinimum: Math.max(0, Number(stokMinimum) || 5),
          beratGram: beratGram ? Number(beratGram) : null,
          expiredPada: expiredPada ? new Date(`${expiredPada}T00:00:00`).toISOString() : null,
          aktif,
        });
        setFeedback({ kind: "ok", text: `Varian "${res.data.namaVarian}" berhasil ditambahkan.` });
        await loadVariants(product.id);
        onUpdated();
      } else if (typeof selectedId === "number") {
        const payload: Partial<ProductVariantItem> = {
          namaVarian: namaVarian.trim(),
          stok: Math.max(0, Number(stok) || 0),
          stokMinimum: Math.max(0, Number(stokMinimum) || 5),
          beratGram: beratGram ? Number(beratGram) : null,
          expiredPada: expiredPada ? new Date(`${expiredPada}T00:00:00`).toISOString() : null,
          aktif,
        };
        if (isSuperAdmin) {
          payload.harga = Number(harga);
          payload.hargaMinimum = Number(hargaMinimum);
        }
        await api.productVariants.update(product.id, selectedId, payload);
        setFeedback({ kind: "ok", text: "Perubahan varian & stok berhasil disimpan." });
        await loadVariants(product.id);
        onUpdated();
      }
    } catch (err: unknown) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal menyimpan perubahan varian.",
      });
    } finally {
      setSaving(false);
    }
  };

  const quickAdjustStock = async (delta: number) => {
    if (typeof selectedId !== "number") return;
    try {
      const res = await api.productVariants.adjustStock(product.id, selectedId, { delta });
      setStok(String(res.data.stok));
      setVariants((prev) => prev.map((v) => (v.id === selectedId ? res.data : v)));
      setFeedback({ kind: "ok", text: `Stok diperbarui menjadi ${res.data.stok}.` });
      onUpdated();
    } catch {
      setFeedback({ kind: "err", text: "Gagal menyesuaikan stok." });
    }
  };

  const handleDeleteVariant = async () => {
    if (typeof selectedId !== "number" || !isSuperAdmin) return;
    if (!window.confirm(`Hapus varian "${namaVarian}"?`)) return;
    try {
      await api.productVariants.delete(product.id, selectedId);
      setFeedback({ kind: "ok", text: "Varian dihapus." });
      await loadVariants(product.id);
      onUpdated();
    } catch {
      setFeedback({ kind: "err", text: "Gagal menghapus varian." });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-[960px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Studio Header + Cover Thumbnail */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#F8FAFC] px-6 py-4">
          <div className="flex items-center gap-3.5">
            {product.gambar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={getImageUrl(product.gambar)}
                alt={product.namaBarang}
                className="size-13 rounded-2xl border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex size-13 items-center justify-center rounded-2xl border border-slate-200 bg-white text-[22px]">
                🥟
              </div>
            )}
            <div>
              <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#1565F5]">
                Studio Menu · Varian, Harga Minimum &amp; Stok Freezer
              </p>
              <h2 className="text-[19px] font-bold text-[#111827]">{product.namaBarang}</h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-3.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              {settingsOpen ? "Sembunyikan Pengaturan" : "Panel Pengaturan"}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Studio Menu"
              className="inline-flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[18px] font-bold text-slate-600 hover:bg-slate-100"
            >
              ×
            </button>
          </div>
        </div>

        {/* Split-View Builder */}
        <div className="grid flex-1 overflow-y-auto md:grid-cols-12">
          {/* Kiri: Daftar Varian */}
          <div className="flex flex-col gap-2.5 border-b border-slate-200 bg-[#F8FAFC] p-4 md:col-span-4 md:border-b-0 md:border-r">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-bold uppercase tracking-wide text-slate-500">
                Daftar Varian ({variants.length})
              </span>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => startNewVariant(Number(product.hargaDefault) || 0)}
                  className="inline-flex min-h-8 items-center rounded-lg bg-[#1565F5] px-2.5 text-[12px] font-semibold text-white hover:bg-[#0B57D0]"
                >
                  + Varian
                </button>
              )}
            </div>

            {loading ? (
              <p className="py-6 text-center text-[13.5px] text-slate-500">Memuat varian…</p>
            ) : variants.length === 0 ? (
              <p className="py-6 text-center text-[13.5px] text-slate-500">
                Belum ada varian terdaftar.
              </p>
            ) : (
              variants.map((v) => {
                const isSelected = selectedId === v.id;
                const low = v.stok <= v.stokMinimum;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => selectVariant(v)}
                    className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? "border-[#1565F5] bg-[#EEF4FF]"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate text-[14px] font-bold text-[#111827]">
                        {v.namaVarian}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          low ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        Stok {v.stok}
                      </span>
                    </div>
                    <span className="text-[12.5px] tabular-nums text-slate-600">
                      Jual {formatRp(v.harga)} · Min {formatRp(v.hargaMinimum)}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Kanan: Form Editor Ramah 50+ (Border Jelas + Toggle iOS) */}
          <div className="p-5 md:col-span-8">
            {feedback && (
              <div
                className={`mb-4 rounded-xl border px-4 py-3 text-[13.5px] font-medium ${
                  feedback.kind === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {feedback.text}
              </div>
            )}

            {selectedId === null ? (
              <p className="py-8 text-center text-[14px] text-slate-500">
                Pilih varian di sebelah kiri untuk melihat atau memperbarui stok.
              </p>
            ) : (
              <form onSubmit={handleSave} className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[16px] font-bold text-[#111827]">
                    {selectedId === "new" ? "Tambah Varian Baru" : `Edit Varian: ${namaVarian}`}
                  </h3>
                  {typeof selectedId === "number" && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void quickAdjustStock(-1)}
                        className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-2.5 text-[13px] font-bold text-slate-700 hover:bg-slate-50"
                      >
                        −1
                      </button>
                      <button
                        type="button"
                        onClick={() => void quickAdjustStock(1)}
                        className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-2.5 text-[13px] font-bold text-slate-700 hover:bg-slate-50"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => void quickAdjustStock(10)}
                        className="inline-flex h-9 items-center rounded-lg border border-[#1565F5] bg-[#EEF4FF] px-2.5 text-[13px] font-bold text-[#1E3A8A]"
                      >
                        +10 Stok
                      </button>
                    </div>
                  )}
                </div>

                <label className="flex flex-col gap-1 text-[13.5px] font-semibold text-slate-700">
                  Nama Varian
                  <input
                    required
                    value={namaVarian}
                    onChange={(e) => setNamaVarian(e.target.value)}
                    placeholder="Mis. Original 500gr / Keju / Pedas"
                    className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-[14.5px] text-[#111827] focus:border-[#1565F5] focus:outline-none"
                  />
                </label>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-[13.5px] font-semibold text-slate-700">
                    Harga Jual (Rp)
                    <input
                      type="number"
                      required
                      min={0}
                      disabled={!isSuperAdmin}
                      value={harga}
                      onChange={(e) => setHarga(e.target.value)}
                      className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-[14.5px] tabular-nums disabled:bg-slate-100 disabled:text-slate-500"
                    />
                    {!isSuperAdmin && (
                      <span className="text-[12px] font-normal text-amber-700">
                        Harga dikunci — hanya Super Admin yang boleh mengubah.
                      </span>
                    )}
                  </label>

                  <label className="flex flex-col gap-1 text-[13.5px] font-semibold text-slate-700">
                    Harga Minimum / Guardrail Promo (Rp)
                    <input
                      type="number"
                      required
                      min={0}
                      disabled={!isSuperAdmin}
                      value={hargaMinimum}
                      onChange={(e) => setHargaMinimum(e.target.value)}
                      className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-[14.5px] tabular-nums disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </label>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-3">
                  <label className="flex flex-col gap-1 text-[13.5px] font-semibold text-slate-700">
                    Stok Freezer Saat Ini
                    <input
                      type="number"
                      min={0}
                      value={stok}
                      onChange={(e) => setStok(e.target.value)}
                      className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-[14.5px] tabular-nums"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-[13.5px] font-semibold text-slate-700">
                    Batas Peringatan Menipis
                    <input
                      type="number"
                      min={0}
                      value={stokMinimum}
                      onChange={(e) => setStokMinimum(e.target.value)}
                      className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-[14.5px] tabular-nums"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-[13.5px] font-semibold text-slate-700">
                    Tanggal Expired Terdekat
                    <input
                      type="date"
                      value={expiredPada}
                      onChange={(e) => setExpiredPada(e.target.value)}
                      className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px]"
                    />
                  </label>
                </div>

                {settingsOpen && (
                  <div className="grid gap-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                      Berat Kemasan (gram)
                      <input
                        type="number"
                        min={0}
                        value={beratGram}
                        onChange={(e) => setBeratGram(e.target.value)}
                        placeholder="500"
                        className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-[14px]"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[13.5px] font-semibold text-slate-700">
                      <span>Varian Aktif di Katalog</span>
                      <input
                        type="checkbox"
                        checked={aktif}
                        onChange={(e) => setAktif(e.target.checked)}
                        className="size-5 accent-[#10B981]"
                      />
                    </label>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  {typeof selectedId === "number" && isSuperAdmin ? (
                    <button
                      type="button"
                      onClick={() => void handleDeleteVariant()}
                      className="inline-flex h-11 items-center rounded-xl border border-red-200 bg-red-50 px-4 text-[13.5px] font-semibold text-red-700 hover:bg-red-100"
                    >
                      Hapus Varian
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-11 items-center rounded-xl bg-[#1565F5] px-6 text-[14.5px] font-bold text-white hover:bg-[#0B57D0] disabled:opacity-50"
                  >
                    {saving ? "Menyimpan…" : "Simpan Varian & Stok"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
