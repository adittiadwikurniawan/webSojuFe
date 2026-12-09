import { Pencil, Trash2 } from "@/components/ui/Icons";
import type { VoucherItem } from "@/lib/api";
import { formatRp } from "./types";

interface PromoVouchersTabProps {
  vouchers: VoucherItem[];
  onToggleActive: (voucher: VoucherItem) => void;
  onEdit: (voucher: VoucherItem) => void;
  onDelete: (id: number) => void;
}

export function PromoVouchersTab({
  vouchers,
  onToggleActive,
  onEdit,
  onDelete,
}: PromoVouchersTabProps) {
  return (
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
                    onChange={() => onToggleActive(v)}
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
                    onClick={() => onEdit(v)}
                    className="inline-flex items-center gap-1 font-semibold text-[#1565F5] hover:underline"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(v.id)}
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
  );
}
