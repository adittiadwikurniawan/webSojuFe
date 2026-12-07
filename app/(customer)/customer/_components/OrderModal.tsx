"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ProductVisual } from "./ProductVisual";
import { CloseIcon, MinusIcon, PlusIcon } from "./icons";
import { parseVarian } from "@/lib/whatsapp";
import { useCart } from "@/components/customer/CartContext";
import { FieldErrorCard } from "@/components/ui/FieldErrorCard";

interface OrderModalProps {
  product: any | null;
  onClose: () => void;
}

const EXIT_MS = 200;
const MAX_QTY = 99;

export function OrderModal({ product, onClose }: OrderModalProps) {
  if (typeof document === "undefined" || !product) return null;
  return createPortal(<OrderSheet key={product.id} product={product} onClose={onClose} />, document.body);
}

interface VariantOption {
  label: string;
  harga: number;
}

function OrderSheet({ product, onClose }: { product: any; onClose: () => void }) {
  const cart = useCart();

  const variantOptions = useMemo<VariantOption[]>(() => {
    const dbVariants: any[] = Array.isArray(product.varianList)
      ? product.varianList.filter((v: any) => v.aktif !== false)
      : [];
    if (dbVariants.length > 0) {
      return dbVariants.map((v: any) => ({
        label: String(v.namaVarian || "").trim(),
        harga: Number(v.harga ?? product.hargaDefault ?? 0),
      }));
    }
    return parseVarian(product.varian).map((name) => ({
      label: name,
      harga: Number(product.hargaDefault ?? 0),
    }));
  }, [product]);

  const hasVarian = variantOptions.length > 0;

  const [varian, setVarian] = useState(() =>
    variantOptions.length === 1 ? variantOptions[0].label : ""
  );
  const [jumlah, setJumlah] = useState(1);
  const [qtyText, setQtyText] = useState("1");
  const [catatan, setCatatan] = useState("");
  const [varianError, setVarianError] = useState(false);
  const [closing, setClosing] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<Element | null>(null);
  const uid = useId();

  const selectedVariantObj = useMemo(
    () => variantOptions.find((v) => v.label === varian) || null,
    [variantOptions, varian]
  );

  const promo = product.promo ?? null;
  const baseDefault = Number(promo?.hargaNormal ?? product.hargaDefault ?? 0);
  const normalPrice = selectedVariantObj ? selectedVariantObj.harga : baseDefault;
  const hasDiscount = Boolean(
    promo &&
      Number(promo.diskonNominal) > 0 &&
      (!selectedVariantObj || selectedVariantObj.harga === baseDefault)
  );
  const price = hasDiscount
    ? Number(promo.hargaPromo)
    : promo && Number(promo.diskonNominal) > 0
      ? Math.max(0, normalPrice - Number(promo.diskonNominal))
      : normalPrice;
  const effectiveHasDiscount = price < normalPrice;
  const normalTotal = normalPrice * jumlah;
  const total = price * jumlah;

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  const closingRef = useRef(false);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    window.setTimeout(() => onCloseRef.current(), EXIT_MS);
  }, []);

  useEffect(() => {
    returnFocusRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        requestClose();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), select, textarea, input, a[href], [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      (returnFocusRef.current as HTMLElement | null)?.focus?.({ preventScroll: true });
    };
  }, [requestClose]);

  const setQty = (n: number) => {
    const clamped = Math.min(MAX_QTY, Math.max(1, Math.round(n) || 1));
    setJumlah(clamped);
    setQtyText(String(clamped));
  };

  const handleAddToCart = () => {
    if (hasVarian && !varian) {
      setVarianError(true);
      return;
    }
    cart.addItem(
      { ...product, hargaDefault: normalPrice, hargaPromo: effectiveHasDiscount ? price : undefined },
      varian,
      jumlah,
      catatan
    );
    requestClose();
  };

  const fieldStyle: React.CSSProperties = {
    borderColor: "#DAE2FD",
    color: "#131B2E",
    backgroundColor: "#FFFFFF",
  };

  return (
    <div
      className={`fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6 ${closing ? "c-backdrop-out" : "c-backdrop-in"}`}
      style={{ backgroundColor: "rgba(0, 20, 64, 0.5)" }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${uid}-title`}
        className={`relative flex max-h-[94dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-[28px] bg-white sm:max-h-[90dvh] sm:rounded-[28px] ${closing ? "c-sheet-out" : "c-sheet-in"}`}
        style={{ boxShadow: "0 24px 64px -16px rgba(0, 35, 111, 0.35)" }}
      >
        <button
          ref={closeBtnRef}
          type="button"
          onClick={requestClose}
          aria-label="Tutup"
          className="c-press absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full"
          style={{
            backgroundColor: "rgba(255,255,255,0.92)",
            color: "#00236F",
            boxShadow: "0 1px 6px rgba(0,0,0,0.15)",
          }}
        >
          {CloseIcon}
        </button>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="aspect-[16/10] w-full shrink-0 sm:aspect-[16/9]" style={{ backgroundColor: "#F2F3FF" }}>
            <ProductVisual src={product.gambar} alt={product.namaBarang} eager />
          </div>

          <div className="flex flex-col gap-5 px-5 pb-5 pt-5 sm:px-6">
            <div className="flex flex-col gap-1.5">
              <h2
                id={`${uid}-title`}
                className="text-[24px] font-bold leading-tight"
                style={{ color: "#131B2E", letterSpacing: "-0.02em" }}
              >
                {product.namaBarang}
              </h2>
              <div className="flex flex-wrap items-baseline gap-2">
                <span
                  className="text-[22px] font-bold tabular-nums"
                  style={{ color: effectiveHasDiscount ? "#DC2626" : "#00236F" }}
                >
                  Rp {price.toLocaleString("id-ID")}
                </span>
                {effectiveHasDiscount && (
                  <span className="text-[14px] line-through tabular-nums text-slate-400">
                    Rp {normalPrice.toLocaleString("id-ID")}
                  </span>
                )}
                {product.satuan && (
                  <span className="text-[14px]" style={{ color: "#757682" }}>
                    / {product.satuan}
                  </span>
                )}
                {promo?.badgeLabel && (
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11.5px] font-bold text-white"
                    style={{
                      backgroundColor:
                        promo.tipe === "FLASH_SALE"
                          ? "#DC2626"
                          : promo.tipe === "GROSIR"
                            ? "#0F766E"
                            : "#1565F5",
                    }}
                  >
                    {promo.badgeLabel}
                  </span>
                )}
              </div>
              {promo?.grosirHint && (
                <p className="inline-flex w-fit rounded-lg bg-emerald-50 px-2.5 py-1 text-[12.5px] font-semibold text-emerald-700">
                  {promo.grosirHint}
                </p>
              )}
              {product.deskripsi && (
                <p className="mt-1 text-[14px] leading-[22px]" style={{ color: "#444651" }}>
                  {product.deskripsi}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-4">
              {hasVarian && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-[#131B2E]">
                      Pilih Varian
                    </span>
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#1565F5]">
                      Wajib
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {variantOptions.map((opt) => {
                      const active = varian === opt.label;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => {
                            setVarian(opt.label);
                            setVarianError(false);
                          }}
                          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-left text-[13.5px] font-semibold transition ${
                            active
                              ? "border-[#1565F5] bg-[#EEF4FF] text-[#00236F] ring-2 ring-[#1565F5]/20"
                              : "border-[#DAE2FD] bg-white text-[#334155] hover:border-[#93B4FF]"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {variantOptions.some((o) => o.harga !== variantOptions[0].harga) && (
                            <span className="text-[12px] font-normal text-slate-500 tabular-nums">
                              Rp {opt.harga.toLocaleString("id-ID")}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <FieldErrorCard
                    message={varianError ? "Pilih salah satu varian terlebih dahulu sebelum menambah ke keranjang." : null}
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-4">
                <label htmlFor={`${uid}-qty`} className="text-[13px] font-semibold" style={{ color: "#131B2E" }}>
                  Jumlah
                </label>
                <div className="flex items-center rounded-full border" style={{ borderColor: "#DAE2FD" }}>
                  <button
                    type="button"
                    onClick={() => setQty(jumlah - 1)}
                    disabled={jumlah <= 1}
                    aria-label="Kurangi jumlah"
                    className="c-press flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-35"
                    style={{ color: "#00236F" }}
                  >
                    {MinusIcon}
                  </button>
                  <input
                    id={`${uid}-qty`}
                    inputMode="numeric"
                    value={qtyText}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 2);
                      setQtyText(digits);
                      if (digits) setJumlah(Math.max(1, Number(digits)));
                    }}
                    onBlur={() => setQty(Number(qtyText))}
                    className="h-11 w-12 bg-transparent text-center text-[16px] font-semibold tabular-nums outline-none"
                    style={{ color: "#131B2E" }}
                  />
                  <button
                    type="button"
                    onClick={() => setQty(jumlah + 1)}
                    disabled={jumlah >= MAX_QTY}
                    aria-label="Tambah jumlah"
                    className="c-press flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-35"
                    style={{ color: "#00236F" }}
                  >
                    {PlusIcon}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={`${uid}-note`}
                  className="flex items-baseline justify-between text-[13px] font-semibold"
                  style={{ color: "#131B2E" }}
                >
                  <span>
                    Catatan <span className="font-normal" style={{ color: "#757682" }}>(opsional)</span>
                  </span>
                  <span className="text-[12px] font-normal tabular-nums" style={{ color: "#757682" }}>
                    {catatan.length}/200
                  </span>
                </label>
                <textarea
                  id={`${uid}-note`}
                  rows={2}
                  maxLength={200}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: tanpa saus, sambal dipisah, dikirim sore"
                  className="c-field w-full resize-none rounded-xl border px-4 py-3 text-[15px] leading-[22px]"
                  style={fieldStyle}
                />
              </div>
            </div>
          </div>
        </div>

        <div
          className="flex flex-col gap-3 border-t px-5 py-4 sm:px-6"
          style={{ borderColor: "#E2E7FF", backgroundColor: "#FFFFFF" }}
        >
          <div className="flex items-baseline justify-between">
            <span className="text-[13px]" style={{ color: "#757682" }}>
              Perkiraan total
            </span>
            <div className="flex items-baseline gap-2">
              {effectiveHasDiscount && (
                <span className="text-[13px] line-through tabular-nums text-slate-400">
                  Rp {normalTotal.toLocaleString("id-ID")}
                </span>
              )}
              <span
                className="text-[18px] font-bold tabular-nums"
                style={{ color: effectiveHasDiscount ? "#DC2626" : "#00236F" }}
              >
                Rp {total.toLocaleString("id-ID")}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAddToCart}
            className="c-press inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1565F5] text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#0B57D0]"
          >
            <span aria-hidden="true" className="text-xl leading-none">+</span>
            Tambah ke Keranjang
          </button>
        </div>
      </div>
    </div>
  );
}
