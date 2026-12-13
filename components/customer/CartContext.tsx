"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { customerApi, customerToken, type CustomerCartItem } from "@/lib/customerApi";

const CART_STORAGE_KEY = "soju_customer_cart";
const MAX_QTY = 99;

export interface CartItem {
  key: string;
  productId: number | string;
  nama: string;
  varian: string;
  jumlah: number;
  harga: number;
  hargaNormal?: number;
  satuan: string;
  catatan: string;
  gambar?: string | null;
}

type CartContextValue = {
  items: CartItem[];
  ready: boolean;
  itemCount: number;
  total: number;
  isOpen: boolean;
  addItem: (product: any, varian: string, jumlah: number, catatan: string) => void;
  replaceItems: (items: CartItem[]) => void;
  mergeCustomerCart: () => Promise<void>;
  refreshCustomerCart: () => Promise<void>;
  setQuantity: (key: string, jumlah: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function cartKey(productId: number | string, varian: string, catatan: string) {
  return `${productId}::${varian.trim().toLowerCase()}::${catatan.trim().toLowerCase()}`;
}

function fromApiItem(item: CustomerCartItem): CartItem {
  const harga = Number(item.harga || 0);
  const hargaNormal =
    item.hargaNormal !== undefined && Number(item.hargaNormal) > 0
      ? Number(item.hargaNormal)
      : harga;
  return {
    key: cartKey(item.productId, item.varian || "", item.catatan || ""),
    productId: item.productId,
    nama: item.nama || "Menu",
    varian: item.varian || "",
    jumlah: Math.min(MAX_QTY, Math.max(1, Number(item.jumlah) || 1)),
    harga,
    hargaNormal,
    satuan: item.satuan || "",
    catatan: item.catatan || "",
    gambar: item.gambar || null,
  };
}

function resolveProductUnitPrice(product: any, varian: string): { harga: number; hargaNormal: number } {
  const cleanVariant = varian.trim().toLowerCase();
  const variants: any[] = Array.isArray(product?.varianList) ? product.varianList : [];
  const matchedVariant = cleanVariant
    ? variants.find((v) => String(v?.namaVarian || "").trim().toLowerCase() === cleanVariant)
    : variants.length === 1
      ? variants[0]
      : null;

  const basePrice = matchedVariant
    ? Number(matchedVariant.harga || product?.hargaDefault || 0)
    : Number(product?.hargaDefault || 0);

  const rawPromoCandidate =
    product?.promo?.hargaPromo ??
    product?.promoTerbaik?.hargaSetelahPromo ??
    product?.hargaPromo;
  const parsedPromo = Number(rawPromoCandidate);
  const promoPrice =
    Number.isFinite(parsedPromo) && parsedPromo > 0 && parsedPromo < basePrice
      ? parsedPromo
      : basePrice;

  return { harga: promoPrice, hargaNormal: basePrice };
}

function mergeGuestWithServer(serverItems: CartItem[], guestItems: CartItem[]): CartItem[] {
  const merged = new Map<string, CartItem>();
  for (const item of serverItems) {
    const key = item.key || cartKey(item.productId, item.varian, item.catatan);
    merged.set(key, { ...item, key, jumlah: Math.min(MAX_QTY, Math.max(1, item.jumlah)) });
  }
  for (const item of guestItems) {
    const key = item.key || cartKey(item.productId, item.varian, item.catatan);
    const previous = merged.get(key);
    merged.set(
      key,
      previous
        ? { ...previous, jumlah: Math.min(MAX_QTY, previous.jumlah + item.jumlah) }
        : { ...item, key, jumlah: Math.min(MAX_QTY, Math.max(1, item.jumlah)) }
    );
  }
  return [...merged.values()];
}

const apiPayload = (items: CartItem[]) =>
  items.map(({ productId, varian, jumlah, catatan }) => ({
    productId: Number(productId),
    varian,
    jumlah,
    catatan,
  }));

function readGuestLocalCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && item.productId && Number(item.jumlah) > 0)
      .map((item) => ({
        ...item,
        key: item.key || cartKey(item.productId, item.varian || "", item.catatan || ""),
        jumlah: Math.min(MAX_QTY, Math.max(1, Number(item.jumlah) || 1)),
        harga: Number(item.harga || 0),
      }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const skipNextSyncRef = useRef(false);

  const loadCart = useCallback(async () => {
    if (customerToken.get()) {
      try {
        // Server DB adalah sumber kebenaran tunggal saat login — cegah qty berlipat saat reload
        const response = await customerApi.getCart();
        const serverItems = (response.data || []).map(fromApiItem);
        localStorage.removeItem(CART_STORAGE_KEY);
        skipNextSyncRef.current = true;
        setItems(serverItems);
        setHydrated(true);
        return;
      } catch {
        // Jika sesi kadaluarsa, jatuh ke keranjang tamu lokal
      }
    }
    const guestItems = readGuestLocalCart();
    skipNextSyncRef.current = true;
    setItems(guestItems);
    setHydrated(true);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!active) return;
      await loadCart();
    })();

    const onCustomerLogout = () => {
      skipNextSyncRef.current = true;
      localStorage.removeItem(CART_STORAGE_KEY);
      setItems([]);
      setIsOpen(false);
    };
    window.addEventListener("soju:customer-logout", onCustomerLogout);
    return () => {
      active = false;
      window.removeEventListener("soju:customer-logout", onCustomerLogout);
    };
  }, [loadCart]);

  useEffect(() => {
    if (!hydrated) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }

    if (customerApi.isAuthenticated()) {
      localStorage.removeItem(CART_STORAGE_KEY);
      void customerApi
        .updateCart(apiPayload(items))
        .catch((error) => console.warn("Keranjang akun belum tersinkron:", error));
    } else {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    }
  }, [items, hydrated]);

  const value = useMemo<CartContextValue>(() => {
    const itemCount = items.reduce((sum, item) => sum + item.jumlah, 0);
    const total = items.reduce((sum, item) => sum + item.harga * item.jumlah, 0);
    return {
      items,
      ready: hydrated,
      itemCount,
      total,
      isOpen,
      addItem(product, varian, jumlah, catatan) {
        const cleanNote = catatan.trim();
        const cleanVariant = varian.trim();
        const key = cartKey(product.id, cleanVariant, cleanNote);
        const { harga, hargaNormal } = resolveProductUnitPrice(product, cleanVariant);
        setItems((current) => {
          const existing = current.find((item) => item.key === key);
          if (existing) {
            return current.map((item) =>
              item.key === key
                ? {
                    ...item,
                    harga,
                    hargaNormal,
                    jumlah: Math.min(MAX_QTY, item.jumlah + jumlah),
                  }
                : item
            );
          }
          return [
            ...current,
            {
              key,
              productId: product.id,
              nama: product.namaBarang,
              varian: cleanVariant,
              jumlah: Math.min(MAX_QTY, Math.max(1, jumlah)),
              harga,
              hargaNormal,
              satuan: product.satuan || "",
              catatan: cleanNote,
              gambar: product.gambar || null,
            },
          ];
        });
      },
      replaceItems(nextItems) {
        setItems(nextItems);
      },
      async mergeCustomerCart() {
        const guestItems = readGuestLocalCart();
        const response = await customerApi.getCart();
        const serverItems = (response.data || []).map(fromApiItem);
        const combined =
          guestItems.length > 0 ? mergeGuestWithServer(serverItems, guestItems) : serverItems;
        localStorage.removeItem(CART_STORAGE_KEY);
        if (guestItems.length > 0) {
          await customerApi.updateCart(apiPayload(combined));
        }
        skipNextSyncRef.current = true;
        setItems(combined);
      },
      async refreshCustomerCart() {
        await loadCart();
      },
      setQuantity(key, jumlah) {
        if (jumlah <= 0) {
          setItems((current) => current.filter((item) => item.key !== key));
          return;
        }
        const next = Math.min(MAX_QTY, Math.max(1, Math.round(jumlah) || 1));
        setItems((current) =>
          current.map((item) => (item.key === key ? { ...item, jumlah: next } : item))
        );
      },
      removeItem(key) {
        setItems((current) => current.filter((item) => item.key !== key));
      },
      clearCart() {
        localStorage.removeItem(CART_STORAGE_KEY);
        setItems([]);
      },
      openCart() {
        setIsOpen(true);
      },
      closeCart() {
        setIsOpen(false);
      },
    };
  }, [items, isOpen, hydrated, loadCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart harus digunakan di dalam CartProvider");
  return context;
}
