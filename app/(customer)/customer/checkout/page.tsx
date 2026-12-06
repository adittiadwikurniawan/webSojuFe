"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/customer/CartContext";
import {
  customerApi,
  type CustomerCheckoutPricingPreview,
  type CustomerProfile,
} from "@/lib/customerApi";
import { isDemoPreviewSession } from "@/lib/demo-preview";

const money = (value: number) => `Rp ${Math.round(Number(value) || 0).toLocaleString("id-ID")}`;

export default function CheckoutPage() {
  const router = useRouter();
  const cart = useCart();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [alamat, setAlamat] = useState("");
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucherCode, setAppliedVoucherCode] = useState("");
  const [pricingPreview, setPricingPreview] = useState<CustomerCheckoutPricingPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isDemoPreviewSession() && !customerApi.isAuthenticated()) {
      router.replace(`/login?next=${encodeURIComponent("/customer/checkout")}`);
      return;
    }
    customerApi
      .getProfile()
      .then(({ data }) => {
        setProfile(data);
        setAlamat(data.alamat);
      })
      .catch((cause) => {
        setError(cause.message);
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
    setBusy(true);
    setError("");
    try {
      await customerApi.updateCart(
        cart.items.map(({ productId, varian, jumlah, catatan }) => ({
          productId: Number(productId),
          varian,
          jumlah,
          catatan,
        }))
      );
      await customerApi.updateProfile({ alamat });
      const activeVoucher =
        pricingPreview?.voucherDipakai?.kode ||
        (appliedVoucherCode && !pricingPreview?.alasanVoucherDitolak ? appliedVoucherCode : undefined);
      const result = await customerApi.checkout(alamat, activeVoucher);
      const createdOrderId: number | undefined = result?.data?.id;
      cart.clearCart();
      if (createdOrderId) {
        router.replace(`/customer/pembayaran/${createdOrderId}`);
        return;
      }
      router.replace("/dashboard-customer/pesanan");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pesanan belum dapat dibuat.");
    } finally {
      setBusy(false);
    }
  }

  if (!cart.ready || !profile) {
    return <div className="mx-auto max-w-4xl px-5 py-16 text-sm text-slate-500">Memuat halaman checkout…</div>;
  }
  if (!cart.items.length) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-16">
        <h1 className="text-2xl font-bold text-[#131B2E]">Keranjang masih kosong</h1>
        <button
          type="button"
          onClick={() => router.push("/customer/menu")}
          className="mt-4 min-h-[44px] rounded-full bg-[#1E3A8A] px-6 py-3 text-sm font-bold text-white"
        >
          Pilih Menu
        </button>
      </div>
    );
  }

  const subtotalNormal = pricingPreview?.subtotalNormal ?? cart.total;
  const diskonPromo = pricingPreview?.diskonPromo ?? 0;
  const diskonVoucher = pricingPreview?.diskonVoucher ?? 0;
  const totalDiskon = pricingPreview?.totalDiskon ?? 0;
  const totalAkhir = pricingPreview?.totalAkhir ?? cart.total;
  const availableVouchers = pricingPreview?.availableVouchers ?? [];

  return (
    <section className="min-h-[65vh] bg-[#FAF8FF] px-5 py-10">
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_400px]">
        <div className="flex flex-col gap-6">
          <div className="rounded-3xl border border-[#E2E7FF] bg-white p-6">
            <h1 className="text-2xl font-bold text-[#131B2E]">Konfirmasi &amp; Pembayaran</h1>
            <p className="mt-1 text-[14px] leading-relaxed text-slate-600">
              Pembayaran diproses otomatis via Midtrans Snap (QRIS, Virtual Account, GoPay, E-Wallet).
            </p>
            <div className="mt-4 rounded-2xl border border-[#D8E2FF] bg-[#F2F5FF] px-4 py-3 text-[13.5px] leading-relaxed text-[#1E3A8A]">
              <strong>Alur Pembayaran:</strong> Setelah klik tombol bayar, Anda akan masuk ke halaman <strong>Menunggu Verifikasi Pembayaran</strong>. Pilih metode (QRIS / Virtual Account) di Midtrans lalu selesaikan lewat <strong>Simulator Midtrans Sandbox</strong> — halaman baru berubah ke <strong>Pembayaran Berhasil + Struk Digital</strong> setelah Midtrans memverifikasi pembayaran Anda.
            </div>
            <div className="mt-6 grid gap-2 text-[14px]">
              <strong className="text-[#131B2E]">{profile.nama}</strong>
              <span className="text-slate-600">
                {profile.email} · {profile.noTelepon}
              </span>
              <label className="mt-3 font-semibold text-[#131B2E]">
                Alamat pengantaran / patokan rumah
                <textarea
                  required
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  className="mt-2 min-h-24 w-full rounded-xl border border-[#CBD5E1] bg-white p-3.5 text-[14.5px] font-normal text-[#131B2E] outline-none focus:border-[#1E3A8A]"
                />
              </label>
            </div>
            {error && (
              <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            )}
          </div>

          {/* Kartu Voucher Toko */}
          <div className="rounded-3xl border border-[#E2E7FF] bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[17px] font-bold text-[#131B2E]">Voucher Toko SOJU</h2>
                <p className="mt-0.5 text-[13px] text-slate-600">
                  Masukkan kode voucher atau pilih voucher tersedia di bawah untuk potongan langsung.
                </p>
              </div>
              {pricingPreview?.voucherDipakai && (
                <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  Aktif
                </span>
              )}
            </div>

            <form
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
                className="h-11 flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3.5 font-mono text-[14px] uppercase text-[#131B2E] outline-none focus:border-[#1E3A8A]"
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
              <div className="mt-3 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-800">
                <span>
                  Voucher <strong className="font-mono">{pricingPreview.voucherDipakai.kode}</strong> ({pricingPreview.voucherDipakai.nama}) diterapkan — hemat{" "}
                  <strong>{money(pricingPreview.diskonVoucher)}</strong>.
                </span>
              </div>
            )}

            {pricingPreview?.alasanVoucherDitolak && appliedVoucherCode && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] font-medium text-amber-800">
                {pricingPreview.alasanVoucherDitolak}
              </p>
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
                          {!v.memenuhiMinBelanja ? " · Belum cukup" : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="h-fit rounded-3xl border border-[#E2E7FF] bg-white p-6">
          <h2 className="text-lg font-bold text-[#131B2E]">Ringkasan Pesanan</h2>
          <div className="my-4 divide-y divide-slate-100">
            {cart.items.map((item) => (
              <div key={item.key} className="flex justify-between gap-3 py-3 text-[14px]">
                <span className="text-slate-700">
                  {item.nama}
                  {item.varian ? ` · ${item.varian}` : ""} × {item.jumlah}
                </span>
                <span className="whitespace-nowrap font-semibold tabular-nums text-[#131B2E]">
                  {money(item.harga * item.jumlah)}
                </span>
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
              <span>Ongkos Kirim</span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                Gratis (Rp 0)
              </span>
            </div>
            <p className="text-xs text-slate-500">Antar motor area sekitar atau ambil langsung di toko.</p>

            <div className="flex items-baseline justify-between border-t border-slate-100 pt-3 text-base font-bold text-[#131B2E]">
              <span>Total Bayar</span>
              <div className="flex flex-col items-end">
                {totalDiskon > 0 && (
                  <span className="text-xs font-medium line-through tabular-nums text-slate-400">
                    {money(subtotalNormal)}
                  </span>
                )}
                <span className="text-[19px] font-extrabold tabular-nums text-[#1E3A8A]">
                  {money(totalAkhir)}
                </span>
              </div>
            </div>

            {totalDiskon > 0 && (
              <p className="rounded-xl bg-emerald-50 px-3 py-2 text-center text-[12.5px] font-semibold text-emerald-800">
                Kamu hemat {money(totalDiskon)} pada pesanan ini!
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={busy || !alamat.trim()}
            onClick={submit}
            className="mt-5 min-h-[48px] w-full rounded-full bg-[#1E3A8A] px-5 text-[15px] font-bold text-white transition hover:opacity-95 disabled:opacity-50"
          >
            {busy ? "Menghubungkan ke Midtrans…" : `Bayar ${money(totalAkhir)} via Midtrans`}
          </button>
        </aside>
      </div>
    </section>
  );
}
