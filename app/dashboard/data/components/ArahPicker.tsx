import { Icon } from "./Icon";

type ArahPickerProps = { value: string; onChange: (v: string) => void };

const CHOICES = [
  {
    value: "PEMASUKAN",
    label: "Pemasukan",
    desc: "Uang masuk ke kas",
    icon: "arrowUp" as const,
    activeClass: "border-ok bg-ok-tint text-ok-text ring-2 ring-ok/20",
    iconBg: "bg-ok/15 text-ok-text",
  },
  {
    value: "PENGELUARAN",
    label: "Pengeluaran",
    desc: "Uang keluar dari kas",
    icon: "arrowDown" as const,
    activeClass: "border-bad bg-bad-tint text-bad ring-2 ring-bad/20",
    iconBg: "bg-bad/15 text-bad",
  },
  {
    value: "PENDATAAN",
    label: "Tabel Pendataan",
    desc: "Catatan bebas (non-kas)",
    icon: "clipboard" as const,
    activeClass: "border-brand bg-[#eef4ff] text-brand ring-2 ring-brand/20",
    iconBg: "bg-brand/15 text-brand",
  },
] as const;

/** Pilihan tipe tabel yang jelas: Pemasukan / Pengeluaran / Tabel Pendataan. */
export function ArahPicker({ value, onChange }: ArahPickerProps) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-bold text-ink">
        Tipe Data / Tabel <span className="text-bad">*</span>
      </span>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {CHOICES.map((o) => {
          const active = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              className={
                "flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition " +
                (active
                  ? o.activeClass
                  : "border-line bg-white text-body hover:border-brand/40 hover:bg-app/60")
              }
            >
              <span
                className={
                  "flex size-7 items-center justify-center rounded-lg " +
                  (active ? o.iconBg : "bg-field text-faint")
                }
              >
                <Icon name={o.icon} size={15} stroke={2.2} />
              </span>
              <span className="text-[13px] font-bold leading-tight text-ink">{o.label}</span>
              <span className="text-[11px] leading-snug text-faint">{o.desc}</span>
            </button>
          );
        })}
      </div>
      <p className="rounded-xl bg-field px-3 py-2 text-[11.5px] leading-relaxed text-body">
        {value === "PENDATAAN" ? (
          <>
            <strong className="text-navy">Tabel Pendataan</strong> tersimpan terpisah di menu{" "}
            <strong className="text-navy">Pendataan</strong> — cocok untuk stok supermarket, stock opname, atau catatan
            bebas tanpa memengaruhi saldo kas, dan bisa di-export ke Excel.
          </>
        ) : (
          <>
            <strong className="text-ink">Pemasukan / Pengeluaran</strong> otomatis masuk pembukuan &amp; menghitung saldo kas.
            Pilih <strong className="text-brand">Tabel Pendataan</strong> jika ingin tabel catatan bebas di luar kas.
          </>
        )}
      </p>
    </div>
  );
}
