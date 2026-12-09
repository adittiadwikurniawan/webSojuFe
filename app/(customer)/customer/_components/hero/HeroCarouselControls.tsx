import { ChevronLeft, ChevronRight } from "@/components/ui/Icons";
import type { HeroSlide } from "./types";

interface HeroCarouselControlsProps {
  slides: HeroSlide[];
  safeIndex: number;
  onSelect: (index: number) => void;
  onPrev: () => void;
  onNext: () => void;
}

export function HeroCarouselControls({
  slides,
  safeIndex,
  onSelect,
  onPrev,
  onNext,
}: HeroCarouselControlsProps) {
  const isLightSlide = slides[safeIndex]?.kind === "cms";

  return (
    <>
      <button
        type="button"
        onClick={onPrev}
        aria-label="Slide sebelumnya"
        className="c-press absolute -left-3 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#DAE2FD] bg-white/95 text-[#00236F] shadow-[0_8px_24px_-6px_rgba(0,35,111,0.3)] backdrop-blur-sm transition hover:bg-[#F2F5FF] active:scale-95 lg:inline-flex"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={onNext}
        aria-label="Slide berikutnya"
        className="c-press absolute -right-3 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#DAE2FD] bg-white/95 text-[#00236F] shadow-[0_8px_24px_-6px_rgba(0,35,111,0.3)] backdrop-blur-sm transition hover:bg-[#F2F5FF] active:scale-95 lg:inline-flex"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      {/* Dots indikator berada di bagian bawah-tengah DI DALAM kartu banner */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-20 flex items-center justify-center px-4">
        <div
          role="tablist"
          aria-label="Pilih slide banner"
          className={`pointer-events-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 backdrop-blur-md transition-colors ${
            isLightSlide
              ? "bg-[#EEF2FF]/90 ring-1 ring-[#C7D2FE]"
              : "bg-[#001645]/45 ring-1 ring-white/25"
          }`}
        >
          {slides.map((slide, index) => {
            const active = index === safeIndex;
            const label =
              slide.kind === "cms"
                ? `Slide ${index + 1}: Banner Beranda`
                : slide.kind === "photo_banner"
                  ? `Slide ${index + 1}: ${slide.banner.judul || "Banner Promosi"}`
                  : `Slide ${index + 1}: Flash Sale ${slide.product.namaBarang}`;

            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={label}
                onClick={() => onSelect(index)}
                className={`h-2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active
                    ? isLightSlide
                      ? "w-6 bg-[#1565F5]"
                      : "w-6 bg-white"
                    : isLightSlide
                      ? "w-2 bg-[#B4C6FC] hover:bg-[#7A98F8]"
                      : "w-2 bg-white/45 hover:bg-white/75"
                }`}
              />
            );
          })}
        </div>
      </div>
    </>
  );
}
