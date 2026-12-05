import Link from "next/link";
import { useState } from "react";
import { LoginField } from "./LoginField";

type LoginCardProps = {
  mode: "masuk" | "daftar";
  onModeChange: (mode: "masuk" | "daftar") => void;
  email: string;
  onEmail: (v: string) => void;
  password: string;
  onPassword: (v: string) => void;
  nama: string;
  onNama: (v: string) => void;
  noTelepon: string;
  onNoTelepon: (v: string) => void;
  alamat: string;
  onAlamat: (v: string) => void;
  loading: boolean;
  error: string;
  onLoginSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onRegisterSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
};

export function LoginCard({
  mode,
  onModeChange,
  email,
  onEmail,
  password,
  onPassword,
  nama,
  onNama,
  noTelepon,
  onNoTelepon,
  alamat,
  onAlamat,
  loading,
  error,
  onLoginSubmit,
  onRegisterSubmit,
}: LoginCardProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="w-full rounded-[34px] bg-white/65 p-4 shadow-[0_18px_48px_rgba(25,39,68,.08)]">
      <div className="rounded-[24px] border border-white bg-white px-6 py-6 shadow-[0_6px_18px_rgba(25,39,68,.05)] sm:px-7 sm:py-7">
        <div className="mb-5">
          <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-brand">Akun SOJU</p>
          <h2 className="mt-2 text-[24px] font-bold leading-tight tracking-[-.03em] text-ink">
            {mode === "masuk" ? "Masuk ke SOJU" : "Daftar Akun Pelanggan"}
          </h2>
          <p className="mt-1 text-[14px] leading-relaxed text-body">
            {mode === "masuk"
              ? "Satu pintu masuk untuk pelanggan maupun pengelola SOJU."
              : "Buat akun agar mudah memesan dan memantau status pesanan Anda."}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Pilih mode autentikasi"
          className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-app p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "masuk"}
            onClick={() => onModeChange("masuk")}
            className={`min-h-[44px] rounded-lg text-[14px] font-bold transition ${
              mode === "masuk"
                ? "bg-brand text-white shadow-sm"
                : "text-body hover:text-ink"
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "daftar"}
            onClick={() => onModeChange("daftar")}
            className={`min-h-[44px] rounded-lg text-[14px] font-bold transition ${
              mode === "daftar"
                ? "bg-brand text-white shadow-sm"
                : "text-body hover:text-ink"
            }`}
          >
            Daftar
          </button>
        </div>

        {error && (
          <div
            role="alert"
            aria-live="polite"
            className="mb-4 flex gap-3 rounded-xl border border-bad/15 bg-bad-tint px-4 py-3 text-[13.5px] leading-5 text-bad-text"
          >
            <svg className="mt-0.5 shrink-0" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4m0 4h.01" />
            </svg>
            {error}
          </div>
        )}

        {mode === "masuk" ? (
          <form className="space-y-4" onSubmit={onLoginSubmit}>
            <LoginField
              id="email"
              label="Email"
              type="email"
              autoComplete="username"
              inputMode="email"
              value={email}
              onChange={onEmail}
              invalid={!!error}
              placeholder="nama@email.com"
            />
            <div className="space-y-2">
              <LoginField
                id="password"
                label="Kata sandi"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={onPassword}
                invalid={!!error}
                placeholder="Masukkan kata sandi"
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    className="flex size-10 items-center justify-center rounded-lg text-faint transition hover:text-ink"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                      <circle cx="12" cy="12" r="3" />
                      {showPassword && <path d="M4 4l16 16" />}
                    </svg>
                  </button>
                }
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <Link
                  href="/customer/lupa-password"
                  className="font-semibold text-body underline-offset-4 transition hover:text-brand hover:underline"
                >
                  Lupa sandi pelanggan?
                </Link>
                <Link
                  href="/forgot-password"
                  className="font-semibold text-[#0244FF] underline-offset-4 transition hover:text-[#00236F] hover:underline"
                >
                  Lupa sandi pengelola?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !email.trim() || !password}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-[15px] font-bold text-white shadow-[0_8px_18px_rgba(25,105,255,.2)] transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              )}
              {loading ? "Memeriksa akun…" : "Masuk ke SOJU →"}
            </button>
          </form>
        ) : (
          <form className="space-y-3.5" onSubmit={onRegisterSubmit}>
            <LoginField
              id="reg-nama"
              label="Nama lengkap"
              type="text"
              autoComplete="name"
              value={nama}
              onChange={onNama}
              placeholder="Contoh: Ibu Siti Aminah"
            />
            <LoginField
              id="reg-telepon"
              label="Nomor WhatsApp / Telepon"
              type="text"
              autoComplete="tel"
              inputMode="tel"
              value={noTelepon}
              onChange={onNoTelepon}
              placeholder="08xxxxxxxxxx"
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reg-alamat" className="text-[13px] font-bold text-ink">
                Alamat pengantaran
              </label>
              <textarea
                id="reg-alamat"
                required
                rows={2}
                autoComplete="street-address"
                value={alamat}
                onChange={(e) => onAlamat(e.target.value)}
                placeholder="Jl. Merdeka No. 10, RT/RW, patokan rumah"
                className="w-full rounded-input border border-line bg-white px-4 py-3 text-[15px] text-ink placeholder:text-faint outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/15 sm:text-[14px]"
              />
            </div>
            <LoginField
              id="reg-email"
              label="Email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={onEmail}
              placeholder="nama@email.com"
            />
            <LoginField
              id="reg-password"
              label="Kata sandi (minimal 8 karakter)"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={onPassword}
              placeholder="Minimal 8 karakter"
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="flex size-10 items-center justify-center rounded-lg text-faint transition hover:text-ink"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                    <circle cx="12" cy="12" r="3" />
                    {showPassword && <path d="M4 4l16 16" />}
                  </svg>
                </button>
              }
            />

            <button
              type="submit"
              disabled={loading || !nama.trim() || !noTelepon.trim() || !alamat.trim() || !email.trim() || password.length < 8}
              className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-[15px] font-bold text-white shadow-[0_8px_18px_rgba(25,105,255,.2)] transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              )}
              {loading ? "Mendaftarkan akun…" : "Buat Akun Pelanggan →"}
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-line-soft pt-4 text-center">
          <Link
            href="/customer"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 text-[14px] font-semibold text-body transition hover:text-ink"
          >
            ← Kembali ke halaman katalog SOJU
          </Link>
        </div>
      </div>
    </div>
  );
}
