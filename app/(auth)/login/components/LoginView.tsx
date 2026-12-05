"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { authApi } from "@/lib/api";
import { customerApi } from "@/lib/customerApi";
import { BrandPanel } from "./BrandPanel";
import { LoginCard } from "./LoginCard";

const CART_STORAGE_KEY = "soju_customer_cart";

function resolveSafeNextPath(): string | null {
  if (typeof window === "undefined") return null;
  const target = new URLSearchParams(window.location.search).get("next");
  if (!target || !target.startsWith("/") || target.startsWith("//")) return null;
  return target;
}

async function mergeGuestCartToServer(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const localItems: Array<{
      productId: number;
      varian: string;
      jumlah: number;
      catatan: string;
    }> = Array.isArray(parsed)
      ? parsed
          .filter((item) => item && Number(item.productId) > 0 && Number(item.jumlah) > 0)
          .map((item) => ({
            productId: Number(item.productId),
            varian: typeof item.varian === "string" ? item.varian.trim() : "",
            jumlah: Math.min(99, Math.max(1, Number(item.jumlah))),
            catatan: typeof item.catatan === "string" ? item.catatan.trim() : "",
          }))
      : [];

    if (localItems.length === 0) return;

    const remoteRes = await customerApi.getCart().catch(() => ({ success: true, data: [] }));
    const merged = new Map<
      string,
      { productId: number; varian: string; jumlah: number; catatan: string }
    >();

    for (const item of [...(remoteRes.data ?? []), ...localItems]) {
      const productId = Number(item.productId);
      const varian = (item.varian || "").trim();
      const catatan = (item.catatan || "").trim();
      const key = `${productId}::${varian.toLowerCase()}::${catatan.toLowerCase()}`;
      const prev = merged.get(key);
      merged.set(key, {
        productId,
        varian,
        catatan,
        jumlah: Math.min(99, (prev?.jumlah ?? 0) + Number(item.jumlah || 1)),
      });
    }

    await customerApi.updateCart([...merged.values()]);
  } catch {
    // Non-blocking: CartProvider akan mencoba menyinkronkan ulang di halaman pelanggan.
  }
}

export function LoginView() {
  const router = useRouter();
  const [mode, setMode] = useState<"masuk" | "daftar">("masuk");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nama, setNama] = useState("");
  const [noTelepon, setNoTelepon] = useState("");
  const [alamat, setAlamat] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const tab = new URLSearchParams(window.location.search).get("tab");
    if (tab === "daftar") {
      setMode("daftar");
    }
  }, []);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await authApi.unifiedLogin(email.trim(), password);
      if (!response.success || !response.data) {
        setError("Email atau kata sandi belum cocok. Periksa kembali lalu coba lagi.");
        return;
      }

      const nextPath = resolveSafeNextPath();
      if (response.data.portal === "ADMIN") {
        const destination = nextPath && nextPath.startsWith("/dashboard") && !nextPath.startsWith("/dashboard-customer")
          ? nextPath
          : "/dashboard";
        router.replace(destination);
        return;
      }

      await mergeGuestCartToServer();
      const destination =
        nextPath && (nextPath.startsWith("/dashboard-customer") || nextPath.startsWith("/customer"))
          ? nextPath
          : "/dashboard-customer/pesanan";
      router.replace(destination);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Login belum berhasil. Silakan coba lagi.";
      if (/429|terlalu banyak/i.test(message)) {
        setError(message);
      } else if (/403|nonaktif|dinonaktifkan|tidak aktif/i.test(message)) {
        setError(message);
      } else if (/401|unauthorized|invalid|password|email|salah|tidak valid/i.test(message)) {
        setError("Email atau kata sandi belum cocok. Periksa kembali lalu coba lagi.");
      } else {
        setError("Layanan sedang sulit dijangkau. Periksa koneksi internet Anda lalu coba lagi.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await customerApi.register({
        nama: nama.trim(),
        email: email.trim(),
        noTelepon: noTelepon.trim(),
        alamat: alamat.trim(),
        password,
      });
      await mergeGuestCartToServer();
      const nextPath = resolveSafeNextPath();
      const destination =
        nextPath && (nextPath.startsWith("/dashboard-customer") || nextPath.startsWith("/customer"))
          ? nextPath
          : "/dashboard-customer/pesanan";
      const params = new URLSearchParams({
        state: "welcome",
        nama: nama.trim(),
        email: email.trim(),
      });
      if (destination !== "/dashboard-customer/pesanan") {
        params.set("next", destination);
      }
      router.replace(`/customer/verifikasi-email?${params.toString()}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Pendaftaran belum berhasil. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className="page-enter grid min-h-screen bg-cream lg:grid-cols-[minmax(0,1.04fr)_minmax(440px,.96fr)]"
      style={{ fontFamily: "var(--font-plus-jakarta), system-ui, sans-serif" }}
    >
      <BrandPanel />

      <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-cream px-5 py-10 sm:px-8">
        <svg aria-hidden="true" viewBox="0 0 64 64" className="pointer-events-none absolute left-[7%] top-7 hidden size-14 text-[#E4E1DA] lg:block">
          <path d="M12 25h40l-3 23a6 6 0 0 1-6 5H21a6 6 0 0 1-6-5l-3-23Z" fill="none" stroke="currentColor" strokeWidth="2.5" />
          <path d="M22 18c0-3 2-3 2-6m8 6c0-3 2-3 2-6m8 6c0-3 2-3 2-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.5" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 64 64" className="pointer-events-none absolute right-[7%] top-8 hidden size-14 text-[#E4E1DA] lg:block">
          <path d="M12 36c9-16 24-21 39-16-2 7-5 12-10 15l8 9-5 5-10-8c-5 3-11 3-18 1l-4 5-5-5 5-6Z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="2.5" />
          <circle cx="41" cy="27" r="1.5" fill="currentColor" />
        </svg>
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-[.12em] right-2 hidden select-none text-[clamp(8rem,16vw,13rem)] font-black leading-none tracking-[-.08em] text-[#173675]/[.045] lg:block">
          SOJU
        </span>
        <div className="relative z-10 w-full max-w-[430px]">
          <Link href="/customer" className="mb-7 inline-flex items-center gap-3 rounded-xl lg:hidden">
            <Image src="/soju.png" alt="" width={40} height={40} loading="eager" className="size-10 shrink-0 rounded-full object-cover shadow-blue" />
            <span className="leading-tight">
              <span className="block text-[18px] font-extrabold text-ink">SOJU</span>
              <span className="block text-[10px] font-semibold tracking-[.08em] text-brand">KULINER &amp; FROZEN FOOD</span>
            </span>
          </Link>
          <LoginCard
            mode={mode}
            onModeChange={(nextMode) => {
              setMode(nextMode);
              setError("");
            }}
            email={email}
            onEmail={setEmail}
            password={password}
            onPassword={setPassword}
            nama={nama}
            onNama={setNama}
            noTelepon={noTelepon}
            onNoTelepon={setNoTelepon}
            alamat={alamat}
            onAlamat={setAlamat}
            loading={loading}
            error={error}
            onLoginSubmit={handleLogin}
            onRegisterSubmit={handleRegister}
          />
        </div>
      </section>
    </main>
  );
}
