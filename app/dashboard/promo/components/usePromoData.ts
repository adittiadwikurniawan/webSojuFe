"use client";

import { useEffect, useMemo, useState } from "react";
import {
  api,
  type PricingSimulationResponse,
  type PromoDiscountKind,
  type PromoRuleItem,
  type PromoRuleType,
  type VoucherItem,
} from "@/lib/api";
import { humanizeApiError } from "@/lib/errorHumanizer";
import { MAX_RUPIAH_VALUE } from "@/components/ui/RupiahInput";
import { daysUntil, type PromoProductOption, type PromoTab } from "./types";

export function usePromoData() {
  const [activeTab, setActiveTab] = useState<PromoTab>("ALL");
  const [rules, setRules] = useState<PromoRuleItem[]>([]);
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [products, setProducts] = useState<PromoProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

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
  const [vStackable, setVStackable] = useState(true);
  const [vEndDays, setVEndDays] = useState("30");

  // Simulator state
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
        api.products.getAll(undefined, true),
      ]);
      setRules(promoRes.data?.rules || []);
      setVouchers(promoRes.data?.vouchers || []);
      const mappedProducts = (prodRes.data || [])
        .filter((p: { aktif?: boolean }) => p.aktif !== false)
        .map(
        (p: {
          id: number;
          namaBarang: string;
          hargaDefault?: number | string | null;
          varianList?: Array<{
            harga?: number | string | null;
            hargaMinimum?: number | string | null;
          }>;
        }) => {
          const firstVariant = Array.isArray(p.varianList) ? p.varianList[0] : null;
          return {
            id: p.id,
            namaBarang: p.namaBarang,
            hargaDefault: Number(p.hargaDefault) || Number(firstVariant?.harga) || 0,
            hargaMinimum: firstVariant?.hargaMinimum
              ? Number(firstVariant.hargaMinimum)
              : 0,
          };
        }
      );
      setProducts(mappedProducts);
    } catch (err: unknown) {
      setLoadError(humanizeApiError(err, "Gagal memuat data Pusat Promo."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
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

  const openEditRule = (r: PromoRuleItem) => {
    setEditingRuleId(r.id);
    setModalError("");
    setFieldErrors({});
    setRuleNama(r.nama);
    setRuleTipe(r.tipe);
    setRulePotongan(r.tipePotongan);
    setRuleNilai(Number(r.nilai) || 0);
    setRuleMinQty(String(r.minQty || 1));
    setRuleProdukId(r.produkId ? String(r.produkId) : "");
    setRuleStackable(Boolean(r.bolehDigabung));
    setRuleEndDays(String(daysUntil(r.berlakuSampai)));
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
    setVStackable(true);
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
      errs.ruleNama = "Nama promo minimal 2 karakter.";
    }
    if (rulePotongan === "PERSEN") {
      if (ruleNilai < 1 || ruleNilai > 100) {
        errs.ruleNilai = "Persen diskon harus antara 1% hingga 100%.";
      }
    } else if (ruleNilai < 1 || ruleNilai > MAX_RUPIAH_VALUE) {
      errs.ruleNilai = "Potongan rupiah harus antara Rp 1 hingga Rp 999.999.999.";
    }
    const minQtyNum = Number(ruleMinQty) || 0;
    if (minQtyNum < 1 || minQtyNum > 999) {
      errs.ruleMinQty = "Minimal beli harus antara 1 hingga 999 pcs.";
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
      setRules((prev) =>
        prev.map((r) => (r.id === rule.id ? { ...r, aktif: !r.aktif } : r))
      );
    } catch (err) {
      setToast({
        kind: "err",
        text: humanizeApiError(err, "Gagal mengubah status promo."),
      });
    }
  };

  const toggleVoucherActive = async (voucher: VoucherItem) => {
    try {
      await api.promos.updateVoucher(voucher.id, { aktif: !voucher.aktif });
      setVouchers((prev) =>
        prev.map((v) => (v.id === voucher.id ? { ...v, aktif: !v.aktif } : v))
      );
    } catch (err) {
      setToast({
        kind: "err",
        text: humanizeApiError(err, "Gagal mengubah status voucher."),
      });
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

  return {
    activeTab,
    setActiveTab,
    vouchers,
    products,
    visibleRules,
    showVouchers,
    loading,
    loadError,
    toast,
    setToast,
    modalMode,
    setModalMode,
    editingRuleId,
    editingVoucherId,
    saving,
    modalError,
    setModalError,
    fieldErrors,
    setFieldErrors,
    ruleNama,
    setRuleNama,
    ruleTipe,
    setRuleTipe,
    rulePotongan,
    setRulePotongan,
    ruleNilai,
    setRuleNilai,
    ruleMinQty,
    setRuleMinQty,
    ruleProdukId,
    setRuleProdukId,
    ruleStackable,
    setRuleStackable,
    ruleEndDays,
    setRuleEndDays,
    vKode,
    setVKode,
    vNama,
    setVNama,
    vPotongan,
    setVPotongan,
    vNilai,
    setVNilai,
    vMinBelanja,
    setVMinBelanja,
    vMaksPotongan,
    setVMaksPotongan,
    vStackable,
    setVStackable,
    vEndDays,
    setVEndDays,
    simProductId,
    simHargaNormal,
    setSimHargaNormal,
    simHargaMin,
    setSimHargaMin,
    simQty,
    setSimQty,
    simVoucherKode,
    setSimVoucherKode,
    simResult,
    simLoading,
    simError,
    setSimError,
    previewSampleNormal,
    previewSampleAfter,
    loadAll,
    openCreateRule,
    openEditRule,
    openCreateVoucher,
    openEditVoucher,
    handleSelectSimProduct,
    runSimulation,
    handleSaveRule,
    handleSaveVoucher,
    toggleRuleActive,
    toggleVoucherActive,
    deleteRule,
    deleteVoucher,
  };
}
