import { Pencil, Trash2 } from "@/components/ui/Icons";
import type { PromoRuleItem } from "@/lib/api";
import { RULE_LABELS, formatRp } from "./types";

interface PromoRulesTabProps {
  rules: PromoRuleItem[];
  onToggleActive: (rule: PromoRuleItem) => void;
  onEdit: (rule: PromoRuleItem) => void;
  onDelete: (id: number) => void;
}

export function PromoRulesTab({
  rules,
  onToggleActive,
  onEdit,
  onDelete,
}: PromoRulesTabProps) {
  return (
    <section className="space-y-3">
      <h2 className="text-[16px] font-bold text-[#111827]">
        Aturan Promo ({rules.length})
      </h2>
      {rules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-[14px] text-slate-500">
          Belum ada promo di kategori ini. Klik <strong>Buat Promo Baru</strong> atau pakai template cepat di atas.
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {rules.map((rule) => (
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
                    onChange={() => onToggleActive(rule)}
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
                    onClick={() => onEdit(rule)}
                    className="inline-flex items-center gap-1 font-semibold text-[#1565F5] hover:underline"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(rule.id)}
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
