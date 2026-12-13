"use client";

import { useEffect, useState } from "react";
import { MessageCircle } from "@/components/ui/Icons";
import { api, type VoucherItem } from "@/lib/api";
import { humanizeApiError } from "@/lib/errorHumanizer";
import { useToast } from "@/components/feedback/ToastProvider";

const money = (value: unknown) =>
  `Rp ${Math.round(Number(value || 0)).toLocaleString("id-ID")}`;

const QUICK_TAGS = ["Reseller", "Katering", "Langganan", "Suka Pedas", "Tanpa Sambal"];

function normalizeWaPhone(raw?: string | null): string {
  const digits = String(raw || "").replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

function buildDynamicWaDraft(
  kind: "followup" | "promo" | "thanks",
  nama: string,
  favMenu: string,
  activeVoucher: VoucherItem | null
): string {
  const voucherNote = activeVoucher
    ? ` Pakai kode voucher *${activeVoucher.kode}* untuk potongan ${
        activeVoucher.tipePotongan === "PERSEN"
          ? `${activeVoucher.nilai}%`
          : money(activeVoucher.nilai)
      }${activeVoucher.minBelanja > 0 ? ` (min. belanja ${money(activeVoucher.minBelanja)})` : ""}.`
    : "";

  if (kind === "promo") {
    return `Halo Kak ${nama}! Ada penawaran spesial hari ini dari SOJU FnB untuk menu favorit *${favMenu}*.${voucherNote} Yuk langsung pesan lewat katalog SOJU ya kak!`;
  }
  if (kind === "thanks") {
    return `Halo Kak ${nama}, terima kasih banyak sudah memesan di SOJU FnB! Semoga *${favMenu}* memuaskan ya kak. Kalau mau pesan lagi kapan saja, kami siap membantu.`;
  }
  return `Halo Kak ${nama}, salam hangat dari SOJU FnB! Sudah beberapa waktu belum pesan *${favMenu}* lagi nih.${voucherNote} Boleh kabari kalau mau dipesankan hari ini ya kak!`;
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
  const [promosiDiizinkan, setPromosiDiizinkan] = useState(true);
  const [savingCrm, setSavingCrm] = useState(false);
  const [activeVoucher, setActiveVoucher] = useState<VoucherItem | null>(null);
  const [waKind, setWaKind] = useState<"followup" | "promo" | "thanks">("followup");
  const [waDraft, setWaDraft] = useState("");

  useEffect(() => {
    void api.publicPromos
      .getAll()
      .then((res) => {
        const list = Array.isArray(res?.data?.vouchers) ? res.data.vouchers : [];
        setActiveVoucher(list[0] ?? null);
      })
      .catch(() => setActiveVoucher(null));
  }, []);

  useEffect(() => {
    if (!customer) return;
    setTags(Array.isArray(customer.tags) ? customer.tags : []);
    setCatatanCrm(typeof customer.catatanCrm === "string" ? customer.catatanCrm : "");
    setPromosiDiizinkan(Boolean(customer.promosiDiizinkan));
    setTagInput("");

    const defaultKind = customer.segmen === "AKTIF" ? "thanks" : "followup";
    const favMenu =
      Array.isArray(customer.menuFavorit) && customer.menuFavorit.length > 0
        ? customer.menuFavorit[0]
        : "menu favorit SOJU";
    setWaKind(defaultKind);
    setWaDraft(buildDynamicWaDraft(defaultKind, customer.nama, favMenu, activeVoucher));
  }, [customer, activeVoucher]);

  if (!customer) return null;

  const favMenu =
    Array.isArray(customer.menuFavorit) && customer.menuFavorit.length > 0
      ? customer.menuFavorit[0]
      : "menu favorit SOJU";
  const waPhone = normalizeWaPhone(customer.noTelepon);
  const isAktifSegment = customer.segmen === "AKTIF";

  const selectWaTemplate = (kind: "followup" | "promo" | "thanks") => {
    setWaKind(kind);
    setWaDraft(buildDynamicWaDraft(kind, customer.nama, favMenu, activeVoucher));
  };

  const handleSendWa = () => {
    if (!waPhone) {
      toast.error("Nomor WhatsApp pelanggan belum tersedia.");
      return;
    }
    const text = waDraft.trim();
    if (!text) {
      toast.error("Isi pesan WhatsApp terlebih dahulu.");
      return;
    }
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
        promosiDiizinkan,
      });
      toast.success("Catatan & tag pelanggan tersimpan");
      onUpdated();
    } catch (err) {
      toast.error("Gagal menyimpan catatan pelanggan", {
        description: humanizeApiError(err),
      });
    } finally {
      setSavingCrm(false);
    }
  };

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
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  isAktifSegment
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {customer.segmenLabel || (isAktifSegment ? "Pelanggan Aktif" : "Perlu Follow-Up")}
              </span>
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
          {/* 3 Ringkasan Metrik Nyata */}
          <div className="grid grid-cols-3 gap-3">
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

          {/* Sapaan WhatsApp Dinamis & Dapat Diedit */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13.5px] font-bold text-emerald-900">
                Sapaan WhatsApp (Siap Diedit)
              </p>
              {activeVoucher && (
                <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                  Voucher: {activeVoucher.kode}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[12px] text-emerald-800">
              Pesan otomatis menyesuaikan status pelanggan, menu favorit, dan voucher aktif. Ubah seperlunya sebelum mengirim.
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {[
                { id: "followup" as const, label: "Sapa Kembali" },
                { id: "promo" as const, label: "Info Promo Aktif" },
                { id: "thanks" as const, label: "Ucapan Terima Kasih" },
              ].map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => selectWaTemplate(tpl.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    waKind === tpl.id
                      ? "bg-emerald-700 text-white"
                      : "border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50"
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            <textarea
              rows={4}
              value={waDraft}
              onChange={(e) => setWaDraft(e.target.value)}
              className="mt-3 w-full rounded-xl border border-emerald-200 bg-white p-3 text-[13.5px] leading-relaxed text-[#111827] outline-none focus:border-emerald-500"
            />

            <button
              type="button"
              onClick={handleSendWa}
              className="mt-2.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-[13.5px] font-bold text-white transition hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              Buka &amp; Kirim di WhatsApp
            </button>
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

            <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-[13px] font-semibold text-slate-700">
              <span>Izinkan Broadcast Promo &amp; Voucher</span>
              <input
                type="checkbox"
                checked={promosiDiizinkan}
                onChange={(e) => setPromosiDiizinkan(e.target.checked)}
                className="size-5 accent-[#1565F5]"
              />
            </label>

            <button
              type="button"
              disabled={savingCrm}
              onClick={() => void handleSaveCrm()}
              className="mt-3 min-h-11 w-full rounded-xl bg-[#1E3A8A] px-4 text-[14px] font-bold text-white transition hover:bg-[#1565F5] disabled:opacity-50"
            >
              {savingCrm ? "Menyimpan…" : "Simpan Pengaturan CRM"}
            </button>
          </div>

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
                  <div
                    key={order.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]"
                  >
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
