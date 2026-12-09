import Link from "next/link";
import { Clock, Flame } from "@/components/ui/Icons";
import { ProductVisual } from "../ProductVisual";
import { formatCountdown, type HeroProductItem } from "./types";

interface HeroFlashSaleSlideProps {
  product: HeroProductItem;
  endIso: string | null;
  nowMs: number;
  onSelectProduct: (product: HeroProductItem) => void;
}

export function HeroFlashSaleSlide({
  product,
  endIso,
  nowMs,
  onSelectProduct,
}: HeroFlashSaleSlideProps) {
  const promo = product.promo;
  const normalPrice = Number(promo?.hargaNormal ?? product.hargaDefault ?? 0);
  const promoPrice = Number(promo?.hargaPromo ?? normalPrice);
  const countdown = formatCountdown(endIso, nowMs);

  return (
    <div className="relative h-full overflow-hidden rounded-[28px] bg-gradient-to-br from-[#00236F] via-[#1346B8] to-[#1565F5] p-6 pb-14 text-white shadow-[0_20px_50px_-16px_rgba(0,35,111,0.42)] sm:p-8 sm:pb-14 lg:p-10 lg:pb-14">
      <div className="grid h-full grid-cols-1 items-center gap-7 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="soju-shimmer-badge inline-flex items-center gap-1.5 rounded-full bg-red-500 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-white shadow-sm">
              <Flame className="h-3.5 w-3.5" />
              {promo?.badgeLabel || "Flash Sale"}
            </span>
            {countdown && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/20 tabular-nums backdrop-blur-xs">
                <Clock className="h-3.5 w-3.5 text-[#82F5C1]" />
                Berakhir dalam {countdown}
              </span>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-200">
              {promo?.namaAturan || "Flash Sale Terbatas Hari Ini"}
            </p>
            <h2 className="mt-1.5 text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] sm:text-[38px] lg:text-[42px]">
              {product.namaBarang}
            </h2>
            {product.deskripsi && (
              <p className="mt-2.5 max-w-[50ch] line-clamp-2 text-[14.5px] leading-relaxed text-blue-100">
                {product.deskripsi}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-[28px] font-extrabold tabular-nums text-[#82F5C1] sm:text-[32px]">
              Rp {promoPrice.toLocaleString("id-ID")}
            </span>
            <span className="text-[16px] font-medium line-through tabular-nums text-blue-200/80">
              Rp {normalPrice.toLocaleString("id-ID")}
            </span>
            {promo?.grosirHint && (
              <span className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                {promo.grosirHint}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onSelectProduct(product)}
              className="c-press inline-flex h-12 items-center justify-center rounded-full bg-white px-7 text-[15px] font-bold text-[#00236F] shadow-md transition hover:bg-blue-50 active:scale-[0.98]"
            >
              Pesan Sekarang →
            </button>
            <Link
              href="/customer/menu"
              className="c-press inline-flex h-12 items-center justify-center rounded-full border border-white/30 bg-white/10 px-6 text-[14.5px] font-semibold text-white transition hover:bg-white/20 active:scale-[0.98]"
            >
              Lihat Semua Menu
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5">
          <button
            type="button"
            onClick={() => onSelectProduct(product)}
            aria-label={`Pesan ${product.namaBarang}`}
            className="group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-white/10 ring-2 ring-white/25 transition hover:ring-white/60"
          >
            <ProductVisual
              src={product.gambar}
              alt={product.namaBarang}
              eager
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          </button>
        </div>
      </div>
    </div>
  );
}
