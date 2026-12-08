"use client";

import { useEffect, useMemo, useState } from "react";
import { Pencil, Sparkles, Tag, Ticket, Trash2 } from "@/components/ui/Icons";
import {
  api,
  type PricingSimulationResponse,
  type PromoDiscountKind,
  type PromoRuleItem,
  type PromoRuleType,
  type VoucherItem,
} from "@/lib/api";
import { humanizeApiError } from "@/lib/errorHumanizer";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { FieldErrorCard } from "@/components/ui/FieldErrorCard";
import { PageErrorCard } from "@/components/ui/PageErrorCard";
import { MAX_RUPIAH_VALUE, RupiahInput } from "@/components/ui/RupiahInput";

type PromoTab = "ALL" | "PROMO_PUBLIK" | "FLASH_GROSIR" | "VOUCHER";

const TABS: Array<{ id: PromoTab; label: string }> = [
  { id: "ALL", label: "Semua" },
  { id: "PROMO_PUBLIK", label: "Diskon Menu" },
  { id: "FLASH_GROSIR", label: "Flash Sale & Grosir" },
  { id: "VOUCHER", label: "Voucher Toko" },
];

const RULE_LABELS: Record<PromoRuleType, string> = {
  PROMO_PUBLIK: "Diskon Menu",
  FLASH_SALE: "Flash Sale",
  GROSIR: "Harga Grosir",
};

function formatRp(n: number): string {
  return `Rp ${Math.round(Number(n) || 0).toLocaleString("id-ID")}`;
}

function daysUntil(iso?: string | null): number {
  if (!iso) return 30;
  const diff = new Date(iso).getTime() - Date.now();
  return Math.max(1, Math.ceil(diff / 86_400_000));
}

export default function PromoCenterPage() {
  const [activeTab, setActiveTab] = useState<PromoTab>("ALL");
  const [rules, setRules] = useState<PromoRuleItem[]>([]);
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [products, setProducts] = useState<
    Array<{ id: number; namaBarang: string; hargaDefault: number; hargaMinimum?: number }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Modal state (Create & Edit)
  const [modalMode, setModalMode] = useState<"closed" | "rule" | "voucher">("closed");
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);
  const [editingVoucherId, setEditingVoucherId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Rule form
  const [ruleNama, setRuleNama] = useState("");
  const [ruleTipe, setRuleTipe] = useState<PromoRuleType>("PROMO_PUBLIK");
  const [rulePotongan, setRulePotongan] = useState<PromoDiscountKind>("PERSEN");
  const [ruleNilai, setRuleNilai] = useState(10);
  const [ruleMinQty, setRuleMinQty] = useState("1");
  const [ruleProdukId, setRuleProdukId] = useState("");
  const [ruleStackable, setRuleStackable] = useState(false);
  const [ruleEndDays, setRuleEndDays] = useState("14");

  // Voucher form
  const [vKode, setVKode] = useState("");
  const [vNama, setVNama] = useState("");
  const [vPotongan, setVPotongan] = useState<PromoDiscountKind>("NOMINAL");
  const [vNilai, setVNilai] = useState(10000);
  const [vMinBelanja, setVMinBelanja] = useState(50000);
  const [vMaksPotongan, setVMaksPotongan] = useState(0);
  const [vStackable, setVStackable] = useState(false);
  const [vEndDays, setVEndDays] = useState("30");

  // Live Simulator state
  const [simProductId, setSimProductId] = useState("");
  const [simHargaNormal, setSimHargaNormal] = useState(30000);
  const [simHargaMin, setSimHargaMin] = useState(0);
  const [simQty, setSimQty] = useState("1");
  const [simVoucherKode, setSimVoucherKode] = useState("");
  const [simResult, setSimResult] = useState<PricingSimulationResponse | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState("");

  const loadAll = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [promoRes, prodRes] = await Promise.all([
        api.promos.getAll(),
        api.products.getAll(),
      ]);
      setRules(promoRes.data?.rules || []);
      setVouchers(promoRes.data?.vouchers || []);
      const mappedProducts = (prodRes.data || []).map((p: any) => {
        const firstVariant = Array.isArray(p.varianList) ? p.varianList[0] : null;
        return {
          id: p.id,
          namaBarang: p.namaBarang,
          hargaDefault: Number(p.hargaDefault) || Number(firstVariant?.harga) || 0,
          hargaMinimum: firstVariant?.hargaMinimum
            ? Number(firstVariant.hargaMinimum)
            : 0,
        };
      });
      setProducts(mappedProducts);
    } catch (err: unknown) {
      setLoadError(humanizeApiError(err, "Gagal memuat data Pusat Promo."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const openCreateRule = (preset?: {
    nama: string;
    tipe: PromoRuleType;
    potongan: PromoDiscountKind;
    nilai: number;
    minQty: number;
    endDays: number;
  }) => {
    setEditingRuleId(null);
    setModalError("");
    setFieldErrors({});
    setRuleNama(preset?.nama ?? "");
    setRuleTipe(preset?.tipe ?? "PROMO_PUBLIK");
    setRulePotongan(preset?.potongan ?? "PERSEN");
    setRuleNilai(preset?.nilai ?? 10);
    setRuleMinQty(String(preset?.minQty ?? 1));
    setRuleProdukId("");
    setRuleStackable(false);
    setRuleEndDays(String(preset?.endDays ?? 14));
    setModalMode("rule");
  };

  const openEditRule = (rule: PromoRuleItem) => {
    setEditingRuleId(rule.id);
    setModalError("");
    setFieldErrors({});
    setRuleNama(rule.nama);
    setRuleTipe(rule.tipe);
    setRulePotongan(rule.tipePotongan);
    setRuleNilai(Number(rule.nilai) || 0);
    setRuleMinQty(String(rule.minQty || 1));
    setRuleProdukId(rule.produkId ? String(rule.produkId) : "");
    setRuleStackable(Boolean(rule.bolehDigabung));
    setRuleEndDays(String(daysUntil(rule.berlakuSampai)));
    setModalMode("rule");
  };

  const openCreateVoucher = (preset?: {
    kode: string;
    nama: string;
    potongan: PromoDiscountKind;
    nilai: number;
    minBelanja: number;
    endDays: number;
  }) => {
    setEditingVoucherId(null);
    setModalError("");
    setFieldErrors({});
    setVKode(preset?.kode ?? "");
    setVNama(preset?.nama ?? "");
    setVPotongan(preset?.potongan ?? "NOMINAL");
    setVNilai(preset?.nilai ?? 10000);
    setVMinBelanja(preset?.minBelanja ?? 50000);
    setVMaksPotongan(0);
    setVStackable(false);
    setVEndDays(String(preset?.endDays ?? 30));
    setModalMode("voucher");
  };

  const openEditVoucher = (v: VoucherItem) => {
    setEditingVoucherId(v.id);
    setModalError("");
    setFieldErrors({});
    setVKode(v.kode);
    setVNama(v.nama);
    setVPotongan(v.tipePotongan);
    setVNilai(Number(v.nilai) || 0);
    setVMinBelanja(Number(v.minBelanja) || 0);
    setVMaksPotongan(Number(v.maksPotongan) || 0);
    setVStackable(Boolean(v.bolehDigabung));
    setVEndDays(String(daysUntil(v.berlakuSampai)));
    setModalMode("voucher");
  };

  const handleSelectSimProduct = (idStr: string) => {
    setSimProductId(idStr);
    const found = products.find((p) => String(p.id) === idStr);
    if (found) {
      setSimHargaNormal(found.hargaDefault);
      setSimHargaMin(found.hargaMinimum ?? 0);
    }
  };

  const runSimulation = async () => {
    setSimError("");
    if (simHargaNormal <= 0) {
      setSimError("Harga normal produk harus lebih dari Rp 0.");
      return;
    }
    setSimLoading(true);
    try {
      const selectedProd = products.find((p) => String(p.id) === simProductId);
      const res = await api.promos.simulate({
        items: [
          {
            produkId: selectedProd ? selectedProd.id : 0,
            nama: selectedProd ? selectedProd.namaBarang : "Menu Simulasi SOJU",
            qty: Math.max(1, Number(simQty) || 1),
            hargaNormal: simHargaNormal,
            hargaMinimum: Math.min(simHargaMin, simHargaNormal),
          },
        ],
        voucherKode: simVoucherKode.trim() || undefined,
      });
      setSimResult(res.data);
    } catch (err: unknown) {
      setSimError(humanizeApiError(err, "Simulasi harga gagal dijalankan."));
    } finally {
      setSimLoading(false);
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (ruleNama.trim().length < 2) {
      errs.ruleNama = "Nama promo wajib diisi (minimal 2 karakter).";
    }
    if (rulePotongan === "PERSEN") {
      if (ruleNilai < 1 || ruleNilai > 100) {
        errs.ruleNilai = "Besar diskon persen harus antara 1% hingga 100%.";
      }
    } else if (ruleNilai < 1 || ruleNilai > MAX_RUPIAH_VALUE) {
      errs.ruleNilai = "Potongan harga harus antara Rp 1 hingga Rp 999.999.999.";
    }
    const minQtyNum = Number(ruleMinQty) || 0;
    if (minQtyNum < 1) {
      errs.ruleMinQty = "Minimal beli harus minimal 1 pcs.";
    }
    const durasi = Number(ruleEndDays) || 0;
    if (durasi < 1 || durasi > 365) {
      errs.ruleEndDays = "Durasi promo harus antara 1 hingga 365 hari.";
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setModalError("");
      return;
    }

    setSaving(true);
    setModalError("");
    setFieldErrors({});
    try {
      const now = new Date();
      const end = new Date(now.getTime() + durasi * 86_400_000);
      const payload = {
        nama: ruleNama.trim(),
        tipe: ruleTipe,
        tipePotongan: rulePotongan,
        nilai: ruleNilai,
        minQty: minQtyNum,
        produkId: ruleProdukId ? Number(ruleProdukId) : null,
        berlakuMulai: now.toISOString(),
        berlakuSampai: end.toISOString(),
        bolehDigabung: ruleStackable,
        aktif: true,
      };

      if (editingRuleId) {
        await api.promos.updateRule(editingRuleId, payload);
        setToast({ kind: "ok", text: "Aturan promo berhasil diperbarui." });
      } else {
        await api.promos.createRule(payload);
        setToast({ kind: "ok", text: "Promo baru berhasil ditambahkan." });
      }
      setModalMode("closed");
      await loadAll();
    } catch (err: unknown) {
      setModalError(humanizeApiError(err, "Gagal menyimpan aturan promo."));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const cleanCode = vKode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (cleanCode.length < 3) {
      errs.vKode = "Kode voucher minimal 3 karakter (huruf/angka, tanpa spasi).";
    }
    if (vNama.trim().length < 2) {
      errs.vNama = "Nama voucher wajib diisi.";
    }
    if (vPotongan === "PERSEN") {
      if (vNilai < 1 || vNilai > 100) {
        errs.vNilai = "Diskon voucher persen harus antara 1% hingga 100%.";
      }
    } else if (vNilai < 1 || vNilai > MAX_RUPIAH_VALUE) {
      errs.vNilai = "Potongan voucher harus antara Rp 1 hingga Rp 999.999.999.";
    }
    const durasi = Number(vEndDays) || 0;
    if (durasi < 1 || durasi > 365) {
      errs.vEndDays = "Durasi voucher harus antara 1 hingga 365 hari.";
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setModalError("");
      return;
    }

    setSaving(true);
    setModalError("");
    setFieldErrors({});
    try {
      const now = new Date();
      const end = new Date(now.getTime() + durasi * 86_400_000);
      const payload = {
        kode: cleanCode,
        nama: vNama.trim(),
        tipePotongan: vPotongan,
        nilai: vNilai,
        minBelanja: Math.max(0, vMinBelanja),
        maksPotongan:
          vPotongan === "PERSEN" && vMaksPotongan > 0 ? vMaksPotongan : null,
        berlakuMulai: now.toISOString(),
        berlakuSampai: end.toISOString(),
        bolehDigabung: vStackable,
        aktif: true,
      };
      if (editingVoucherId) {
        await api.promos.updateVoucher(editingVoucherId, payload);
        setToast({ kind: "ok", text: "Voucher toko berhasil diperbarui." });
      } else {
        await api.promos.createVoucher(payload);
        setToast({ kind: "ok", text: "Voucher toko berhasil dibuat." });
      }
      setModalMode("closed");
      await loadAll();
    } catch (err: unknown) {
      setModalError(humanizeApiError(err, "Gagal menyimpan voucher toko."));
    } finally {
      setSaving(false);
    }
  };

  const toggleRuleActive = async (rule: PromoRuleItem) => {
    try {
      await api.promos.updateRule(rule.id, { aktif: !rule.aktif });
      setRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, aktif: !r.aktif } : r)));
    } catch (err) {
      setToast({ kind: "err", text: humanizeApiError(err, "Gagal mengubah status promo.") });
    }
  };

  const toggleVoucherActive = async (voucher: VoucherItem) => {
    try {
      await api.promos.updateVoucher(voucher.id, { aktif: !voucher.aktif });
      setVouchers((prev) =>
        prev.map((v) => (v.id === voucher.id ? { ...v, aktif: !v.aktif } : v))
      );
    } catch (err) {
      setToast({ kind: "err", text: humanizeApiError(err, "Gagal mengubah status voucher.") });
    }
  };

  const deleteRule = async (id: number) => {
    if (!window.confirm("Hapus aturan promo ini?")) return;
    try {
      await api.promos.deleteRule(id);
      setRules((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setToast({ kind: "err", text: humanizeApiError(err, "Gagal menghapus promo.") });
    }
  };

  const deleteVoucher = async (id: number) => {
    if (!window.confirm("Hapus voucher ini?")) return;
    try {
      await api.promos.deleteVoucher(id);
      setVouchers((prev) => prev.filter((v) => v.id !== id));
    } catch (err) {
      setToast({ kind: "err", text: humanizeApiError(err, "Gagal menghapus voucher.") });
    }
  };

  const visibleRules = useMemo(() => {
    if (activeTab === "VOUCHER") return [];
    if (activeTab === "ALL") return rules;
    if (activeTab === "FLASH_GROSIR") {
      return rules.filter((r) => r.tipe === "FLASH_SALE" || r.tipe === "GROSIR");
    }
    return rules.filter((r) => r.tipe === "PROMO_PUBLIK");
  }, [activeTab, rules]);

  const showVouchers = activeTab === "ALL" || activeTab === "VOUCHER";

  // Live strikethrough preview inside modal
  const previewSampleNormal = useMemo(() => {
    const matched = products.find((p) => String(p.id) === ruleProdukId);
    return matched && matched.hargaDefault > 0 ? matched.hargaDefault : 30000;
  }, [products, ruleProdukId]);

  const previewSampleAfter = useMemo(() => {
    if (rulePotongan === "PERSEN") {
      const pct = Math.min(100, Math.max(0, ruleNilai));
      return Math.max(0, Math.round(previewSampleNormal * (1 - pct / 100)));
    }
    return Math.max(0, previewSampleNormal - Math.max(0, ruleNilai));
  }, [previewSampleNormal, rulePotongan, ruleNilai]);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#1565F5]">
            Khusus Super Admin · Batas Harga Terendah (Anti-Rugi) Aktif
          </p>
          <h1 className="text-[24px] font-bold tracking-[-0.02em] text-[#111827]">
            Pusat Promo &amp; Voucher SOJU
          </h1>
          <p className="text-[14px] text-slate-600">
            Atur diskon menu, flash sale, harga grosir, dan voucher toko dengan perlindungan otomatis agar harga jual tetap aman.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openCreateRule()}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#1565F5] px-4 text-[14px] font-semibold text-white transition hover:bg-[#0B57D0]"
          >
            <Tag className="h-4 w-4" />
            Buat Promo Baru
          </button>
          <button
            type="button"
            onClick={() => openCreateVoucher()}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#1E3A8A] bg-white px-4 text-[14px] font-semibold text-[#1E3A8A] transition hover:bg-[#EEF4FF]"
          >
            <Ticket className="h-4 w-4" />
            Buat Voucher Toko
          </button>
        </div>
      </div>

      {/* Preset 1-Klik Ramah UMKM */}
      <div className="rounded-2xl border border-[#DBEAFE] bg-[#F5F9FF] p-4">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1565F5]">
          <Sparkles className="h-3.5 w-3.5" />
          Template Promo Cepat (1-Klik)
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              openCreateRule({
                nama: "Flash Sale Akhir Pekan 20%",
                tipe: "FLASH_SALE",
                potongan: "PERSEN",
                nilai: 20,
                minQty: 1,
                endDays: 3,
              })
            }
            className="rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] transition hover:bg-blue-50"
          >
            ⚡ Flash Sale 20% (3 Hari)
          </button>
          <button
            type="button"
            onClick={() =>
              openCreateRule({
                nama: "Beli 3 Pack Lebih Hemat 15%",
                tipe: "GROSIR",
                potongan: "PERSEN",
                nilai: 15,
                minQty: 3,
                endDays: 30,
              })
            }
            className="rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
          >
            📦 Beli 3 Hemat 15% (Grosir)
          </button>
          <button
            type="button"
            onClick={() =>
              openCreateVoucher({
                kode: "SOJUHEMAT10",
                nama: "Voucher Potong Rp 10.000",
                potongan: "NOMINAL",
                nilai: 10000,
                minBelanja: 50000,
                endDays: 30,
              })
            }
            className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-50"
          >
            🎟️ Voucher Potong Rp 10.000 (Min. Rp 50.000)
          </button>
        </div>
      </div>

      {/* 4 Sub-Tab Bersih */}
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`min-h-11 shrink-0 border-b-2 px-4 text-[14px] transition ${
                active
                  ? "border-[#1565F5] font-bold text-[#1E3A8A]"
                  : "border-transparent font-medium text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-[14px] font-medium ${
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

      {/* Grid Utama + Simulator Harga */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-5 xl:col-span-8">
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-[14px] text-slate-500">
              Memuat promo &amp; voucher…
            </div>
          ) : loadError ? (
            <PageErrorCard
              title="Pusat Promo belum berhasil dimuat"
              message={loadError}
              onRetry={() => void loadAll()}
            />
          ) : (
            <>
              {activeTab !== "VOUCHER" && (
                <section className="space-y-3">
                  <h2 className="text-[16px] font-bold text-[#111827]">
                    Aturan Promo ({visibleRules.length})
                  </h2>
                  {visibleRules.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-[14px] text-slate-500">
                      Belum ada promo di kategori ini. Klik <strong>Buat Promo Baru</strong> atau pakai template cepat di atas.
                    </div>
                  ) : (
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      {visibleRules.map((rule) => (
                        <article
                          key={rule.id}
                          className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="inline-block rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#1E3A8A]">
                                {RULE_LABELS[rule.tipe]}
                              </span>
                              <h3 className="mt-1.5 text-[15.5px] font-bold text-[#111827]">
                                {rule.nama}
                              </h3>
                              <p className="mt-1 text-[14px] font-extrabold text-[#1565F5]">
                                Potongan{" "}
                                {rule.tipePotongan === "PERSEN"
                                  ? `${rule.nilai}%`
                                  : formatRp(rule.nilai)}
                                {rule.minQty > 1 ? ` · Min. beli ${rule.minQty} pcs` : ""}
                              </p>
                            </div>

                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-slate-600">
                              <input
                                type="checkbox"
                                checked={rule.aktif}
                                onChange={() => void toggleRuleActive(rule)}
                                className="size-5 accent-[#10B981]"
                              />
                              {rule.aktif ? "Aktif" : "Mati"}
                            </label>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[12.5px] text-slate-500">
                            <span>
                              {rule.produk ? rule.produk.namaBarang : "Semua Menu"} ·{" "}
                              {rule.bolehDigabung ? "Bisa digabung" : "Eksklusif"}
                            </span>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => openEditRule(rule)}
                                className="inline-flex items-center gap-1 font-semibold text-[#1565F5] hover:underline"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Ubah
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteRule(rule.id)}
                                className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Hapus
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {showVouchers && (
                <section className="space-y-3">
                  <h2 className="text-[16px] font-bold text-[#111827]">
                    Voucher Toko ({vouchers.length})
                  </h2>
                  {vouchers.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-[14px] text-slate-500">
                      Belum ada voucher toko. Klik <strong>Buat Voucher Toko</strong>.
                    </div>
                  ) : (
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      {vouchers.map((v) => (
                        <article
                          key={v.id}
                          className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="inline-block rounded-lg border border-dashed border-[#1565F5] bg-[#EEF4FF] px-2.5 py-0.5 font-mono text-[12.5px] font-extrabold text-[#1E3A8A]">
                                {v.kode}
                              </span>
                              <h3 className="mt-1.5 text-[15px] font-bold text-[#111827]">
                                {v.nama}
                              </h3>
                              <p className="mt-1 text-[14px] font-extrabold text-emerald-700">
                                {v.tipePotongan === "PERSEN"
                                  ? `Diskon ${v.nilai}%`
                                  : `Potong ${formatRp(v.nilai)}`}
                                {v.tipePotongan === "PERSEN" && Number(v.maksPotongan || 0) > 0
                                  ? ` (maks. ${formatRp(Number(v.maksPotongan))})`
                                  : ""}
                                {v.minBelanja > 0 ? ` · Min. ${formatRp(v.minBelanja)}` : ""}
                              </p>
                            </div>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-slate-600">
                              <input
                                type="checkbox"
                                checked={v.aktif}
                                onChange={() => void toggleVoucherActive(v)}
                                className="size-5 accent-[#10B981]"
                              />
                              {v.aktif ? "Aktif" : "Mati"}
                            </label>
                          </div>

                          <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-[12.5px] text-slate-500">
                            <span>
                              {v.bolehDigabung ? "Bisa digabung" : "Tidak digabung"} · Dipakai{" "}
                              {v.terpakai}×
                            </span>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => openEditVoucher(v)}
                                className="inline-flex items-center gap-1 font-semibold text-[#1565F5] hover:underline"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Ubah
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteVoucher(v.id)}
                                className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Hapus
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>

        {/* Panel Kanan: Simulator Harga dengan Dropdown Produk Asli */}
        <aside className="flex flex-col gap-4 self-start rounded-3xl border border-slate-200 bg-white p-5 xl:col-span-4">
          <div>
            <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#1565F5]">
              Simulasi Harga Jual
            </p>
            <h2 className="text-[17px] font-bold text-[#111827]">
              Cek Harga Coret &amp; Batas Anti-Rugi
            </h2>
            <p className="mt-1 text-[13px] text-slate-600">
              Pilih menu asli atau masukkan harga untuk memastikan diskon tidak memotong di bawah modal.
            </p>
          </div>

          <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
            Pilih Menu SOJU (Opsional)
            <select
              value={simProductId}
              onChange={(e) => handleSelectSimProduct(e.target.value)}
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-[13.5px]"
            >
              <option value="">Isi harga manual</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.namaBarang} ({formatRp(p.hargaDefault)})
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <div>
              <span className="mb-1 block text-[13px] font-semibold text-slate-700">
                Harga Normal
              </span>
              <RupiahInput
                value={simHargaNormal}
                onValueChange={(val) => setSimHargaNormal(val)}
                placeholder="30.000"
              />
            </div>
            <div>
              <span className="mb-1 block text-[13px] font-semibold text-slate-700">
                Batas Harga Terendah (Anti-Rugi)
              </span>
              <RupiahInput
                value={simHargaMin}
                onValueChange={(val) => setSimHargaMin(val)}
                placeholder="22.000"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
              Jumlah Beli (Pcs)
              <input
                type="number"
                min={1}
                value={simQty}
                onChange={(e) => setSimQty(e.target.value)}
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-[14px] tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
              Kode Voucher
              <input
                type="text"
                value={simVoucherKode}
                onChange={(e) => setSimVoucherKode(e.target.value.toUpperCase())}
                placeholder="Opsional"
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-mono text-[13.5px] uppercase"
              />
            </label>
          </div>

          <FormErrorCard message={simError} onDismiss={() => setSimError("")} />

          <button
            type="button"
            disabled={simLoading}
            onClick={() => void runSimulation()}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#1E3A8A] px-4 text-[14px] font-semibold text-white transition hover:bg-[#1565F5] disabled:opacity-60"
          >
            {simLoading ? "Menghitung…" : "Jalankan Simulasi Harga"}
          </button>

          {simResult && (
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-[13.5px]">
              <div className="flex items-baseline justify-between">
                <span className="text-slate-500">Harga Normal</span>
                <span
                  className={
                    simResult.totalDiskon > 0
                      ? "line-through text-slate-400 tabular-nums"
                      : "font-semibold tabular-nums"
                  }
                >
                  {formatRp(simResult.subtotalNormal)}
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="font-bold text-[#111827]">Harga Akhir Pembeli</span>
                <span className="text-[20px] font-extrabold tabular-nums text-[#1565F5]">
                  {formatRp(simResult.totalAkhir)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Total Potongan</span>
                <span className="font-semibold tabular-nums">
                  − {formatRp(simResult.totalDiskon)}
                </span>
              </div>
              {simResult.terkunciHargaMinimum && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] font-semibold text-amber-800">
                  Batas Harga Terendah (Anti-Rugi) aktif: harga jual otomatis dijaga tidak turun di bawah{" "}
                  {formatRp(simResult.totalHargaMinimum)}.
                </p>
              )}
              {simResult.alasanVoucherDitolak && (
                <FieldErrorCard message={simResult.alasanVoucherDitolak} />
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Modal Buat / Ubah Promo & Voucher */}
      {modalMode !== "closed" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="max-h-[92vh] w-full max-w-[500px] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[19px] font-bold text-[#111827]">
                {modalMode === "rule"
                  ? editingRuleId
                    ? "Ubah Aturan Promo"
                    : "Buat Aturan Promo Baru"
                  : editingVoucherId
                    ? "Ubah Voucher Toko"
                    : "Buat Voucher Toko Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode("closed")}
                className="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <FormErrorCard
              title="Data belum dapat disimpan"
              message={modalError}
              onDismiss={() => setModalError("")}
              className="mb-4"
            />

            {modalMode === "rule" ? (
              <form onSubmit={handleSaveRule} noValidate className="flex flex-col gap-3.5">
                <div>
                  <label className="mb-1 block text-[13px] font-semibold text-slate-700">
                    Nama Promo
                  </label>
                  <input
                    value={ruleNama}
                    onChange={(e) => {
                      setRuleNama(e.target.value);
                      setFieldErrors((p) => ({ ...p, ruleNama: "" }));
                    }}
                    placeholder="Mis. Promo Gajian Dimsum 15%"
                    className={`h-11 w-full rounded-xl border px-3 text-[14px] outline-none ${
                      fieldErrors.ruleNama ? "border-red-300" : "border-slate-200 focus:border-[#1565F5]"
                    }`}
                  />
                  <FieldErrorCard message={fieldErrors.ruleNama} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Jenis Promo
                    <select
                      value={ruleTipe}
                      onChange={(e) => {
                        const next = e.target.value as PromoRuleType;
                        setRuleTipe(next);
                        if (next === "GROSIR" && Number(ruleMinQty) < 2) {
                          setRuleMinQty("3");
                        }
                      }}
                      className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-[14px]"
                    >
                      <option value="PROMO_PUBLIK">Diskon Menu</option>
                      <option value="FLASH_SALE">Flash Sale</option>
                      <option value="GROSIR">Harga Grosir</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Bentuk Potongan
                    <select
                      value={rulePotongan}
                      onChange={(e) => {
                        const next = e.target.value as PromoDiscountKind;
                        setRulePotongan(next);
                        setRuleNilai(next === "PERSEN" ? 10 : 5000);
                        setFieldErrors((p) => ({ ...p, ruleNilai: "" }));
                      }}
                      className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-[14px]"
                    >
                      <option value="PERSEN">Persen (%)</option>
                      <option value="NOMINAL">Potongan Harga (Rp)</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[13px] font-semibold text-slate-700">
                      {rulePotongan === "PERSEN" ? "Besar Diskon (%)" : "Potongan Harga (Rp)"}
                    </label>
                    {rulePotongan === "PERSEN" ? (
                      <>
                        <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-[#1565F5]">
                          <input
                            type="number"
                            inputMode="numeric"
                            value={ruleNilai || ""}
                            onChange={(e) => {
                              setRuleNilai(Number(e.target.value) || 0);
                              setFieldErrors((p) => ({ ...p, ruleNilai: "" }));
                            }}
                            placeholder="10"
                            className="h-11 w-full px-3 text-[14px] outline-none"
                          />
                          <span className="border-l border-slate-100 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-500">
                            %
                          </span>
                        </div>
                        <FieldErrorCard message={fieldErrors.ruleNilai} />
                      </>
                    ) : (
                      <RupiahInput
                        value={ruleNilai}
                        onValueChange={(val) => {
                          setRuleNilai(val);
                          setFieldErrors((p) => ({ ...p, ruleNilai: "" }));
                        }}
                        placeholder="5.000"
                        error={fieldErrors.ruleNilai}
                      />
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-[13px] font-semibold text-slate-700">
                      Minimal Beli (Pcs){ruleTipe === "GROSIR" ? " ★ Grosir" : ""}
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={ruleMinQty}
                      onChange={(e) => {
                        setRuleMinQty(e.target.value);
                        setFieldErrors((p) => ({ ...p, ruleMinQty: "" }));
                      }}
                      className={`h-11 w-full rounded-xl border px-3 text-[14px] outline-none ${
                        ruleTipe === "GROSIR"
                          ? "border-emerald-300 bg-emerald-50/40 focus:border-emerald-500"
                          : "border-slate-200 focus:border-[#1565F5]"
                      }`}
                    />
                    <FieldErrorCard message={fieldErrors.ruleMinQty} />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[13px] font-semibold text-slate-700">
                      Durasi Tayang (Hari)
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={ruleEndDays}
                      onChange={(e) => {
                        setRuleEndDays(e.target.value);
                        setFieldErrors((p) => ({ ...p, ruleEndDays: "" }));
                      }}
                      className="h-11 w-full rounded-xl border border-slate-200 px-3 text-[14px] outline-none focus:border-[#1565F5]"
                    />
                    <FieldErrorCard message={fieldErrors.ruleEndDays} />
                  </div>

                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Target Menu
                    <select
                      value={ruleProdukId}
                      onChange={(e) => setRuleProdukId(e.target.value)}
                      className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-[14px]"
                    >
                      <option value="">Semua Menu SOJU</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.namaBarang}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Live Preview Harga Coret */}
                <div className="rounded-2xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs text-[#1E3A8A]">
                  <p className="font-semibold">Pratinjau tampilan harga ke pembeli:</p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="line-through text-slate-400 tabular-nums">
                      {formatRp(previewSampleNormal)}
                    </span>
                    <span className="text-base font-extrabold text-red-600 tabular-nums">
                      {formatRp(previewSampleAfter)}
                    </span>
                    {Number(ruleMinQty) > 1 && (
                      <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                        Min. {ruleMinQty} pcs
                      </span>
                    )}
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-[13.5px] font-semibold text-slate-700">
                  <span>Boleh digabung dengan promo/voucher lain</span>
                  <input
                    type="checkbox"
                    checked={ruleStackable}
                    onChange={(e) => setRuleStackable(e.target.checked)}
                    className="size-5 accent-[#10B981]"
                  />
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="mt-1 inline-flex h-12 items-center justify-center rounded-xl bg-[#1565F5] text-[15px] font-bold text-white hover:bg-[#0B57D0] disabled:opacity-50"
                >
                  {saving ? "Menyimpan…" : editingRuleId ? "Simpan Perubahan" : "Simpan Promo"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSaveVoucher} noValidate className="flex flex-col gap-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[13px] font-semibold text-slate-700">
                      Kode Voucher
                    </label>
                    <input
                      value={vKode}
                      onChange={(e) => {
                        setVKode(e.target.value.toUpperCase());
                        setFieldErrors((p) => ({ ...p, vKode: "" }));
                      }}
                      placeholder="SOJUHEMAT"
                      className={`h-11 w-full rounded-xl border px-3 font-mono text-[14px] uppercase outline-none ${
                        fieldErrors.vKode ? "border-red-300" : "border-slate-200 focus:border-[#1565F5]"
                      }`}
                    />
                    <FieldErrorCard message={fieldErrors.vKode} />
                  </div>
                  <div>
                    <label className="mb-1 block text-[13px] font-semibold text-slate-700">
                      Durasi (Hari)
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={vEndDays}
                      onChange={(e) => {
                        setVEndDays(e.target.value);
                        setFieldErrors((p) => ({ ...p, vEndDays: "" }));
                      }}
                      className="h-11 w-full rounded-xl border border-slate-200 px-3 text-[14px] outline-none focus:border-[#1565F5]"
                    />
                    <FieldErrorCard message={fieldErrors.vEndDays} />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[13px] font-semibold text-slate-700">
                    Nama Voucher
                  </label>
                  <input
                    value={vNama}
                    onChange={(e) => {
                      setVNama(e.target.value);
                      setFieldErrors((p) => ({ ...p, vNama: "" }));
                    }}
                    placeholder="Potongan Spesial Akhir Pekan"
                    className={`h-11 w-full rounded-xl border px-3 text-[14px] outline-none ${
                      fieldErrors.vNama ? "border-red-300" : "border-slate-200 focus:border-[#1565F5]"
                    }`}
                  />
                  <FieldErrorCard message={fieldErrors.vNama} />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Bentuk Potongan
                    <select
                      value={vPotongan}
                      onChange={(e) => {
                        const next = e.target.value as PromoDiscountKind;
                        setVPotongan(next);
                        setVNilai(next === "PERSEN" ? 10 : 10000);
                        setFieldErrors((p) => ({ ...p, vNilai: "" }));
                      }}
                      className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-[14px]"
                    >
                      <option value="NOMINAL">Potongan Harga (Rp)</option>
                      <option value="PERSEN">Persen (%)</option>
                    </select>
                  </label>

                  <div>
                    <label className="mb-1 block text-[13px] font-semibold text-slate-700">
                      {vPotongan === "PERSEN" ? "Besar Diskon (%)" : "Potongan Harga (Rp)"}
                    </label>
                    {vPotongan === "PERSEN" ? (
                      <>
                        <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                          <input
                            type="number"
                            inputMode="numeric"
                            value={vNilai || ""}
                            onChange={(e) => {
                              setVNilai(Number(e.target.value) || 0);
                              setFieldErrors((p) => ({ ...p, vNilai: "" }));
                            }}
                            className="h-11 w-full px-3 text-[14px] outline-none"
                          />
                          <span className="border-l border-slate-100 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-500">
                            %
                          </span>
                        </div>
                        <FieldErrorCard message={fieldErrors.vNilai} />
                      </>
                    ) : (
                      <RupiahInput
                        value={vNilai}
                        onValueChange={(val) => {
                          setVNilai(val);
                          setFieldErrors((p) => ({ ...p, vNilai: "" }));
                        }}
                        placeholder="10.000"
                        error={fieldErrors.vNilai}
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[13px] font-semibold text-slate-700">
                    Minimal Belanja (Rp)
                  </label>
                  <RupiahInput
                    value={vMinBelanja}
                    onValueChange={(val) => setVMinBelanja(val)}
                    placeholder="50.000"
                  />
                </div>

                {vPotongan === "PERSEN" && (
                  <div>
                    <label className="mb-1 block text-[13px] font-semibold text-slate-700">
                      Maksimal Potongan (Rp, opsional)
                    </label>
                    <RupiahInput
                      value={vMaksPotongan}
                      onValueChange={(val) => setVMaksPotongan(val)}
                      placeholder="0 (tanpa batas potongan)"
                    />
                    <p className="mt-1 text-[11.5px] text-slate-500">
                      Biarkan Rp 0 agar diskon persen berlaku penuh (1%–100%).
                    </p>
                  </div>
                )}

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-[13.5px] font-semibold text-slate-700">
                  <span>Boleh digabung dengan promo menu</span>
                  <input
                    type="checkbox"
                    checked={vStackable}
                    onChange={(e) => setVStackable(e.target.checked)}
                    className="size-5 accent-[#10B981]"
                  />
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="mt-1 inline-flex h-12 items-center justify-center rounded-xl bg-[#1565F5] text-[15px] font-bold text-white hover:bg-[#0B57D0] disabled:opacity-50"
                >
                  {saving ? "Menyimpan…" : editingVoucherId ? "Simpan Perubahan" : "Simpan Voucher"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
