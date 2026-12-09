import type { PromoDiscountKind } from "@/lib/api";
import { FieldErrorCard } from "@/components/ui/FieldErrorCard";
import { RupiahInput } from "@/components/ui/RupiahInput";

interface PromoVoucherModalProps {
  editingVoucherId: number | null;
  saving: boolean;
  vKode: string;
  vNama: string;
  vPotongan: PromoDiscountKind;
  vNilai: number;
  vMinBelanja: number;
  vMaksPotongan: number;
  vStackable: boolean;
  vEndDays: string;
  fieldErrors: Record<string, string>;
  onChangeKode: (v: string) => void;
  onChangeNama: (v: string) => void;
  onChangePotongan: (v: PromoDiscountKind) => void;
  onChangeNilai: (v: number) => void;
  onChangeMinBelanja: (v: number) => void;
  onChangeMaksPotongan: (v: number) => void;
  onChangeStackable: (v: boolean) => void;
  onChangeEndDays: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function PromoVoucherModal({
  editingVoucherId,
  saving,
  vKode,
  vNama,
  vPotongan,
  vNilai,
  vMinBelanja,
  vMaksPotongan,
  vStackable,
  vEndDays,
  fieldErrors,
  onChangeKode,
  onChangeNama,
  onChangePotongan,
  onChangeNilai,
  onChangeMinBelanja,
  onChangeMaksPotongan,
  onChangeStackable,
  onChangeEndDays,
  onSubmit,
}: PromoVoucherModalProps) {
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-[13px] font-semibold text-slate-700">
            Kode Voucher
          </label>
          <input
            value={vKode}
            onChange={(e) => onChangeKode(e.target.value.toUpperCase())}
            placeholder="SOJUHEMAT"
            className={`h-11 w-full rounded-xl border px-3 font-mono text-[14px] uppercase outline-none ${
              fieldErrors.vKode
                ? "border-red-300"
                : "border-slate-200 focus:border-[#1565F5]"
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
            onChange={(e) => onChangeEndDays(e.target.value)}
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
          onChange={(e) => onChangeNama(e.target.value)}
          placeholder="Potongan Spesial Akhir Pekan"
          className={`h-11 w-full rounded-xl border px-3 text-[14px] outline-none ${
            fieldErrors.vNama
              ? "border-red-300"
              : "border-slate-200 focus:border-[#1565F5]"
          }`}
        />
        <FieldErrorCard message={fieldErrors.vNama} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
          Bentuk Potongan
          <select
            value={vPotongan}
            onChange={(e) => onChangePotongan(e.target.value as PromoDiscountKind)}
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
                  onChange={(e) => onChangeNilai(Number(e.target.value) || 0)}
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
              onValueChange={onChangeNilai}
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
          onValueChange={onChangeMinBelanja}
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
            onValueChange={onChangeMaksPotongan}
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
          onChange={(e) => onChangeStackable(e.target.checked)}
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
  );
}
