"use client";

import { Flame, ShoppingBag, Sparkles, Tag, Truck } from "@/components/ui/Icons";

export type CustomerHomeCategory =
  | "semua"
  | "promo"
  | "unggulan"
  | "hemat";

interface CategoryIconRowProps {
  selected: CustomerHomeCategory;
  promoCount: number;
  onSelect: (category: CustomerHomeCategory) => void;
}

const CATEGORIES: Array<{
  id: CustomerHomeCategory;
  label: string;
  renderIcon: (active: boolean) => React.ReactNode;
}> = [
  {
    id: "semua",
    label: "Semua Menu",
    renderIcon: (active) => (
      <ShoppingBag className={`size-5 ${active ? "text-white" : "text-[#1E3A8A]"}`} />
    ),
  },
  {
    id: "promo",
    label: "Sedang Promo",
    renderIcon: (active) => (
      <Flame className={`size-5 ${active ? "text-white" : "text-[#DC2626]"}`} />
    ),
  },
  {
    id: "unggulan",
    label: "Favorit SOJU",
    renderIcon: (active) => (
      <Sparkles className={`size-5 ${active ? "text-white" : "text-[#1565F5]"}`} />
    ),
  },
  {
    id: "hemat",
    label: "Grosir & Hemat",
    renderIcon: (active) => (
      <Tag className={`size-5 ${active ? "text-white" : "text-[#0F766E]"}`} />
    ),
  },
];

export function CategoryIconRow({
  selected,
  promoCount,
  onSelect,
}: CategoryIconRowProps) {
  return (
    <section className="bg-[#FAF8FF] py-3" aria-label="Kategori menu SOJU">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-6">
        <div className="flex items-stretch gap-3 overflow-x-auto pb-1 sm:gap-4">
          {CATEGORIES.map((cat) => {
            const active = selected === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelect(cat.id)}
                className="group flex shrink-0 flex-col items-center gap-2 rounded-2xl px-2 py-1 text-center transition focus-visible:outline-2 focus-visible:outline-[#1565F5]"
              >
                <span
                  className={`relative flex size-12 items-center justify-center rounded-2xl border transition-all duration-200 ${
                    active
                      ? "border-[#1565F5] bg-[#1565F5] shadow-[0_8px_20px_-6px_rgba(21,101,245,0.5)]"
                      : "border-[#E2E7FF] bg-white group-hover:border-[#B4C6FC] group-hover:bg-[#F2F5FF]"
                  }`}
                >
                  {cat.renderIcon(active)}
                  {cat.id === "promo" && promoCount > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-extrabold text-white shadow-xs">
                      {promoCount}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[12.5px] whitespace-nowrap transition-colors ${
                    active ? "font-bold text-[#00236F]" : "font-medium text-[#444651]"
                  }`}
                >
                  {cat.label}
                </span>
              </button>
            );
          })}

          <div className="hidden items-center gap-2.5 rounded-2xl border border-[#E2E7FF] bg-white px-4 py-2 text-left sm:ml-auto sm:flex">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#1565F5]">
              <Truck className="size-4" />
            </span>
            <div>
              <p className="text-[12px] font-bold text-[#00236F]">Ongkir Rp 0</p>
              <p className="text-[11px] text-[#757682]">Antar / Ambil di Toko</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
