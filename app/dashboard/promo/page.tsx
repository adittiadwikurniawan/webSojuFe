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

type PromoTab = "ALL" | "PROMO_PUBLIK" | "FLASH_SALE" | "GROSIR" | "VOUCHER" | "MEMBER";

const TABS: Array<{ id: PromoTab; label: string }> = [
  { id: "ALL", label: "Semua Promo" },
  { id: "PROMO_PUBLIK", label: "Diskon Produk" },
  { id: "FLASH_SALE", label: "Flash Sale" },
  { id: "GROSIR", label: "Harga Grosir" },
  { id: "VOUCHER", label: "Voucher Toko" },
  { id: "MEMBER", label: "Diskon Member" },
];

const RULE_LABELS: Record<PromoRuleType, string> = {
  PROMO_PUBLIK: "Diskon Produk",
  FLASH_SALE: "Flash Sale",
  GROSIR: "Harga Grosir",
  MEMBER: "Diskon Member",
};

function formatRp(n: number): string {
  return `Rp ${Math.round(Number(n) || 0).toLocaleString("id-ID")}`;
}

export default function PromoCenterPage() {
  const [activeTab, setActiveTab] = useState<PromoTab>("ALL");
  const [rules, setRules] = useState<PromoRuleItem[]>([]);
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [products, setProducts] = useState<Array<{ id: number; namaBarang: string; hargaDefault: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Create modal state
  const [modalMode, setModalMode] = useState<"closed" | "rule" | "voucher">("closed");
  const [saving, setSaving] = useState(false);

  // Rule form
  const [ruleNama, setRuleNama] = useState("");
  const [ruleTipe, setRuleTipe] = useState<PromoRuleType>("PROMO_PUBLIK");
  const [rulePotongan, setRulePotongan] = useState<PromoDiscountKind>("PERSEN");
  const [ruleNilai, setRuleNilai] = useState("10");
  const [ruleMinQty, setRuleMinQty] = useState("1");
  const [ruleProdukId, setRuleProdukId] = useState("");
  const [ruleStackable, setRuleStackable] = useState(false);
  const [ruleEndDays, setRuleEndDays] = useState("30");

  // Voucher form
  const [vKode, setVKode] = useState("");
  const [vNama, setVNama] = useState("");
  const [vPotongan, setVPotongan] = useState<PromoDiscountKind>("NOMINAL");
  const [vNilai, setVNilai] = useState("5000");
  const [vMinBelanja, setVMinBelanja] = useState("0");
  const [vStackable, setVStackable] = useState(false);
  const [vEndDays, setVEndDays] = useState("30");

  // Live Simulator state
  const [simHargaNormal, setSimHargaNormal] = useState("30000");
  const [simHargaMin, setSimHargaMin] = useState("22000");
  const [simQty, setSimQty] = useState("1");
  const [simVoucherKode, setSimVoucherKode] = useState("");
  const [simIsMember, setSimIsMember] = useState(false);
  const [simResult, setSimResult] = useState<PricingSimulationResponse | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [promoRes, prodRes] = await Promise.all([
        api.promos.getAll(),
        api.products.getAll(),
      ]);
      setRules(promoRes.data?.rules || []);
      setVouchers(promoRes.data?.vouchers || []);
      setProducts(
        (prodRes.data || []).map((p: any) => ({
          id: p.id,
          namaBarang: p.namaBarang,
          hargaDefault: Number(p.hargaDefault) || 0,
        }))
      );
    } catch (err: unknown) {
      setToast({
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal memuat Pusat Promo.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const runSimulation = async () => {
    setSimLoading(true);
    try {
      const res = await api.promos.simulate({
        items: [
          {
            produkId: 0,
            nama: "Produk Simulasi SOJU",
            qty: Math.max(1, Number(simQty) || 1),
            hargaNormal: Math.max(0, Number(simHargaNormal) || 0),
            hargaMinimum: Math.max(0, Number(simHargaMin) || 0),
          },
        ],
        voucherKode: simVoucherKode.trim() || undefined,
        isMember: simIsMember,
      });
      setSimResult(res.data);
    } catch (err: unknown) {
      setToast({
        kind: "err",
        text: err instanceof Error ? err.message : "Simulasi harga gagal dijalankan.",
      });
    } finally {
      setSimLoading(false);
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      const now = new Date();
      const end = new Date(now.getTime() + Math.max(1, Number(ruleEndDays) || 30) * 86_400_000);
      await api.promos.createRule({
        nama: ruleNama.trim(),
        tipe: ruleTipe,
        tipePotongan: rulePotongan,
        nilai: Number(ruleNilai),
        minQty: Math.max(1, Number(ruleMinQty) || 1),
        produkId: ruleProdukId ? Number(ruleProdukId) : null,
        berlakuMulai: now.toISOString(),
        berlakuSampai: end.toISOString(),
        bolehDigabung: ruleStackable,
        aktif: true,
      });
      setModalMode("closed");
      setRuleNama("");
      setToast({ kind: "ok", text: "Promo baru berhasil ditambahkan." });
      await loadAll();
    } catch (err: unknown) {
      setToast({ kind: "err", text: err instanceof Error ? err.message : "Gagal menyimpan promo." });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      const now = new Date();
      const end = new Date(now.getTime() + Math.max(1, Number(vEndDays) || 30) * 86_400_000);
      await api.promos.createVoucher({
        kode: vKode.trim().toUpperCase(),
        nama: vNama.trim(),
        tipePotongan: vPotongan,
        nilai: Number(vNilai),
        minBelanja: Math.max(0, Number(vMinBelanja) || 0),
        berlakuMulai: now.toISOString(),
        berlakuSampai: end.toISOString(),
        bolehDigabung: vStackable,
        aktif: true,
      });
      setModalMode("closed");
      setVKode("");
      setVNama("");
      setToast({ kind: "ok", text: "Voucher toko berhasil dibuat." });
      await loadAll();
    } catch (err: unknown) {
      setToast({ kind: "err", text: err instanceof Error ? err.message : "Gagal menyimpan voucher." });
    } finally {
      setSaving(false);
    }
  };

  const toggleRuleActive = async (rule: PromoRuleItem) => {
    try {
      await api.promos.updateRule(rule.id, { aktif: !rule.aktif });
      setRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, aktif: !r.aktif } : r)));
    } catch {
      setToast({ kind: "err", text: "Gagal mengubah status promo." });
    }
  };

  const toggleVoucherActive = async (voucher: VoucherItem) => {
    try {
      await api.promos.updateVoucher(voucher.id, { aktif: !voucher.aktif });
      setVouchers((prev) =>
        prev.map((v) => (v.id === voucher.id ? { ...v, aktif: !v.aktif } : v))
      );
    } catch {
      setToast({ kind: "err", text: "Gagal mengubah status voucher." });
    }
  };

  const deleteRule = async (id: number) => {
    if (!window.confirm("Hapus aturan promo ini?")) return;
    try {
      await api.promos.deleteRule(id);
      setRules((prev) => prev.filter((r) => r.id !== id));
    } catch {
      setToast({ kind: "err", text: "Gagal menghapus promo." });
    }
  };

  const deleteVoucher = async (id: number) => {
    if (!window.confirm("Hapus voucher ini?")) return;
    try {
      await api.promos.deleteVoucher(id);
      setVouchers((prev) => prev.filter((v) => v.id !== id));
    } catch {
      setToast({ kind: "err", text: "Gagal menghapus voucher." });
    }
  };

  const visibleRules = useMemo(() => {
    if (activeTab === "VOUCHER") return [];
    if (activeTab === "ALL") return rules;
    return rules.filter((r) => r.tipe === activeTab);
  }, [activeTab, rules]);

  const showVouchers = activeTab === "ALL" || activeTab === "VOUCHER";

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#1565F5]">
            Khusus Super Admin · Guardrail Harga Minimum Aktif
          </p>
          <h1 className="text-[24px] font-bold tracking-[-0.02em] text-[#111827]">
            Pusat Promo &amp; Voucher SOJU
          </h1>
          <p className="text-[14px] text-slate-600">
            Kelola diskon produk, flash sale, harga grosir, diskon member, dan voucher toko dengan perlindungan batas harga minimum otomatis.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setModalMode("rule")}
            className="inline-flex min-h-11 items-center rounded-xl bg-[#1565F5] px-4 text-[14px] font-semibold text-white transition hover:bg-[#0B57D0]"
          >
            + Buat Promo Baru
          </button>
          <button
            type="button"
            onClick={() => setModalMode("voucher")}
            className="inline-flex min-h-11 items-center rounded-xl border border-[#1E3A8A] bg-white px-4 text-[14px] font-semibold text-[#1E3A8A] transition hover:bg-[#EEF4FF]"
          >
            + Buat Voucher Toko
          </button>
        </div>
      </div>

      {/* Underline Sub-Tabs ala Shopee Seller & Video Referensi */}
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

      {/* Grid Utama + Panel Simulator Harga Live */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-5 xl:col-span-8">
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-[14px] text-slate-500">
              Memuat promo &amp; voucher…
            </div>
          ) : (
            <>
              {activeTab !== "VOUCHER" && (
                <section className="space-y-3">
                  <h2 className="text-[16px] font-bold text-[#111827]">
                    Aturan Promo ({visibleRules.length})
                  </h2>
                  {visibleRules.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-[14px] text-slate-500">
                      Belum ada promo di kategori ini. Klik <strong>+ Buat Promo Baru</strong> untuk mulai.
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
                                {rule.minQty > 1 ? ` · Min. ${rule.minQty} pcs` : ""}
                              </p>
                            </div>

                            {/* Toggle iOS */}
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
                              {rule.bolehDigabung ? "Boleh digabung" : "Eksklusif (pilih termurah)"}
                              {rule.produk ? ` · ${rule.produk.namaBarang}` : " · Semua Menu"}
                            </span>
                            <button
                              type="button"
                              onClick={() => void deleteRule(rule.id)}
                              className="font-semibold text-red-600 hover:underline"
                            >
                              Hapus
                            </button>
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
                      Belum ada voucher toko. Klik <strong>+ Buat Voucher Toko</strong>.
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
                              <h3 className="mt-1.5 text-[15px] font-bold text-[#111827]">{v.nama}</h3>
                              <p className="mt-1 text-[14px] font-extrabold text-emerald-700">
                                {v.tipePotongan === "PERSEN" ? `Diskon ${v.nilai}%` : `Potong ${formatRp(v.nilai)}`}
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
                              {v.bolehDigabung ? "Boleh digabung" : "Tidak digabung"} · Dipakai {v.terpakai}×
                            </span>
                            <button
                              type="button"
                              onClick={() => void deleteVoucher(v.id)}
                              className="font-semibold text-red-600 hover:underline"
                            >
                              Hapus
                            </button>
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

        {/* Panel Kanan: Simulator Harga Live + Guardrail Harga Minimum */}
        <aside className="flex flex-col gap-4 self-start rounded-3xl border border-slate-200 bg-white p-5 xl:col-span-4">
          <div>
            <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#1565F5]">
              Simulator Harga Live
            </p>
            <h2 className="text-[17px] font-bold text-[#111827]">Uji Harga Coret &amp; Batas Minimum</h2>
            <p className="mt-1 text-[13px] text-slate-600">
              Coba simulasi sebelum promo tayang untuk memastikan harga jual tidak tembus di bawah modal/minimum.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
              Harga Normal (Rp)
              <input
                type="number"
                value={simHargaNormal}
                onChange={(e) => setSimHargaNormal(e.target.value)}
                className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px] tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
              Harga Minimum (Rp)
              <input
                type="number"
                value={simHargaMin}
                onChange={(e) => setSimHargaMin(e.target.value)}
                className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px] tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
              Jumlah (Qty)
              <input
                type="number"
                min={1}
                value={simQty}
                onChange={(e) => setSimQty(e.target.value)}
                className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px] tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
              Kode Voucher
              <input
                type="text"
                value={simVoucherKode}
                onChange={(e) => setSimVoucherKode(e.target.value.toUpperCase())}
                placeholder="Opsional"
                className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px] uppercase"
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-[13.5px] font-semibold text-slate-700">
            <span>Simulasi sebagai Member</span>
            <input
              type="checkbox"
              checked={simIsMember}
              onChange={(e) => setSimIsMember(e.target.checked)}
              className="size-5 accent-[#10B981]"
            />
          </label>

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
                <span className={simResult.totalDiskon > 0 ? "line-through text-slate-400 tabular-nums" : "font-semibold tabular-nums"}>
                  {formatRp(simResult.subtotalNormal)}
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="font-bold text-[#111827]">Harga Akhir</span>
                <span className="text-[20px] font-extrabold tabular-nums text-[#1565F5]">
                  {formatRp(simResult.totalAkhir)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Total Potongan</span>
                <span className="font-semibold tabular-nums">− {formatRp(simResult.totalDiskon)}</span>
              </div>
              {simResult.terkunciHargaMinimum && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] font-semibold text-amber-800">
                  Guardrail Aktif: harga tertahan aman di batas minimum {formatRp(simResult.totalHargaMinimum)}.
                </p>
              )}
              {simResult.alasanVoucherDitolak && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] text-red-700">
                  {simResult.alasanVoucherDitolak}
                </p>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Modal Buat Promo / Voucher */}
      {modalMode !== "closed" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-[480px] rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[19px] font-bold text-[#111827]">
                {modalMode === "rule" ? "Buat Aturan Promo Baru" : "Buat Voucher Toko Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode("closed")}
                className="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            {modalMode === "rule" ? (
              <form onSubmit={handleSaveRule} className="flex flex-col gap-3.5">
                <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                  Nama Promo
                  <input
                    required
                    value={ruleNama}
                    onChange={(e) => setRuleNama(e.target.value)}
                    placeholder="Mis. Promo Gajian Frozen 10%"
                    className="h-11 rounded-xl border border-slate-300 px-3 text-[14px]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Jenis Promo
                    <select
                      value={ruleTipe}
                      onChange={(e) => setRuleTipe(e.target.value as PromoRuleType)}
                      className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px]"
                    >
                      <option value="PROMO_PUBLIK">Diskon Produk</option>
                      <option value="FLASH_SALE">Flash Sale</option>
                      <option value="GROSIR">Harga Grosir</option>
                      <option value="MEMBER">Diskon Member</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Bentuk Potongan
                    <select
                      value={rulePotongan}
                      onChange={(e) => setRulePotongan(e.target.value as PromoDiscountKind)}
                      className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px]"
                    >
                      <option value="PERSEN">Persen (%)</option>
                      <option value="NOMINAL">Nominal (Rp)</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Nilai
                    <input
                      type="number"
                      required
                      min={1}
                      value={ruleNilai}
                      onChange={(e) => setRuleNilai(e.target.value)}
                      className="h-11 rounded-xl border border-slate-300 px-3 text-[14px]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Min. Qty
                    <input
                      type="number"
                      min={1}
                      value={ruleMinQty}
                      onChange={(e) => setRuleMinQty(e.target.value)}
                      className="h-11 rounded-xl border border-slate-300 px-3 text-[14px]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Durasi (Hari)
                    <input
                      type="number"
                      min={1}
                      value={ruleEndDays}
                      onChange={(e) => setRuleEndDays(e.target.value)}
                      className="h-11 rounded-xl border border-slate-300 px-3 text-[14px]"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                  Target Produk
                  <select
                    value={ruleProdukId}
                    onChange={(e) => setRuleProdukId(e.target.value)}
                    className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px]"
                  >
                    <option value="">Semua Menu Frozen Food</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.namaBarang}
                      </option>
                    ))}
                  </select>
                </label>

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
                  {saving ? "Menyimpan…" : "Simpan Promo"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSaveVoucher} className="flex flex-col gap-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Kode Voucher
                    <input
                      required
                      value={vKode}
                      onChange={(e) => setVKode(e.target.value.toUpperCase())}
                      placeholder="SOJUHEMAT"
                      className="h-11 rounded-xl border border-slate-300 px-3 font-mono text-[14px] uppercase"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Durasi (Hari)
                    <input
                      type="number"
                      min={1}
                      value={vEndDays}
                      onChange={(e) => setVEndDays(e.target.value)}
                      className="h-11 rounded-xl border border-slate-300 px-3 text-[14px]"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                  Nama Voucher
                  <input
                    required
                    value={vNama}
                    onChange={(e) => setVNama(e.target.value)}
                    placeholder="Potongan Spesial Akhir Pekan"
                    className="h-11 rounded-xl border border-slate-300 px-3 text-[14px]"
                  />
                </label>

                <div className="grid grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Tipe
                    <select
                      value={vPotongan}
                      onChange={(e) => setVPotongan(e.target.value as PromoDiscountKind)}
                      className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px]"
                    >
                      <option value="NOMINAL">Nominal</option>
                      <option value="PERSEN">Persen</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Nilai
                    <input
                      type="number"
                      required
                      min={1}
                      value={vNilai}
                      onChange={(e) => setVNilai(e.target.value)}
                      className="h-11 rounded-xl border border-slate-300 px-3 text-[14px]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                    Min. Belanja
                    <input
                      type="number"
                      min={0}
                      value={vMinBelanja}
                      onChange={(e) => setVMinBelanja(e.target.value)}
                      className="h-11 rounded-xl border border-slate-300 px-3 text-[14px]"
                    />
                  </label>
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-[13.5px] font-semibold text-slate-700">
                  <span>Boleh digabung dengan promo produk</span>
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
                  {saving ? "Menyimpan…" : "Simpan Voucher"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
