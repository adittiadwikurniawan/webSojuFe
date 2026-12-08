"use client";

import { useEffect, useState } from "react";
import { api, getImageUrl, type ProductVariantItem } from "@/lib/api";
import { humanizeApiError } from "@/lib/errorHumanizer";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { FieldErrorCard } from "@/components/ui/FieldErrorCard";
import { MAX_RUPIAH_VALUE, RupiahInput } from "@/components/ui/RupiahInput";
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
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [okMessage, setOkMessage] = useState("");
  const [errMessage, setErrMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Form varian
  const [namaVarian, setNamaVarian] = useState("");
  const [harga, setHarga] = useState(25000);
  const [hargaMinimum, setHargaMinimum] = useState(0);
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
    } catch (err) {
      setErrMessage(humanizeApiError(err, "Gagal memuat daftar varian menu."));
    } finally {
      setLoading(false);
    }
  };

  const selectVariant = (v: ProductVariantItem) => {
    setSelectedId(v.id);
    setNamaVarian(v.namaVarian);
    setHarga(Number(v.harga) || 0);
    setHargaMinimum(Number(v.hargaMinimum) || 0);
    setAktif(v.aktif);
    setOkMessage("");
    setErrMessage("");
    setFieldErrors({});
  };

  const startNewVariant = (basePrice: number) => {
    const startHarga = basePrice > 0 ? basePrice : 25000;
    setSelectedId("new");
    setNamaVarian("");
    setHarga(startHarga);
    setHargaMinimum(Math.round(startHarga * 0.8));
    setAktif(true);
    setOkMessage("");
    setErrMessage("");
    setFieldErrors({});
  };

  useEffect(() => {
    if (!product) return;
    void loadVariants(product.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  if (!product) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!namaVarian.trim()) {
      errs.namaVarian = "Nama varian wajib diisi.";
    }
    if (isSuperAdmin) {
      if (harga <= 0 || harga > MAX_RUPIAH_VALUE) {
        errs.harga = "Harga jual harus antara Rp 1 hingga Rp 999.999.999.";
      }
      if (hargaMinimum < 0 || hargaMinimum > harga) {
        errs.hargaMinimum = "Batas harga terendah tidak boleh lebih besar dari harga jual.";
      }
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setErrMessage("");
      return;
    }

    setSaving(true);
    setOkMessage("");
    setErrMessage("");
    setFieldErrors({});
    try {
      if (selectedId === "new") {
        const res = await api.productVariants.create(product.id, {
          namaVarian: namaVarian.trim(),
          harga,
          hargaMinimum,
          aktif,
        });
        setOkMessage(`Varian "${res.data.namaVarian}" berhasil ditambahkan.`);
        await loadVariants(product.id);
        onUpdated();
      } else if (typeof selectedId === "number") {
        const payload: Partial<ProductVariantItem> = {
          namaVarian: namaVarian.trim(),
          aktif,
        };
        if (isSuperAdmin) {
          payload.harga = harga;
          payload.hargaMinimum = hargaMinimum;
        }
        await api.productVariants.update(product.id, selectedId, payload);
        setOkMessage("Perubahan varian berhasil disimpan.");
        await loadVariants(product.id);
        onUpdated();
      }
    } catch (err: unknown) {
      setErrMessage(humanizeApiError(err, "Gagal menyimpan perubahan varian."));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVariant = async () => {
    if (typeof selectedId !== "number" || !isSuperAdmin) return;
    if (!window.confirm(`Hapus varian "${namaVarian}"?`)) return;
    try {
      await api.productVariants.delete(product.id, selectedId);
      setOkMessage("Varian dihapus.");
      await loadVariants(product.id);
      onUpdated();
    } catch (err) {
      setErrMessage(humanizeApiError(err, "Gagal menghapus varian."));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-[880px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Studio Header */}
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
                Studio Menu · Varian, Harga &amp; Ketersediaan
              </p>
              <h2 className="text-[19px] font-bold text-[#111827]">{product.namaBarang}</h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Studio Menu"
            className="inline-flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[18px] font-bold text-slate-600 hover:bg-slate-100"
          >
            ×
          </button>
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
                          v.aktif
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {v.aktif ? "Tersedia" : "Habis"}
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

          {/* Kanan: Editor Varian */}
          <div className="p-5 md:col-span-8">
            {okMessage && (
              <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13.5px] font-medium text-emerald-800">
                {okMessage}
              </div>
            )}
            <FormErrorCard
              title="Varian belum tersimpan"
              message={errMessage}
              onDismiss={() => setErrMessage("")}
              className="mb-4"
            />

            {selectedId === null ? (
              <p className="py-8 text-center text-[14px] text-slate-500">
                Pilih varian di sebelah kiri untuk memperbarui status ketersediaan.
              </p>
            ) : (
              <form onSubmit={handleSave} noValidate className="flex flex-col gap-4">
                <h3 className="text-[16px] font-bold text-[#111827]">
                  {selectedId === "new" ? "Tambah Varian Baru" : `Edit Varian: ${namaVarian}`}
                </h3>

                <div>
                  <label className="mb-1 block text-[13.5px] font-semibold text-slate-700">
                    Nama Varian
                  </label>
                  <input
                    value={namaVarian}
                    onChange={(e) => {
                      setNamaVarian(e.target.value);
                      setFieldErrors((p) => ({ ...p, namaVarian: "" }));
                    }}
                    placeholder="Mis. Original / Keju / Pedas"
                    className={`h-11 w-full rounded-xl border bg-white px-3.5 text-[14.5px] text-[#111827] focus:outline-none ${
                      fieldErrors.namaVarian
                        ? "border-red-300"
                        : "border-slate-200 focus:border-[#1565F5]"
                    }`}
                  />
                  <FieldErrorCard message={fieldErrors.namaVarian} />
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[13.5px] font-semibold text-slate-700">
                      Harga Jual
                    </label>
                    <RupiahInput
                      value={harga}
                      disabled={!isSuperAdmin}
                      onValueChange={(val) => {
                        setHarga(val);
                        setFieldErrors((p) => ({ ...p, harga: "" }));
                      }}
                      placeholder="25.000"
                      error={fieldErrors.harga}
                    />
                    {!isSuperAdmin && (
                      <p className="mt-1 text-[12px] text-amber-700">
                        Hanya Super Admin yang dapat mengubah harga.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-[13.5px] font-semibold text-slate-700">
                      Batas Harga Terendah (Anti-Rugi)
                    </label>
                    <RupiahInput
                      value={hargaMinimum}
                      disabled={!isSuperAdmin}
                      onValueChange={(val) => {
                        setHargaMinimum(val);
                        setFieldErrors((p) => ({ ...p, hargaMinimum: "" }));
                      }}
                      placeholder="0 (tanpa batas)"
                      error={fieldErrors.hargaMinimum}
                    />
                    <p className="mt-1 text-[11.5px] text-slate-500">
                      Isi Rp 0 jika diskon &amp; voucher persen boleh bebas tanpa batas minimum.
                    </p>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-[13.5px] font-semibold text-slate-700">
                  <div>
                    <span className="block">Status Ketersediaan di Katalog</span>
                    <span className="text-xs font-normal text-slate-500">
                      {aktif
                        ? "Tersedia — Pembeli dapat memilih varian ini"
                        : "Habis — Disembunyikan sementara dari katalog pembeli"}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={aktif}
                    onChange={(e) => setAktif(e.target.checked)}
                    className="size-5 accent-[#10B981]"
                  />
                </label>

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
                    {saving ? "Menyimpan…" : "Simpan Varian"}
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
