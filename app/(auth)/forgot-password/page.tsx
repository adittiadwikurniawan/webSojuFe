"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { MailCheck } from "@/components/ui/Icons";
import { authApi } from "@/lib/api";
import { humanizeApiError } from "@/lib/errorHumanizer";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { BrandPanel } from "../login/components/BrandPanel";
import { LoginField } from "../login/components/LoginField";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENERIC_CONFIRMATION =
  "Jika email terdaftar, tautan reset kata sandi telah dikirim. Silakan cek kotak masuk atau folder Spam/Promosi.";

export default function UnifiedForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [submittedMessage, setSubmittedMessage] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const sendResetLink = async (targetEmail: string) => {
    setLoading(true);
    setError("");
    setEmailError("");
    try {
      const response = await authApi.unifiedForgotPassword(targetEmail);
      setSubmittedMessage(response.message || GENERIC_CONFIRMATION);
      setCooldown(60);
    } catch (err: unknown) {
      setError(
        humanizeApiError(
          err,
          "Permintaan belum dapat diproses. Silakan coba lagi beberapa saat."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setEmailError("Format email tidak valid. Contoh: nama@email.com");
      return;
    }
    await sendResetLink(trimmedEmail);
  };

  return (
    <main
      className="page-enter grid min-h-screen bg-[#FAF8FF] lg:grid-cols-[minmax(0,1.04fr)_minmax(420px,.96fr)]"
      style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      <BrandPanel />

      <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAF8FF] px-5 py-10 sm:px-8">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[.12em] right-2 hidden select-none text-[clamp(8rem,16vw,13rem)] font-black leading-none tracking-[-.08em] text-[#00236F]/[.045] lg:block"
        >
          SOJU
        </span>

        <div className="relative z-10 w-full max-w-[400px]">
          <Link href="/customer" className="mb-7 inline-flex items-center gap-3 rounded-xl lg:hidden">
            <Image
              src="/soju.png"
              alt=""
              width={40}
              height={40}
              loading="eager"
              className="size-10 shrink-0 rounded-full object-cover shadow-blue"
            />
            <span className="leading-tight">
              <span className="block text-[18px] font-extrabold text-[#00236F]">SOJU</span>
              <span className="block text-[10px] font-semibold tracking-[.08em] text-[#0244FF]">
                KULINER &amp; FROZEN FOOD
              </span>
            </span>
          </Link>

          <div className="w-full rounded-[34px] bg-white/75 p-4 shadow-[0_18px_48px_rgba(0,35,111,.08)]">
            <div className="rounded-[24px] border border-[#E2E7FF] bg-white px-6 py-6 shadow-[0_6px_18px_rgba(0,35,111,.05)] sm:px-7 sm:py-7">
              <div className="mb-6">
                <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#0244FF]">
                  Pemulihan Akun SOJU
                </p>
                <h1 className="mt-2 text-[24px] font-bold leading-tight tracking-[-.03em] text-[#00236F]">
                  Lupa kata sandi?
                </h1>
                <p className="mt-1.5 text-[14px] leading-relaxed text-body">
                  Masukkan email akun SOJU Anda. Kami akan mengirimkan tautan untuk mengatur ulang kata sandi.
                </p>
              </div>

              {submittedMessage ? (
                <div className="space-y-5 py-2 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#1565F5]">
                    <MailCheck className="h-7 w-7" />
                  </div>
                  <div className="space-y-2" role="status" aria-live="polite">
                    <h2 className="text-[22px] font-bold tracking-[-.02em] text-[#111827]">
                      Cek Email Kamu
                    </h2>
                    <p className="mx-auto max-w-[340px] text-[13.5px] leading-relaxed text-[#64748B]">
                      {submittedMessage}
                    </p>
                    <p className="rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2 text-[12px] text-slate-600">
                      Belum menemukan email? Periksa juga folder <strong>Spam</strong> atau{" "}
                      <strong>Promosi</strong> di akun{" "}
                      <span className="font-semibold text-slate-800">{email.trim()}</span>.
                    </p>
                  </div>

                  <FormErrorCard message={error} onDismiss={() => setError("")} />

                  <div className="flex flex-col gap-2.5 pt-1">
                    <Link
                      href="/login"
                      className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#1565F5] px-6 text-[15px] font-semibold text-white shadow-[0_8px_20px_rgba(21,101,245,.22)] transition-colors hover:bg-[#0B57D0]"
                    >
                      Kembali ke Masuk
                    </Link>
                    <button
                      type="button"
                      disabled={loading || cooldown > 0}
                      onClick={() => void sendResetLink(email.trim())}
                      className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#E2E8F0] bg-white px-4 text-[13.5px] font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {loading
                        ? "Mengirim ulang…"
                        : cooldown > 0
                          ? `Kirim ulang tautan (${cooldown} dtk)`
                          : "Kirim ulang tautan"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedMessage("");
                        setError("");
                      }}
                      className="text-xs font-semibold text-slate-500 transition hover:text-slate-800"
                    >
                      Gunakan email lain
                    </button>
                  </div>
                </div>
              ) : (
                <form className="space-y-5" onSubmit={handleSubmit} noValidate>
                  <FormErrorCard
                    title="Gagal mengirim tautan"
                    message={error}
                    onDismiss={() => setError("")}
                  />

                  <LoginField
                    id="email"
                    label="Email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(v) => {
                      setEmail(v);
                      if (emailError) setEmailError("");
                      if (error) setError("");
                    }}
                    invalid={Boolean(error || emailError)}
                    error={emailError}
                    disabled={loading}
                    placeholder="nama@email.com"
                  />

                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0244FF] px-5 text-[14px] font-bold text-white shadow-[0_8px_18px_rgba(2,68,255,.22)] transition-colors hover:bg-[#00236F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0244FF] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading && (
                      <span
                        aria-hidden="true"
                        className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                      />
                    )}
                    {loading ? "Mengirim tautan…" : "Kirim tautan reset →"}
                  </button>
                </form>
              )}

              <div className="mt-6 border-t border-line-soft pt-4 text-center">
                <Link
                  href="/login"
                  className="inline-flex min-h-10 items-center justify-center rounded-lg px-3 text-[13px] font-semibold text-faint transition hover:text-[#00236F]"
                >
                  ← Kembali ke halaman masuk
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
