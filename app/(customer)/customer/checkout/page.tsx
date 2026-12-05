"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/customer/CartContext";
import { customerApi, type CustomerProfile } from "@/lib/customerApi";
import { isDemoPreviewSession } from "@/lib/demo-preview";

const money = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;

export default function CheckoutPage() {
  const router = useRouter();
  const cart = useCart();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [alamat, setAlamat] = useState("");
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
      const result = await customerApi.checkout(alamat);
      const createdOrderId: number | undefined = result?.data?.id;
      cart.clearCart();
      if (createdOrderId) {
        router.replace(`/dashboard-customer/pesanan?paying=${createdOrderId}`);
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

  return (
    <section className="min-h-[65vh] bg-[#FAF8FF] px-5 py-10">
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_380px]">
        <div className="rounded-3xl border border-[#E2E7FF] bg-white p-6">
          <h1 className="text-2xl font-bold text-[#131B2E]">Konfirmasi &amp; Pembayaran</h1>
          <p className="mt-1 text-[14px] leading-relaxed text-slate-600">
            Pembayaran diproses otomatis via Midtrans Snap (QRIS, Virtual Account, GoPay, E-Wallet).
          </p>
          <div className="mt-4 rounded-2xl border border-[#D8E2FF] bg-[#F2F5FF] px-4 py-3 text-[13.5px] leading-relaxed text-[#1E3A8A]">
            <strong>Alur Pembayaran:</strong> Setelah klik tombol bayar, popup Midtrans langsung terbuka di halaman <strong>Pesanan Saya</strong>. Saat pembayaran lunas (termasuk lewat Simulator Midtrans Sandbox), status otomatis berubah ke <strong>Lunas</strong> + <strong>Struk Digital</strong> dan pesanan menunggu konfirmasi dapur.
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

        <aside className="h-fit rounded-3xl border border-[#E2E7FF] bg-white p-6">
          <h2 className="text-lg font-bold text-[#131B2E]">Ringkasan Pesanan</h2>
          <div className="my-4 divide-y divide-slate-100">
            {cart.items.map((item) => (
              <div key={item.key} className="flex justify-between gap-3 py-3 text-[14px]">
                <span className="text-slate-700">
                  {item.nama}
                  {item.varian ? ` · ${item.varian}` : ""} × {item.jumlah}
                </span>
                <span className="whitespace-nowrap font-semibold text-[#131B2E]">
                  {money(item.harga * item.jumlah)}
                </span>
              </div>
            ))}
          </div>
          <div className="space-y-2 border-t border-slate-100 pt-4 text-[14px]">
            <div className="flex items-center justify-between text-slate-600">
              <span>Ongkos Kirim</span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                Gratis (Rp 0)
              </span>
            </div>
            <p className="text-xs text-slate-500">Antar motor area sekitar atau ambil langsung di toko.</p>
            <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold text-[#131B2E]">
              <span>Total Bayar</span>
              <span>{money(cart.total)}</span>
            </div>
          </div>
          <button
            type="button"
            disabled={busy || !alamat.trim()}
            onClick={submit}
            className="mt-5 min-h-[48px] w-full rounded-full bg-[#1E3A8A] px-5 text-[15px] font-bold text-white transition hover:opacity-95 disabled:opacity-50"
          >
            {busy ? "Menghubungkan ke Midtrans…" : "Bayar via Midtrans"}
          </button>
        </aside>
      </div>
    </section>
  );
}
