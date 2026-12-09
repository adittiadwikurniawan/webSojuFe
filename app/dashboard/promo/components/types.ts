import type { PromoRuleType } from "@/lib/api";

export type PromoTab = "ALL" | "PROMO_PUBLIK" | "FLASH_GROSIR" | "VOUCHER";

export interface PromoProductOption {
  id: number;
  namaBarang: string;
  hargaDefault: number;
  hargaMinimum?: number;
}

export const PROMO_TABS: Array<{ id: PromoTab; label: string }> = [
  { id: "ALL", label: "Semua" },
  { id: "PROMO_PUBLIK", label: "Diskon Menu" },
  { id: "FLASH_GROSIR", label: "Flash Sale & Grosir" },
  { id: "VOUCHER", label: "Voucher Toko" },
];

export const RULE_LABELS: Record<PromoRuleType, string> = {
  PROMO_PUBLIK: "Diskon Menu",
  FLASH_SALE: "Flash Sale",
  GROSIR: "Harga Grosir",
};

export function formatRp(n: number): string {
  return `Rp ${Math.round(Number(n) || 0).toLocaleString("id-ID")}`;
}

export function daysUntil(iso?: string | null): number {
  if (!iso) return 30;
  const diff = new Date(iso).getTime() - Date.now();
  return Math.max(1, Math.ceil(diff / 86_400_000));
}
