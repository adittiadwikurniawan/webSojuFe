import type { ChipOption } from "./types";

type DataTabsProps = {
  loading: boolean;
  tabs: ChipOption[];
  value: string;
  onChange: (id: string) => void;
};

/** 2 tab underline tetap 1 baris (Catatan Keuangan | Catatan & Pendataan) — tidak pernah wrap ke baris kedua. */
export function DataTabs({ loading, tabs, value, onChange }: DataTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Pilih tampilan catatan"
      className="flex items-center gap-1 border-b border-line"
    >
      {loading ? (
        <span className="px-3 py-3 text-[14px] font-medium text-faint">Memuat tampilan...</span>
      ) : (
        tabs.map((t) => {
          const active = t.id === value;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(t.id)}
              className={
                "relative inline-flex min-h-[44px] items-center whitespace-nowrap px-4 text-[14.5px] font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20 " +
                (active
                  ? "text-brand"
                  : "text-muted hover:text-navy")
              }
            >
              {t.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 -bottom-px h-[2.5px] rounded-full bg-brand"
                />
              )}
            </button>
          );
        })
      )}
    </div>
  );
}
