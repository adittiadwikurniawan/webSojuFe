import Link from "next/link";
import { Sparkles } from "@/components/ui/Icons";
import { ProductVisual } from "../ProductVisual";
import type { HeroHeadlineContent, HeroProductItem } from "./types";

interface HeroCmsSlideProps {
  headline: HeroHeadlineContent | null;
  heroItem: HeroProductItem | null;
  hasCarousel: boolean;
  onSelectProduct: (product: HeroProductItem) => void;
}

export function HeroCmsSlide({
  headline,
  heroItem,
  hasCarousel,
  onSelectProduct,
}: HeroCmsSlideProps) {
  return (
    <div
      className={`grid h-full grid-cols-1 items-center gap-7 rounded-[28px] border border-[#E2E7FF] bg-white p-6 shadow-[0_14px_38px_-18px_rgba(0,35,111,0.16)] sm:p-8 lg:grid-cols-12 lg:p-10 ${
        hasCarousel ? "pb-14 sm:pb-14 lg:pb-14" : ""
      }`}
    >
      <div className="flex flex-col gap-5 lg:col-span-7">
        <div className="inline-flex w-fit items-center gap-2 rounded-full bg-[#EAEDFF] px-3.5 py-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#1565F5]" />
          <span className="text-[12.5px] font-semibold text-[#00236F]">
            Masakan Segar &amp; Frozen Food Pilihan SOJU
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="whitespace-pre-line text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#00236F] sm:text-[40px] lg:text-[42px]">
            {headline?.judul || "Sajian Lezat & Frozen Food Higienis dari Dapur SOJU"}
          </h1>
          {headline?.subJudul && (
            <p className="whitespace-pre-line text-[16.5px] font-semibold text-[#006C4A] sm:text-[17px]">
              {headline.subJudul}
            </p>
          )}
        </div>

        <p className="max-w-[50ch] whitespace-pre-line text-[14.5px] leading-[24px] text-[#444651] sm:text-[15px] sm:leading-[25px]">
          {headline?.konten ||
            "Dibuat dari bahan pilihan segar tanpa pengawet sintetik, praktis disiapkan kapan saja untuk keluarga di rumah."}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/customer/menu"
            className="c-press inline-flex h-12 items-center justify-center rounded-full bg-[#1565F5] px-7 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#0B57D0] active:scale-[0.98]"
          >
            Lihat Semua Menu
          </Link>
          {heroItem && (
            <button
              type="button"
              onClick={() => onSelectProduct(heroItem)}
              className="c-press inline-flex h-12 items-center justify-center rounded-full border border-[#DAE2FD] bg-white px-6 text-[14.5px] font-semibold text-[#00236F] transition hover:bg-[#F5F8FF] active:scale-[0.98]"
            >
              Pesan {heroItem.namaBarang}
            </button>
          )}
        </div>
      </div>

      {heroItem && (
        <div className="lg:col-span-5">
          <button
            type="button"
            onClick={() => onSelectProduct(heroItem)}
            aria-label={`Pesan ${heroItem.namaBarang}`}
            className="group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#F2F3FF]"
          >
            <ProductVisual
              src={heroItem.gambar}
              alt={heroItem.namaBarang}
              eager
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#001B54]/85 via-[#001B54]/30 to-transparent p-4 text-left text-white">
              <span className="inline-block rounded-full bg-[#82F5C1] px-2.5 py-0.5 text-[11px] font-bold text-[#00236F]">
                Menu Unggulan
              </span>
              <p className="mt-1 text-base font-bold">{heroItem.namaBarang}</p>
              <p className="text-sm font-semibold text-blue-100 tabular-nums">
                Rp {Number(heroItem.hargaDefault || 0).toLocaleString("id-ID")}
              </p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
