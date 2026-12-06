"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useToast } from "@/components/feedback/ToastProvider";

const money = (value: unknown) =>
  `Rp ${Math.round(Number(value || 0)).toLocaleString("id-ID")}`;

const QUICK_TAGS = ["VIP", "Reseller", "Katering", "Langganan", "Suka Pedas"];

function normalizeWaPhone(raw?: string | null): string {
  const digits = String(raw || "").replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

interface CustomerDetailDrawerProps {
  customer: any | null;
  isSuperAdmin: boolean;
  onClose: () => void;
  onUpdated: () => void;
  onToggleStatus: (customer: any) => void;
}

export function CustomerDetailDrawer({
  customer,
  isSuperAdmin,
  onClose,
  onUpdated,
  onToggleStatus,
}: CustomerDetailDrawerProps) {
  const toast = useToast();
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [catatanCrm, setCatatanCrm] = useState("");
  const [savingCrm, setSavingCrm] = useState(false);

  useEffect(() => {
    if (!customer) return;
    setTags(Array.isArray(customer.tags) ? customer.tags : []);
    setCatatanCrm(typeof customer.catatanCrm === "string" ? customer.catatanCrm : "");
    setTagInput("");
  }, [customer]);

  if (!customer) return null;

  const favMenu =
    Array.isArray(customer.menuFavorit) && customer.menuFavorit.length > 0
      ? customer.menuFavorit[0]
      : "menu Frozen Food SOJU";
  const waPhone = normalizeWaPhone(customer.noTelepon);

  const openWaTemplate = (template: "kangen" | "stok" | "vip") => {
    if (!waPhone) {
      toast.error("Nomor WhatsApp pelanggan belum tersedia.");
      return;
    }
    const text =
      template === "kangen"
        ? `Halo Kak ${customer.nama}, salam hangat dari SOJU FnB! Sudah lama tidak pesan ${favMenu} nih. Hari ini stok freezer kami baru masuk segar lho, mau pesan lagi kak?`
        : template === "stok"
          ? `Halo Kak ${customer.nama}! Info dari SOJU FnB, stok ${favMenu} & aneka frozen food favorit baru ready hari ini (gratis ongkir sekitar). Boleh kabari kalau mau dipesankan ya kak!`
          : `Halo Kak ${customer.nama}, terima kasih sudah menjadi pelanggan setia SOJU FnB! Kami ada penawaran spesial untuk pesanan ${favMenu} berikutnya. Kabari kami kapan pun siap order ya kak!`;
    window.open(
      `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const addTag = (raw: string) => {
    const clean = raw.trim().slice(0, 30);
    if (!clean) return;
    if (tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setTagInput("");
      return;
    }
    if (tags.length >= 10) {
      toast.error("Maksimal 10 tag per pelanggan.");
      return;
    }
    setTags((prev) => [...prev, clean]);
    setTagInput("");
  };

  const removeTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
  };

  const handleSaveCrm = async () => {
    setSavingCrm(true);
    try {
      await api.customersAdmin.updateCrm(customer.id, {
        catatanCrm,
        tags,
      });
      toast.success("Catatan & tag pelanggan tersimpan");
      onUpdated();
    } catch (err) {
      toast.error("Gagal menyimpan catatan pelanggan", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setSavingCrm(false);
    }
  };

  const levelBadgeClass =
    customer.levelMember === "Gold"
      ? "bg-amber-100 text-amber-900 border-amber-200"
      : customer.levelMember === "Silver"
        ? "bg-slate-100 text-slate-800 border-slate-300"
        : "bg-orange-50 text-orange-800 border-orange-200";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-[560px] flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[20px] font-bold text-[#111827]">{customer.nama}</h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${levelBadgeClass}`}
              >
                {customer.levelMember || "Bronze"}
              </span>
              {customer.segmenLabel && (
                <span className="rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-xs font-bold text-[#1E3A8A]">
                  {customer.segmenLabel}
                </span>
              )}
            </div>
            <p className="mt-1 text-[13.5px] text-slate-600">
              {customer.email} · {customer.noTelepon || "-"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail pelanggan"
            className="inline-flex size-10 items-center justify-center rounded-xl border border-slate-200 text-lg font-bold text-slate-600 hover:bg-slate-50"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Ringkasan 360° */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3">
              <p className="text-[11.5px] font-semibold text-slate-500">Total Belanja</p>
              <p className="mt-1 text-[15px] font-extrabold tabular-nums text-[#1E3A8A]">
                {money(customer.totalBelanja)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3">
              <p className="text-[11.5px] font-semibold text-slate-500">Rata-Rata Order</p>
              <p className="mt-1 text-[15px] font-extrabold tabular-nums text-[#111827]">
                {money(customer.rataRataOrder)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3">
              <p className="text-[11.5px] font-semibold text-slate-500">Pesanan Selesai</p>
              <p className="mt-1 text-[15px] font-extrabold tabular-nums text-[#111827]">
                {customer.totalPesananSelesai ?? customer._count?.pesanan ?? 0}×
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3">
              <p className="text-[11.5px] font-semibold text-slate-500">Estimasi Poin</p>
              <p className="mt-1 text-[15px] font-extrabold tabular-nums text-emerald-700">
                {customer.poinEstimasi ?? 0} pt
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-[13.5px]">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Menu Favorit &amp; Alamat
            </p>
            <p className="mt-1.5 font-semibold text-[#111827]">
              Favorit:{" "}
              <span className="text-[#1565F5]">
                {Array.isArray(customer.menuFavorit) && customer.menuFavorit.length > 0
                  ? customer.menuFavorit.join(", ")
                  : "Belum ada riwayat menu"}
              </span>
            </p>
            <p className="mt-1 text-slate-600">{customer.alamat || "Alamat belum diisi"}</p>
          </div>

          {/* Follow-Up WhatsApp 1-Klik */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <p className="text-[13px] font-bold text-emerald-900">
              Follow-Up WhatsApp 1-Klik
            </p>
            <p className="mt-0.5 text-[12.5px] text-emerald-800">
              Otomatis mengisi nama pelanggan dan menu favorit ({favMenu}).
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openWaTemplate("kangen")}
                className="min-h-10 rounded-xl bg-emerald-600 px-3.5 text-[13px] font-bold text-white transition hover:bg-emerald-700"
              >
                Sapa Kangen Order
              </button>
              <button
                type="button"
                onClick={() => openWaTemplate("stok")}
                className="min-h-10 rounded-xl border border-emerald-600 bg-white px-3.5 text-[13px] font-bold text-emerald-700 transition hover:bg-emerald-50"
              >
                Info Stok Baru
              </button>
              <button
                type="button"
                onClick={() => openWaTemplate("vip")}
                className="min-h-10 rounded-xl border border-emerald-600 bg-white px-3.5 text-[13px] font-bold text-emerald-700 transition hover:bg-emerald-50"
              >
                Apresiasi Pelanggan Setia
              </button>
            </div>
          </div>

          {/* Editor Tag & Catatan Internal */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-[14px] font-bold text-[#111827]">
              Tag &amp; Catatan Internal Tim
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {tags.length === 0 ? (
                <span className="text-xs text-slate-400">Belum ada tag khusus.</span>
              ) : (
                tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF4FF] px-3 py-1 text-xs font-bold text-[#1E3A8A]"
                  >
                    {t}
                    <button
                      type="button"
                      onClick={() => removeTag(t)}
                      className="text-slate-500 hover:text-red-600"
                      aria-label={`Hapus tag ${t}`}
                    >
                      ×
                    </button>
                  </span>
                ))
              )}
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTag(tagInput);
                  }
                }}
                placeholder="Tambah tag (mis. Reseller, Katering)"
                className="h-11 flex-1 rounded-xl border border-slate-300 px-3 text-[14px]"
              />
              <button
                type="button"
                onClick={() => addTag(tagInput)}
                className="min-h-11 rounded-xl border border-[#1E3A8A] px-4 text-[13.5px] font-bold text-[#1E3A8A] hover:bg-[#EEF4FF]"
              >
                + Tag
              </button>
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_TAGS.filter((qt) => !tags.includes(qt)).map((qt) => (
                <button
                  key={qt}
                  type="button"
                  onClick={() => addTag(qt)}
                  className="rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-[#1565F5] hover:text-[#1565F5]"
                >
                  + {qt}
                </button>
              ))}
            </div>

            <label className="mt-4 block text-[13px] font-semibold text-slate-700">
              Catatan Dapur / Layanan
              <textarea
                rows={3}
                value={catatanCrm}
                onChange={(e) => setCatatanCrm(e.target.value)}
                placeholder="Contoh: Biasa minta kirim sore hari, suka varian original tidak pedas..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-[14px] text-[#111827] outline-none focus:border-[#1E3A8A]"
              />
            </label>

            <button
              type="button"
              disabled={savingCrm}
              onClick={() => void handleSaveCrm()}
              className="mt-3 min-h-11 w-full rounded-xl bg-[#1E3A8A] px-4 text-[14px] font-bold text-white transition hover:bg-[#1565F5] disabled:opacity-50"
            >
              {savingCrm ? "Menyimpan…" : "Simpan Tag & Catatan"}
            </button>
          </div>

          {/* Riwayat Komplain Pelanggan */}
          {Array.isArray(customer.komplain) && customer.komplain.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[14px] font-bold text-[#111827]">
                Riwayat Komplain ({customer.komplain.length})
              </p>
              <div className="mt-2.5 space-y-2">
                {customer.komplain.map((k: any) => (
                  <div
                    key={k.id}
                    className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3 text-[13px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#1E3A8A]">{k.kode}</span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                        {k.status}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-[#111827]">{k.judul}</p>
                    <p className="mt-0.5 text-slate-600">{k.deskripsi}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Riwayat Pesanan */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-[14px] font-bold text-[#111827]">
              Riwayat Pesanan ({Array.isArray(customer.pesanan) ? customer.pesanan.length : 0})
            </p>
            {!Array.isArray(customer.pesanan) || customer.pesanan.length === 0 ? (
              <p className="mt-2 text-[13.5px] text-slate-500">Belum ada pesanan tercatat.</p>
            ) : (
              <div className="mt-2.5 divide-y divide-slate-100">
                {customer.pesanan.slice(0, 10).map((order: any) => (
                  <div key={order.id} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                    <div>
                      <p className="font-mono font-bold text-[#111827]">{order.kode}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(order.dibuatPada).toLocaleDateString("id-ID")} · {order.status}
                      </p>
                    </div>
                    <strong className="tabular-nums text-[#1E3A8A]">{money(order.total)}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        {isSuperAdmin && (
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-6 py-4">
            <span className="text-[13px] text-slate-600">
              Status Akun:{" "}
              <strong className={customer.aktif ? "text-emerald-700" : "text-red-600"}>
                {customer.aktif ? "Aktif" : "Nonaktif"}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => onToggleStatus(customer)}
              className={`min-h-11 rounded-xl px-4 text-[13.5px] font-bold transition ${
                customer.aktif
                  ? "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                  : "bg-emerald-600 text-white hover:bg-emerald-700"
              }`}
            >
              {customer.aktif ? "Nonaktifkan Akun" : "Aktifkan Kembali"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
