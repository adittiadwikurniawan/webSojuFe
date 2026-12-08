"use client";

import { useRef, useState } from "react";
import { api, getImageUrl, type HeroBannerSlideItem } from "@/lib/api";
import { humanizeApiError } from "@/lib/errorHumanizer";
import { ChevronDown, ChevronUp, Plus, Trash2, Upload } from "@/components/ui/Icons";
import { StateBanner } from "@/components/feedback/StateBanner";

const MAX_BANNERS = 8;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

interface HeroBannersCardProps {
  initialSlides: HeroBannerSlideItem[];
  onSaved: (slides: HeroBannerSlideItem[]) => void;
}

function readFileAsDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Gagal membaca berkas gambar."));
    };
    reader.onerror = () => reject(new Error("Gagal membaca berkas gambar."));
    reader.readAsDataURL(file);
  });
}

export function HeroBannersCard({ initialSlides, onSaved }: HeroBannersCardProps) {
  const [slides, setSlides] = useState<HeroBannerSlideItem[]>(initialSlides);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setError("");
    setOkMsg("");

    const remaining = MAX_BANNERS - slides.length;
    if (remaining <= 0) {
      setError(`Maksimal ${MAX_BANNERS} foto banner slider yang dapat ditambahkan.`);
      return;
    }

    const selected = files.slice(0, remaining);
    setUploading(true);
    try {
      const uploadedSlides: HeroBannerSlideItem[] = [];
      for (const file of selected) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
          throw new Error(`Format "${file.name}" tidak didukung. Gunakan PNG, JPG, atau WebP.`);
        }
        if (file.size > MAX_FILE_BYTES) {
          throw new Error(`Ukuran "${file.name}" melebihi batas maksimal 5 MB.`);
        }
        const dataUri = await readFileAsDataUri(file);
        const res = await api.cms.uploadBannerImage(dataUri);
        if (!res.success || !res.data?.url) {
          throw new Error("Upload foto banner ke server gagal.");
        }
        uploadedSlides.push({
          id: `banner-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          imageUrl: res.data.url,
          judul: "",
          subJudul: "",
          ctaLabel: "Lihat Menu",
          ctaUrl: "/customer/menu",
          aktif: true,
        });
      }
      setSlides((prev) => [...prev, ...uploadedSlides]);
      setOkMsg(
        `${uploadedSlides.length} foto berhasil diunggah ke Cloudflare R2. Klik "Simpan Banner Slider" agar tampil di Beranda Customer.`
      );
    } catch (err: unknown) {
      setError(humanizeApiError(err, "Gagal mengunggah foto banner."));
    } finally {
      setUploading(false);
    }
  };

  const updateSlide = (id: string, patch: Partial<HeroBannerSlideItem>) => {
    setOkMsg("");
    setSlides((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const moveSlide = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= slides.length) return;
    setOkMsg("");
    setSlides((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeSlide = (id: string) => {
    setOkMsg("");
    setSlides((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setOkMsg("");
    try {
      await api.cms.updateContent("hero_banners", {
        judul: "Banner Slider Beranda",
        subJudul: "Foto slider promosi beranda customer",
        konten: JSON.stringify(slides),
        aktif: true,
      });
      onSaved(slides);
      setOkMsg("Banner Slider berhasil disimpan dan langsung aktif di Web & Mobile.");
    } catch (err: unknown) {
      setError(humanizeApiError(err, "Gagal menyimpan konfigurasi Banner Slider."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF4FF] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A]">
            Slider Beranda Customer (Web &amp; Mobile)
          </span>
          <h2 className="mt-2 text-[17px] font-extrabold text-ink">
            Foto Banner Slider Kustom ({slides.length}/{MAX_BANNERS})
          </h2>
          <p className="mt-1 text-[13px] text-slate-500">
            Unggah foto poster/promo tambahan ke Cloudflare R2. Foto aktif otomatis digabungkan dengan
            Banner Utama CMS &amp; Flash Sale di Carousel Beranda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading || slides.length >= MAX_BANNERS}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#DAE2FD] bg-[#F5F8FF] px-4 text-[13px] font-bold text-[#1E3A8A] transition hover:bg-[#EAF0FF] disabled:opacity-50"
          >
            {uploading ? (
              <Upload className="h-4 w-4 animate-bounce" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            {uploading ? "Mengunggah…" : "Tambah Foto"}
          </button>
          <button
            type="button"
            disabled={saving || uploading}
            onClick={() => void handleSave()}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#1565F5] px-4 text-[13px] font-bold text-white shadow-xs transition hover:bg-[#0B57D0] disabled:opacity-50"
          >
            {saving ? "Menyimpan…" : "Simpan Banner Slider"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <StateBanner title="Kendala Banner Slider">{error}</StateBanner>
        </div>
      )}

      {okMsg && (
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] font-semibold text-emerald-800">
          {okMsg}
        </div>
      )}

      {slides.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-[#FAFBFD] px-5 py-8 text-center">
          <p className="text-[14px] font-semibold text-slate-700">
            Belum ada foto banner slider tambahan.
          </p>
          <p className="mt-1 text-[12.5px] text-slate-500">
            Klik <strong>Tambah Foto</strong> (rasio 16:9 atau 4:3, PNG/JPG/WebP maks 5 MB) agar
            pelanggan bisa geser beberapa banner promosi di beranda.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {slides.map((slide, index) => (
            <div
              key={slide.id}
              className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-[#FAFBFD] p-4 sm:flex-row sm:items-start"
            >
              <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-44">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getImageUrl(slide.imageUrl)}
                  alt={slide.judul || `Banner ${index + 1}`}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[10.5px] font-bold text-white">
                  Slide #{index + 1}
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-2.5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    value={slide.judul || ""}
                    onChange={(e) => updateSlide(slide.id, { judul: e.target.value })}
                    placeholder="Judul singkat (opsional)"
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-[13px] outline-none focus:border-[#1565F5]"
                  />
                  <input
                    type="text"
                    value={slide.subJudul || ""}
                    onChange={(e) => updateSlide(slide.id, { subJudul: e.target.value })}
                    placeholder="Keterangan singkat (opsional)"
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-[13px] outline-none focus:border-[#1565F5]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={slide.aktif}
                      onChange={(e) => updateSlide(slide.id, { aktif: e.target.checked })}
                      className="size-4 accent-[#1565F5]"
                    />
                    Tampilkan di Beranda
                  </label>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveSlide(index, -1)}
                      aria-label="Geser ke atas"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={index === slides.length - 1}
                      onClick={() => moveSlide(index, 1)}
                      aria-label="Geser ke bawah"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSlide(slide.id)}
                      aria-label="Hapus banner"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-[12px] font-semibold text-red-700 transition hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
