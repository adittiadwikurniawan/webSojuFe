import { ProductVisual } from "./ProductVisual";
import { WhatsAppIcon } from "./icons";
import { parseVarian } from "@/lib/whatsapp";

interface ProductCardProps {
  product: any;
  onOpen: (product: any) => void;
  badge?: string;
  imageHeight?: number;
  showDescription?: boolean;
  className?: string;
}

/** Satu kartu = satu tombol: seluruh area bisa diklik dan membuka form pesanan. */
export function ProductCard({ product, onOpen, badge, imageHeight = 190, showDescription = false, className = "" }: ProductCardProps) {
  const varian = parseVarian(product.varian);
  const varianHint = varian.length > 1 ? `${varian.length} varian` : varian[0];
  const promo = product.promo ?? null;
  const hasDiscount = Boolean(promo && Number(promo.diskonNominal) > 0);
  const normalPrice = Number(promo?.hargaNormal ?? product.hargaDefault ?? 0);
  const displayPrice = hasDiscount ? Number(promo.hargaPromo) : normalPrice;

  return (
    <button
      type="button"
      onClick={() => onOpen(product)}
      aria-label={`Pilih ${product.namaBarang}`}
      className={`c-card group flex w-full flex-col overflow-hidden rounded-2xl bg-white text-left ${className}`}
    >
      <div className="relative w-full overflow-hidden" style={{ height: imageHeight, backgroundColor: "#F2F3FF" }}>
        <ProductVisual src={product.gambar} alt={product.namaBarang} className="c-card-img" />
        {badge && (
          <span
            className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11.5px] font-semibold"
            style={{ backgroundColor: "rgba(0,35,111,0.88)", color: "#82F5C1" }}
          >
            {badge}
          </span>
        )}
        {promo?.badgeLabel && (
          <span
            className="absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11.5px] font-bold shadow-xs"
            style={{
              backgroundColor:
                promo.tipe === "FLASH_SALE"
                  ? "#DC2626"
                  : promo.tipe === "GROSIR"
                    ? "#0F766E"
                    : "#1565F5",
              color: "#FFFFFF",
            }}
          >
            {promo.badgeLabel}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="line-clamp-2 text-[16px] font-semibold leading-snug" style={{ color: "#131B2E" }}>
          {product.namaBarang}
        </h3>
        {varianHint && (
          <span className="text-[12.5px]" style={{ color: "#757682" }}>
            {varianHint}
          </span>
        )}
        {promo?.grosirHint && (
          <span className="mt-0.5 inline-flex w-fit rounded-md bg-emerald-50 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-700">
            {promo.grosirHint}
          </span>
        )}
        {showDescription && product.deskripsi && (
          <p className="mt-1 line-clamp-2 text-[13.5px] leading-[20px]" style={{ color: "#444651" }}>
            {product.deskripsi}
          </p>
        )}

        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div className="flex flex-col">
            {hasDiscount && (
              <span className="text-[12px] font-medium line-through tabular-nums text-slate-400">
                Rp {normalPrice.toLocaleString("id-ID")}
              </span>
            )}
            <span
              className="text-[16px] font-bold tabular-nums"
              style={{ color: hasDiscount ? "#DC2626" : "#00236F" }}
            >
              Rp {displayPrice.toLocaleString("id-ID")}
            </span>
          </div>
          <span
            className="c-card-cta inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-white"
            style={{ backgroundColor: "#25D366" }}
          >
            {WhatsAppIcon}
            Pilih
          </span>
        </div>
      </div>
    </button>
  );
}
