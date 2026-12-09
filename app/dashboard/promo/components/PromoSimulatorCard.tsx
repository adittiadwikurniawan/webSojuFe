import type { PricingSimulationResponse } from "@/lib/api";
import { FieldErrorCard } from "@/components/ui/FieldErrorCard";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { RupiahInput } from "@/components/ui/RupiahInput";
import { formatRp, type PromoProductOption } from "./types";

interface PromoSimulatorCardProps {
  products: PromoProductOption[];
  simProductId: string;
  simHargaNormal: number;
  simHargaMin: number;
  simQty: string;
  simVoucherKode: string;
  simResult: PricingSimulationResponse | null;
  simLoading: boolean;
  simError: string;
  onSelectProduct: (idStr: string) => void;
  onChangeHargaNormal: (val: number) => void;
  onChangeHargaMin: (val: number) => void;
  onChangeQty: (val: string) => void;
  onChangeVoucherKode: (val: string) => void;
  onDismissError: () => void;
  onRunSimulation: () => void;
}

export function PromoSimulatorCard({
  products,
  simProductId,
  simHargaNormal,
  simHargaMin,
  simQty,
  simVoucherKode,
  simResult,
  simLoading,
  simError,
  onSelectProduct,
  onChangeHargaNormal,
  onChangeHargaMin,
  onChangeQty,
  onChangeVoucherKode,
  onDismissError,
  onRunSimulation,
}: PromoSimulatorCardProps) {
  return (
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
          onChange={(e) => onSelectProduct(e.target.value)}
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
            onValueChange={onChangeHargaNormal}
            placeholder="30.000"
          />
        </div>
        <div>
          <span className="mb-1 block text-[13px] font-semibold text-slate-700">
            Batas Harga Terendah (Anti-Rugi)
          </span>
          <RupiahInput
            value={simHargaMin}
            onValueChange={onChangeHargaMin}
            placeholder="0"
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
            onChange={(e) => onChangeQty(e.target.value)}
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-[14px] tabular-nums"
          />
        </label>
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
          Kode Voucher
          <input
            type="text"
            value={simVoucherKode}
            onChange={(e) => onChangeVoucherKode(e.target.value.toUpperCase())}
            placeholder="Opsional"
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-mono text-[13.5px] uppercase"
          />
        </label>
      </div>

      <FormErrorCard message={simError} onDismiss={onDismissError} />

      <button
        type="button"
        disabled={simLoading}
        onClick={onRunSimulation}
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
  );
}
