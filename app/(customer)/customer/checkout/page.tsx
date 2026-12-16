"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShieldCheck, Store, Ticket, Trash2, Truck } from "@/components/ui/Icons";
import { useCart } from "@/components/customer/CartContext";
import {
  customerApi,
  type CustomerCheckoutPricingPreview,
  type CustomerProfile,
} from "@/lib/customerApi";
import { humanizeApiError } from "@/lib/errorHumanizer";
import { FieldErrorCard } from "@/components/ui/FieldErrorCard";
import { FormErrorCard } from "@/components/ui/FormErrorCard";

const money = (value: number) => `Rp ${Math.round(Number(value) || 0).toLocaleString("id-ID")}`;

type DeliveryMode = "ANTAR" | "AMBIL_DI_TOKO";

export default function CheckoutPage() {
  const router = useRouter();
  const cart = useCart();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>("ANTAR");
  const [alamat, setAlamat] = useState("");
  const [alamatError, setAlamatError] = useState("");
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucherCode, setAppliedVoucherCode] = useState("");
  const [pricingPreview, setPricingPreview] = useState<CustomerCheckoutPricingPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const checkoutIdempotencyKeyRef = useRef<string | null>(null);

  useEffect(() => {
    checkoutIdempotencyKeyRef.current = null;
  }, [cart.items, appliedVoucherCode, alamat, deliveryMode]);

  useEffect(() => {
    if (!customerApi.isAuthenticated()) {
      router.replace(`/login?next=${encodeURIComponent("/customer/checkout")}`);
      return;
    }
    customerApi
      .getProfile()
      .then(({ data }) => {
        setProfile(data);
        setAlamat(data.alamat || "");
      })
      .catch((cause) => {
        setError(humanizeApiError(cause, "Sesi Anda berakhir. Silakan masuk kembali."));
        customerApi.logout();
        router.replace(`/login?next=${encodeURIComponent("/customer/checkout")}`);
      });
  }, [router]);

  const runPricingPreview = useCallback(
    async (voucherKode: string) => {
      if (!cart.ready || !cart.items.length || !profile) return;
      setPreviewLoading(true);
      try {
        const res = await customerApi.previewCheckout({
          voucherKode: voucherKode.trim() || undefined,
          items: cart.items.map(({ productId, varian, jumlah, catatan }) => ({
            productId: Number(productId),
            varian,
            jumlah,
            catatan,
          })),
        });
        setPricingPreview(res.data);
      } catch {
        setPricingPreview(null);
      } finally {
        setPreviewLoading(false);
      }
    },
    [cart.items, cart.ready, profile]
  );

  useEffect(() => {
    if (!cart.ready || !cart.items.length || !profile) return;
    void runPricingPreview(appliedVoucherCode);
  }, [appliedVoucherCode, cart.items, cart.ready, profile, runPricingPreview]);

  const handleApplyVoucher = (codeOverride?: string) => {
    const nextCode = (codeOverride ?? voucherInput).trim().toUpperCase();
    setVoucherInput(nextCode);
    setAppliedVoucherCode(nextCode);
    setError("");
  };

  const handleClearVoucher = () => {
    setVoucherInput("");
    setAppliedVoucherCode("");
    setError("");
  };

  async function submit() {
    setError("");
    setAlamatError("");

    const trimmedAlamat = alamat.trim();
    if (deliveryMode === "ANTAR" && trimmedAlamat.length < 5) {
      setAlamatError(
        "Masukkan alamat pengantaran yang lengkap (minimal 5 karakter) atau pilih Ambil di Toko."
      );
      return;
    }

    const finalAlamat = deliveryMode === "AMBIL_DI_TOKO" ? "Ambil di Toko" : trimmedAlamat;

    setBusy(true);
    try {
      await customerApi.updateCart(
        cart.items.map(({ productId, varian, jumlah, catatan }) => ({
          productId: Number(productId),
          varian,
          jumlah,
          catatan,
        }))
      );
      if (deliveryMode === "ANTAR" && trimmedAlamat && trimmedAlamat !== profile?.alamat) {
        await customerApi.updateProfile({ alamat: trimmedAlamat }).catch(() => undefined);
      }
      const activeVoucher =
        pricingPreview?.voucherDipakai?.kode ||
        (appliedVoucherCode && !pricingPreview?.alasanVoucherDitolak
          ? appliedVoucherCode
          : undefined);
      if (!checkoutIdempotencyKeyRef.current) {
        checkoutIdempotencyKeyRef.current =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      }
      const result = await customerApi.checkout(
        finalAlamat,
        activeVoucher,
        checkoutIdempotencyKeyRef.current
      );
      checkoutIdempotencyKeyRef.current = null;
      const createdOrderId: number | undefined = result?.data?.id;
      cart.clearCart();
      if (createdOrderId) {
        router.replace(`/customer/pembayaran/${createdOrderId}?autopen=1`);
        return;
      }
      router.replace("/dashboard-customer/pesanan");
    } catch (cause) {
      setError(humanizeApiError(cause, "Pesanan belum dapat dibuat. Silakan coba lagi."));
    } finally {
      setBusy(false);
    }
  }

  const subtotalNormal = pricingPreview?.subtotalNormal ?? cart.total;
  const diskonPromo = pricingPreview?.diskonPromo ?? 0;
  const diskonVoucher = pricingPreview?.diskonVoucher ?? 0;
  const totalDiskon = pricingPreview?.totalDiskon ?? 0;
  const totalAkhir = pricingPreview?.totalAkhir ?? cart.total;
  const availableVouchers = useMemo(
    () => pricingPreview?.availableVouchers ?? [],
    [pricingPreview?.availableVouchers]
  );

  // Cari voucher terdekat yang belum terpenuhi untuk Progress Bar
  const nextUnlockVoucher = useMemo(() => {
    const locked = availableVouchers
      .filter((v) => !v.memenuhiMinBelanja && Number(v.minBelanja) > subtotalNormal)
      .sort((a, b) => Number(a.minBelanja) - Number(b.minBelanja));
    return locked[0] ?? null;
  }, [availableVouchers, subtotalNormal]);

  if (!cart.ready || !profile) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-16 text-sm text-slate-500">
        Memuat halaman checkout…
      </div>
    );
  }
  if (!cart.items.length) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#131B2E]">Keranjang masih kosong</h1>
        <p className="mt-2 text-sm text-slate-600">
          Pilih menu favorit Anda terlebih dahulu sebelum melanjutkan ke pembayaran.
        </p>
        <button
          type="button"
          onClick={() => router.push("/customer/menu")}
          className="mt-5 min-h-[44px] rounded-full bg-[#1565F5] px-7 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#0B57D0]"
        >
          Jelajahi Menu SOJU
        </button>
      </div>
    );
  }

  const unlockMissing = nextUnlockVoucher
    ? Math.max(0, Math.round(Number(nextUnlockVoucher.minBelanja) - subtotalNormal))
    : 0;
  const unlockPercent = nextUnlockVoucher
    ? Math.min(100, Math.round((subtotalNormal / Math.max(1, Number(nextUnlockVoucher.minBelanja))) * 100))
    : 0;

  return (
    <section className="min-h-[65vh] bg-[#FAF8FF] px-5 py-10">
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_410px]">
        <div className="flex flex-col gap-6">
          {/* Card 1: Pengiriman / Pengambilan */}
          <div className="rounded-3xl border border-[#E2E7FF] bg-white p-6 shadow-xs">
            <h1 className="text-2xl font-bold text-[#131B2E]">Konfirmasi &amp; Pembayaran</h1>
            <p className="mt-1 text-[14px] leading-relaxed text-slate-600">
              Pilih metode penerimaan pesanan dan cek ringkasan belanja sebelum membayar via Midtrans.
            </p>

            {/* Toggle Antar vs Ambil di Toko */}
            <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-2xl bg-[#F2F5FF] p-1.5">
              <button
                type="button"
                onClick={() => {
                  setDeliveryMode("ANTAR");
                  setAlamatError("");
                }}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition ${
                  deliveryMode === "ANTAR"
                    ? "bg-[#1565F5] text-white shadow-sm"
                    : "text-[#334155] hover:bg-white/60"
                }`}
              >
                <Truck className="h-4 w-4" />
                Antar ke Alamat
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeliveryMode("AMBIL_DI_TOKO");
                  setAlamatError("");
                }}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition ${
                  deliveryMode === "AMBIL_DI_TOKO"
                    ? "bg-[#1565F5] text-white shadow-sm"
                    : "text-[#334155] hover:bg-white/60"
                }`}
              >
                <Store className="h-4 w-4" />
                Ambil di Toko
              </button>
            </div>

            <div className="mt-5 grid gap-2 text-[14px]">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 px-4 py-3">
                <div>
                  <strong className="text-[#131B2E]">{profile.nama}</strong>
                  <p className="text-xs text-slate-600">
                    {profile.email} · {profile.noTelepon}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  Ongkir Gratis
                </span>
              </div>

              {deliveryMode === "ANTAR" ? (
                <div className="mt-2">
                  <label htmlFor="checkout-alamat" className="block text-[13.5px] font-semibold text-[#131B2E]">
                    Alamat pengantaran / patokan rumah
                  </label>
                  <textarea
                    id="checkout-alamat"
                    value={alamat}
                    onChange={(e) => {
                      setAlamat(e.target.value);
                      if (alamatError) setAlamatError("");
                    }}
                    placeholder="Contoh: Jl. Merdeka No. 10, RT 02/RW 04, depan mushola"
                    className={`mt-2 min-h-24 w-full rounded-xl border bg-white p-3.5 text-[14.5px] font-normal text-[#131B2E] outline-none transition focus:ring-2 ${
                      alamatError
                        ? "border-red-300 focus:border-red-500 focus:ring-red-100"
                        : "border-[#CBD5E1] focus:border-[#1565F5] focus:ring-blue-100"
                    }`}
                  />
                  <FieldErrorCard message={alamatError} />
                </div>
              ) : (
                <div className="mt-2 rounded-2xl border border-blue-100 bg-blue-50/70 px-4 py-3.5 text-[13.5px] leading-relaxed text-[#1E3A8A]">
                  <strong>Ambil langsung di dapur/outlet SOJU.</strong> Kami akan mengirim notifikasi begitu pesanan Anda selesai disiapkan.
                </div>
              )}
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#D8E2FF] bg-[#F5F8FF] px-4 py-3 text-[13px] leading-relaxed text-[#1E3A8A]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1565F5]" />
              <span>
                Pembayaran aman melalui <strong>Midtrans</strong> (QRIS, Virtual Account, GoPay, &amp; E-Wallet). Pesanan langsung diproses dapur setelah pembayaran terkonfirmasi lunas.
              </span>
            </div>

            <FormErrorCard
              title="Checkout belum berhasil"
              message={error}
              onDismiss={() => setError("")}
              className="mt-4"
            />
          </div>

          {/* Card 2: Voucher Toko + Progress Bar */}
          <div className="rounded-3xl border border-[#E2E7FF] bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#1565F5]">
                  <Ticket className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2 className="text-[17px] font-bold text-[#131B2E]">Voucher Toko SOJU</h2>
                  <p className="text-[12.5px] text-slate-600">
                    Pilih voucher tersedia atau ketik kode untuk potongan langsung.
                  </p>
                </div>
              </div>
              {pricingPreview?.voucherDipakai && (
                <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  Terpasang
                </span>
              )}
            </div>

            {nextUnlockVoucher && !pricingPreview?.voucherDipakai && (
              <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1E3A8A]">
                  <span>
                    Tambah <strong>{money(unlockMissing)}</strong> lagi untuk pakai voucher{" "}
                    <span className="font-mono">{nextUnlockVoucher.kode}</span>
                  </span>
                  <span className="tabular-nums">{unlockPercent}%</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-blue-100">
                  <div
                    className="h-full rounded-full bg-[#1565F5] transition-all duration-300"
                    style={{ width: `${unlockPercent}%` }}
                  />
                </div>
              </div>
            )}

            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                handleApplyVoucher();
              }}
              className="mt-4 flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={voucherInput}
                onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                placeholder="Ketik kode voucher, mis. SOJUHEMAT"
                aria-label="Kode Voucher Toko"
                className="h-11 flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3.5 font-mono text-[14px] uppercase text-[#131B2E] outline-none focus:border-[#1565F5]"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={previewLoading || !voucherInput.trim()}
                  className="min-h-11 rounded-xl bg-[#1E3A8A] px-5 text-[14px] font-semibold text-white transition hover:bg-[#1565F5] disabled:opacity-50"
                >
                  {previewLoading ? "Cek…" : "Pakai"}
                </button>
                {(appliedVoucherCode || voucherInput) && (
                  <button
                    type="button"
                    onClick={handleClearVoucher}
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-[13.5px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </form>

            {pricingPreview?.voucherDipakai && (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-800">
                Voucher <strong className="font-mono">{pricingPreview.voucherDipakai.kode}</strong> (
                {pricingPreview.voucherDipakai.nama}) diterapkan — hemat{" "}
                <strong>{money(pricingPreview.diskonVoucher)}</strong>.
              </div>
            )}

            {pricingPreview?.alasanVoucherDitolak && appliedVoucherCode && (
              <FieldErrorCard message={pricingPreview.alasanVoucherDitolak} className="mt-3" />
            )}

            {availableVouchers.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="mb-2.5 text-[12px] font-bold uppercase tracking-[0.06em] text-slate-500">
                  Voucher Tersedia ({availableVouchers.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {availableVouchers.map((v) => {
                    const selected = appliedVoucherCode === v.kode;
                    const benefit =
                      v.tipePotongan === "PERSEN"
                        ? `Diskon ${v.nilai}%`
                        : `Potong ${money(v.nilai)}`;
                    return (
                      <button
                        key={v.kode}
                        type="button"
                        onClick={() => handleApplyVoucher(v.kode)}
                        className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                          selected
                            ? "border-[#1565F5] bg-[#EEF4FF] ring-1 ring-[#1565F5]"
                            : "border-dashed border-slate-300 bg-white hover:border-[#1565F5] hover:bg-[#F8FAFF]"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[12.5px] font-extrabold text-[#1E3A8A]">
                            {v.kode}
                          </span>
                          <span className="text-[12px] font-bold text-emerald-700">{benefit}</span>
                        </div>
                        <span className="mt-0.5 text-[11.5px] text-slate-500">
                          {v.minBelanja > 0 ? `Min. ${money(v.minBelanja)}` : "Tanpa minimal"}
                          {!v.memenuhiMinBelanja ? " · Belum cukup" : " · Siap dipakai"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Aside: Ringkasan Pesanan dengan Stepper Inline */}
        <aside className="h-fit rounded-3xl border border-[#E2E7FF] bg-white p-6 shadow-xs lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#131B2E]">Ringkasan Pesanan</h2>
            <span className="rounded-full bg-[#F2F5FF] px-2.5 py-1 text-xs font-bold text-[#1E3A8A]">
              {cart.itemCount} item
            </span>
          </div>

          <div className="my-4 divide-y divide-slate-100">
            {cart.items.map((item) => (
              <div key={item.key} className="py-3">
                <div className="flex items-start justify-between gap-2 text-[14px]">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#131B2E]">{item.nama}</p>
                    {item.varian && (
                      <p className="text-xs text-slate-500">Varian: {item.varian}</p>
                    )}
                    {item.catatan && (
                      <p className="text-xs italic text-slate-500">“{item.catatan}”</p>
                    )}
                  </div>
                  <span className="whitespace-nowrap font-bold tabular-nums text-[#131B2E]">
                    {money(item.harga * item.jumlah)}
                  </span>
                </div>

                {/* Inline Qty Stepper */}
                <div className="mt-2.5 flex items-center justify-between">
                  <div className="inline-flex items-center rounded-full border border-[#DAE2FD]">
                    <button
                      type="button"
                      aria-label={`Kurangi ${item.nama}`}
                      onClick={() => cart.setQuantity(item.key, item.jumlah - 1)}
                      className="flex h-7 w-7 items-center justify-center text-[#00236F] hover:bg-blue-50 rounded-l-full"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-7 text-center text-xs font-bold tabular-nums text-[#131B2E]">
                      {item.jumlah}
                    </span>
                    <button
                      type="button"
                      aria-label={`Tambah ${item.nama}`}
                      onClick={() => cart.setQuantity(item.key, item.jumlah + 1)}
                      className="flex h-7 w-7 items-center justify-center text-[#00236F] hover:bg-blue-50 rounded-r-full"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => cart.removeItem(item.key)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-4 text-[14px]">
            <div className="flex items-center justify-between text-slate-600">
              <span>Subtotal Menu</span>
              <span className="font-semibold tabular-nums text-[#131B2E]">
                {money(subtotalNormal)}
              </span>
            </div>

            {diskonPromo > 0 && (
              <div className="flex items-start justify-between gap-2 text-emerald-700">
                <div className="min-w-0">
                  <span className="font-medium">Diskon Promo Otomatis</span>
                  {pricingPreview?.aturanDipakai && pricingPreview.aturanDipakai.length > 0 && (
                    <p className="text-[11.5px] text-emerald-600">
                      {pricingPreview.aturanDipakai.map((r) => r.nama).join(", ")}
                    </p>
                  )}
                </div>
                <span className="whitespace-nowrap font-bold tabular-nums">
                  − {money(diskonPromo)}
                </span>
              </div>
            )}

            {diskonVoucher > 0 && (
              <div className="flex items-center justify-between gap-2 text-emerald-700">
                <span className="font-medium">
                  Voucher{" "}
                  <strong className="font-mono">
                    {pricingPreview?.voucherDipakai?.kode || appliedVoucherCode}
                  </strong>
                </span>
                <span className="whitespace-nowrap font-bold tabular-nums">
                  − {money(diskonVoucher)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between text-slate-600">
              <span>{deliveryMode === "AMBIL_DI_TOKO" ? "Pengambilan" : "Ongkos Kirim"}</span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                {deliveryMode === "AMBIL_DI_TOKO" ? "Ambil di Toko (Rp 0)" : "Gratis (Rp 0)"}
              </span>
            </div>

            <div className="flex items-baseline justify-between border-t border-slate-100 pt-3 text-base font-bold text-[#131B2E]">
              <span>Total Bayar</span>
              <div className="flex flex-col items-end">
                {totalDiskon > 0 && (
                  <span className="text-xs font-medium line-through tabular-nums text-slate-400">
                    {money(subtotalNormal)}
                  </span>
                )}
                <span className="text-[20px] font-extrabold tabular-nums text-[#1565F5]">
                  {money(totalAkhir)}
                </span>
              </div>
            </div>

            {totalDiskon > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-center text-[13px] font-bold text-emerald-800">
                Kamu hemat {money(totalDiskon)} pada pesanan ini!
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void submit()}
            className="mt-5 min-h-[48px] w-full rounded-full bg-[#1565F5] px-5 text-[15px] font-bold text-white shadow-sm transition hover:bg-[#0B57D0] disabled:opacity-50"
          >
            {busy ? "Menghubungkan ke Midtrans…" : `Bayar ${money(totalAkhir)} Sekarang`}
          </button>
        </aside>
      </div>
    </section>
  );
}
