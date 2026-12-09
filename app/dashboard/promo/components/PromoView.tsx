"use client";

import { Sparkles, Tag, Ticket } from "@/components/ui/Icons";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { PageErrorCard } from "@/components/ui/PageErrorCard";
import { PromoRuleModal } from "./PromoRuleModal";
import { PromoRulesTab } from "./PromoRulesTab";
import { PromoSimulatorCard } from "./PromoSimulatorCard";
import { PromoVoucherModal } from "./PromoVoucherModal";
import { PromoVouchersTab } from "./PromoVouchersTab";
import { PROMO_TABS } from "./types";
import { usePromoData } from "./usePromoData";

export function PromoView() {
  const p = usePromoData();

  return (
    <div className="flex flex-col gap-6">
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
            onClick={() => p.openCreateRule()}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#1565F5] px-4 text-[14px] font-semibold text-white transition hover:bg-[#0B57D0]"
          >
            <Tag className="h-4 w-4" />
            Buat Promo Baru
          </button>
          <button
            type="button"
            onClick={() => p.openCreateVoucher()}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-[14px] font-semibold text-[#1E3A8A] transition hover:bg-slate-50"
          >
            <Ticket className="h-4 w-4" />
            Buat Voucher Toko
          </button>
        </div>
      </div>

      {/* Template Cepat 1-Klik */}
      <div className="rounded-2xl border border-[#DCE6FF] bg-[#F4F7FF] p-4">
        <div className="mb-2.5 flex items-center gap-2 text-[13px] font-bold text-[#1E3A8A]">
          <Sparkles className="h-4 w-4 text-[#1565F5]" />
          Template Promo Cepat (Klik untuk langsung isi form):
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              p.openCreateRule({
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
              p.openCreateRule({
                nama: "Harga Grosir Hemat Beli 5+",
                tipe: "GROSIR",
                potongan: "PERSEN",
                nilai: 10,
                minQty: 5,
                endDays: 30,
              })
            }
            className="rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
          >
            📦 Harga Grosir Beli 5+ (-10%)
          </button>
          <button
            type="button"
            onClick={() =>
              p.openCreateVoucher({
                kode: "SOJUHEMAT10",
                nama: "Voucher Belanja Hemat 10Rb",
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
        {PROMO_TABS.map((t) => {
          const active = p.activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => p.setActiveTab(t.id)}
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

      {p.toast && (
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-[14px] font-medium ${
            p.toast.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span>{p.toast.text}</span>
          <button type="button" onClick={() => p.setToast(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-5 xl:col-span-8">
          {p.loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-[14px] text-slate-500">
              Memuat promo &amp; voucher…
            </div>
          ) : p.loadError ? (
            <PageErrorCard
              title="Pusat Promo belum berhasil dimuat"
              message={p.loadError}
              onRetry={() => void p.loadAll()}
            />
          ) : (
            <>
              {p.activeTab !== "VOUCHER" && (
                <PromoRulesTab
                  rules={p.visibleRules}
                  onToggleActive={(rule) => void p.toggleRuleActive(rule)}
                  onEdit={p.openEditRule}
                  onDelete={(id) => void p.deleteRule(id)}
                />
              )}
              {p.showVouchers && (
                <PromoVouchersTab
                  vouchers={p.vouchers}
                  onToggleActive={(v) => void p.toggleVoucherActive(v)}
                  onEdit={p.openEditVoucher}
                  onDelete={(id) => void p.deleteVoucher(id)}
                />
              )}
            </>
          )}
        </div>

        <PromoSimulatorCard
          products={p.products}
          simProductId={p.simProductId}
          simHargaNormal={p.simHargaNormal}
          simHargaMin={p.simHargaMin}
          simQty={p.simQty}
          simVoucherKode={p.simVoucherKode}
          simResult={p.simResult}
          simLoading={p.simLoading}
          simError={p.simError}
          onSelectProduct={p.handleSelectSimProduct}
          onChangeHargaNormal={p.setSimHargaNormal}
          onChangeHargaMin={p.setSimHargaMin}
          onChangeQty={p.setSimQty}
          onChangeVoucherKode={p.setSimVoucherKode}
          onDismissError={() => p.setSimError("")}
          onRunSimulation={() => void p.runSimulation()}
        />
      </div>

      {p.modalMode !== "closed" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="max-h-[92vh] w-full max-w-[500px] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[19px] font-bold text-[#111827]">
                {p.modalMode === "rule"
                  ? p.editingRuleId
                    ? "Ubah Aturan Promo"
                    : "Buat Aturan Promo Baru"
                  : p.editingVoucherId
                    ? "Ubah Voucher Toko"
                    : "Buat Voucher Toko Baru"}
              </h2>
              <button
                type="button"
                onClick={() => p.setModalMode("closed")}
                className="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <FormErrorCard
              title="Data belum dapat disimpan"
              message={p.modalError}
              onDismiss={() => p.setModalError("")}
              className="mb-4"
            />

            {p.modalMode === "rule" ? (
              <PromoRuleModal
                editingRuleId={p.editingRuleId}
                saving={p.saving}
                products={p.products}
                ruleNama={p.ruleNama}
                ruleTipe={p.ruleTipe}
                rulePotongan={p.rulePotongan}
                ruleNilai={p.ruleNilai}
                ruleMinQty={p.ruleMinQty}
                ruleProdukId={p.ruleProdukId}
                ruleStackable={p.ruleStackable}
                ruleEndDays={p.ruleEndDays}
                fieldErrors={p.fieldErrors}
                previewSampleNormal={p.previewSampleNormal}
                previewSampleAfter={p.previewSampleAfter}
                onChangeNama={(v) => {
                  p.setRuleNama(v);
                  p.setFieldErrors((prev) => ({ ...prev, ruleNama: "" }));
                }}
                onChangeTipe={(next) => {
                  p.setRuleTipe(next);
                  if (next === "GROSIR" && Number(p.ruleMinQty) < 2) {
                    p.setRuleMinQty("3");
                  }
                }}
                onChangePotongan={(next) => {
                  p.setRulePotongan(next);
                  p.setRuleNilai(next === "PERSEN" ? 10 : 5000);
                  p.setFieldErrors((prev) => ({ ...prev, ruleNilai: "" }));
                }}
                onChangeNilai={(v) => {
                  p.setRuleNilai(v);
                  p.setFieldErrors((prev) => ({ ...prev, ruleNilai: "" }));
                }}
                onChangeMinQty={(v) => {
                  p.setRuleMinQty(v);
                  p.setFieldErrors((prev) => ({ ...prev, ruleMinQty: "" }));
                }}
                onChangeProdukId={p.setRuleProdukId}
                onChangeStackable={p.setRuleStackable}
                onChangeEndDays={(v) => {
                  p.setRuleEndDays(v);
                  p.setFieldErrors((prev) => ({ ...prev, ruleEndDays: "" }));
                }}
                onSubmit={(e) => void p.handleSaveRule(e)}
              />
            ) : (
              <PromoVoucherModal
                editingVoucherId={p.editingVoucherId}
                saving={p.saving}
                vKode={p.vKode}
                vNama={p.vNama}
                vPotongan={p.vPotongan}
                vNilai={p.vNilai}
                vMinBelanja={p.vMinBelanja}
                vMaksPotongan={p.vMaksPotongan}
                vStackable={p.vStackable}
                vEndDays={p.vEndDays}
                fieldErrors={p.fieldErrors}
                onChangeKode={(v) => {
                  p.setVKode(v);
                  p.setFieldErrors((prev) => ({ ...prev, vKode: "" }));
                }}
                onChangeNama={(v) => {
                  p.setVNama(v);
                  p.setFieldErrors((prev) => ({ ...prev, vNama: "" }));
                }}
                onChangePotongan={(next) => {
                  p.setVPotongan(next);
                  p.setVNilai(next === "PERSEN" ? 10 : 10000);
                  p.setFieldErrors((prev) => ({ ...prev, vNilai: "" }));
                }}
                onChangeNilai={(v) => {
                  p.setVNilai(v);
                  p.setFieldErrors((prev) => ({ ...prev, vNilai: "" }));
                }}
                onChangeMinBelanja={p.setVMinBelanja}
                onChangeMaksPotongan={p.setVMaksPotongan}
                onChangeStackable={p.setVStackable}
                onChangeEndDays={(v) => {
                  p.setVEndDays(v);
                  p.setFieldErrors((prev) => ({ ...prev, vEndDays: "" }));
                }}
                onSubmit={(e) => void p.handleSaveVoucher(e)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
