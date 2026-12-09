import Link from "next/link";
import { getImageUrl, type HeroBannerSlideItem } from "@/lib/api";

interface HeroPhotoBannerSlideProps {
  banner: HeroBannerSlideItem;
}

export function HeroPhotoBannerSlide({ banner }: HeroPhotoBannerSlideProps) {
  const hasCaption = Boolean(banner.judul?.trim() || banner.subJudul?.trim());
  const resolvedSrc = getImageUrl(banner.imageUrl);
  const targetHref = banner.ctaUrl?.trim() || "/customer/menu";

  return (
    <div className="relative h-full min-h-[290px] overflow-hidden rounded-[28px] border border-[#E2E7FF] bg-[#001B54] shadow-[0_18px_42px_-18px_rgba(0,35,111,0.34)] sm:min-h-[360px] lg:min-h-[390px]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={resolvedSrc}
        alt={banner.judul || "Banner Promosi SOJU"}
        className="absolute inset-0 h-full w-full object-cover"
      />
      {hasCaption && (
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#001645]/88 via-[#001645]/35 to-transparent p-6 pb-14 text-white sm:p-8 sm:pb-14 lg:p-10 lg:pb-14">
          <div className="max-w-2xl space-y-2">
            {banner.judul?.trim() && (
              <h2 className="text-[26px] font-extrabold leading-[1.12] tracking-[-0.025em] sm:text-[36px]">
                {banner.judul}
              </h2>
            )}
            {banner.subJudul?.trim() && (
              <p className="max-w-[54ch] text-[14.5px] leading-relaxed text-blue-100 sm:text-[15.5px]">
                {banner.subJudul}
              </p>
            )}
            <div className="pt-2">
              <Link
                href={targetHref}
                className="c-press inline-flex h-11 items-center justify-center rounded-full bg-white px-6 text-[14px] font-bold text-[#00236F] shadow-md transition hover:bg-blue-50 active:scale-[0.98]"
              >
                {banner.ctaLabel?.trim() || "Lihat Menu"} →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
