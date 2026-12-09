import type { HeroBannerSlideItem } from "@/lib/api";

export interface HeroHeadlineContent {
  judul?: string | null;
  subJudul?: string | null;
  konten?: string | null;
}

export interface HeroProductPromo {
  tipe?: string | null;
  badgeLabel?: string | null;
  namaAturan?: string | null;
  hargaNormal?: number | string | null;
  hargaPromo?: number | string | null;
  diskonNominal?: number | string | null;
  berlakuSampai?: string | null;
  grosirHint?: string | null;
}

export interface HeroProductItem {
  id: number;
  namaBarang: string;
  deskripsi?: string | null;
  hargaDefault?: number | string | null;
  gambar?: string | null;
  promo?: HeroProductPromo | null;
}

export type HeroSlide =
  | { id: string; kind: "cms" }
  | { id: string; kind: "photo_banner"; banner: HeroBannerSlideItem }
  | {
      id: string;
      kind: "flash_sale";
      product: HeroProductItem;
      endIso: string | null;
    };

export function formatCountdown(targetIso?: string | null, nowMs?: number): string | null {
  if (!targetIso) return null;
  const end = new Date(targetIso).getTime();
  if (!Number.isFinite(end)) return null;
  const diff = end - (nowMs ?? Date.now());
  if (diff <= 0) return null;
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return days > 0
    ? `${days}h ${pad(hours)}:${pad(mins)}:${pad(secs)}`
    : `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}
