import type { PromoDiscountKind, PromoRuleType } from "@/lib/api";
import { FieldErrorCard } from "@/components/ui/FieldErrorCard";
import { RupiahInput } from "@/components/ui/RupiahInput";
import { formatRp, type PromoProductOption } from "./types";

interface PromoRuleModalProps {
  editingRuleId: number | null;
  saving: boolean;
  products: PromoProductOption[];
  ruleNama: string;
  ruleTipe: PromoRuleType;
  rulePotongan: PromoDiscountKind;
  ruleNilai: number;
  ruleMinQty: string;
  ruleProdukId: string;
  ruleStackable: boolean;
  ruleEndDays: string;
  fieldErrors: Record<string, string>;
  previewSampleNormal: number;
  previewSampleAfter: number;
  onChangeNama: (v: string) => void;
  onChangeTipe: (v: PromoRuleType) => void;
  onChangePotongan: (v: PromoDiscountKind) => void;
  onChangeNilai: (v: number) => void;
  onChangeMinQty: (v: string) => void;
  onChangeProdukId: (v: string) => void;
  onChangeStackable: (v: boolean) => void;
  onChangeEndDays: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function PromoRuleModal({
  editingRuleId,
  saving,
  products,
  ruleNama,
  ruleTipe,
  rulePotongan,
  ruleNilai,
  ruleMinQty,
  ruleProdukId,
  ruleStackable,
  ruleEndDays,
  fieldErrors,
  previewSampleNormal,
  previewSampleAfter,
  onChangeNama,
  onChangeTipe,
  onChangePotongan,
  onChangeNilai,
  onChangeMinQty,
  onChangeProdukId,
  onChangeStackable,
  onChangeEndDays,
  onSubmit,
}: PromoRuleModalProps) {
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5">
      <div>
        <label className="mb-1 block text-[13px] font-semibold text-slate-700">
          Nama Promo
        </label>
        <input
          value={ruleNama}
          onChange={(e) => onChangeNama(e.target.value)}
          placeholder="Mis. Promo Gajian Dimsum 15%"
          className={`h-11 w-full rounded-xl border px-3 text-[14px] outline-none ${
            fieldErrors.ruleNama
              ? "border-red-300"
              : "border-slate-200 focus:border-[#1565F5]"
          }`}
        />
        <FieldErrorCard message={fieldErrors.ruleNama} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
          Jenis Promo
          <select
            value={ruleTipe}
            onChange={(e) => onChangeTipe(e.target.value as PromoRuleType)}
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
            onChange={(e) => onChangePotongan(e.target.value as PromoDiscountKind)}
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
                  onChange={(e) => onChangeNilai(Number(e.target.value) || 0)}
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
              onValueChange={onChangeNilai}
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
            onChange={(e) => onChangeMinQty(e.target.value)}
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
            onChange={(e) => onChangeEndDays(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 px-3 text-[14px] outline-none focus:border-[#1565F5]"
          />
          <FieldErrorCard message={fieldErrors.ruleEndDays} />
        </div>

        <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
          Target Menu
          <select
            value={ruleProdukId}
            onChange={(e) => onChangeProdukId(e.target.value)}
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
          onChange={(e) => onChangeStackable(e.target.checked)}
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
  );
}
