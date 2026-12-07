"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { MailCheck, Sparkles, CheckCircle2 } from "@/components/ui/Icons";
import { customerApi } from "@/lib/customerApi";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { FieldErrorCard } from "@/components/ui/FieldErrorCard";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TECHNICAL_ERROR_PATTERN = /fetch|load failed|network|an error occurred|http error/i;
const GENERIC_RESEND_MESSAGE =
  "Tautan verifikasi baru telah dikirim ke email kamu. Silakan cek kotak masuk atau folder spam.";

function resolveErrorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof TypeError) return fallback;
  if (cause instanceof Error) {
    const message = cause.message.trim();
    if (message && !TECHNICAL_ERROR_PATTERN.test(message)) {
      return message;
    }
  }
  return fallback;
}

function resolveSafeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard-customer/pesanan";
  }
  return raw;
}

type VerifyStatus = "idle" | "verifying" | "verified" | "error";
type VerifyEmailResponse = Awaited<ReturnType<typeof customerApi.verifyEmail>>;
type VerifyResult = {
  token: string;
  status: "verified" | "error";
  message: string;
  nama: string;
  email: string;
};

function CustomerVerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const queryState = searchParams.get("state")?.trim() ?? "";
  const queryName = searchParams.get("nama")?.trim() ?? "";
  const queryEmail = searchParams.get("email")?.trim() ?? "";
  const source = searchParams.get("source")?.trim().toLowerCase() ?? "web";
  const nextPath = resolveSafeNextPath(searchParams.get("next"));

  const inFlightRef = useRef<{ token: string; promise: Promise<VerifyEmailResponse> } | null>(null);

  const [onboardingStep, setOnboardingStep] = useState<"welcome" | "sent">(
    queryState === "welcome" ? "welcome" : "sent"
  );
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [email, setEmail] = useState(queryEmail);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resendError, setResendError] = useState("");
  const [resendMessage, setResendMessage] = useState("");

  useEffect(() => {
    if (queryState === "welcome" || queryState === "sent") {
      setOnboardingStep(queryState);
    }
  }, [queryState]);

  useEffect(() => {
    if (queryEmail) {
      setEmail(queryEmail);
    }
  }, [queryEmail]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const verifyStatus: VerifyStatus = !token
    ? "idle"
    : verifyResult?.token === token
      ? verifyResult.status
      : "verifying";
  const verifyMessage = verifyResult?.token === token ? verifyResult.message : "";
  const verifiedName = verifyResult?.token === token ? verifyResult.nama : "";
  const verifiedEmail = verifyResult?.token === token ? verifyResult.email : "";

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    if (!inFlightRef.current || inFlightRef.current.token !== token) {
      inFlightRef.current = {
        token,
        promise: customerApi.verifyEmail(token),
      };
    }

    inFlightRef.current.promise
      .then((response) => {
        if (cancelled) return;
        setVerifyResult({
          token,
          status: "verified",
          nama: response.data?.nama?.trim() || "Pelanggan",
          email: response.data?.email || "",
          message: response.message || "Email Anda berhasil diverifikasi.",
        });
      })
      .catch((cause) => {
        if (cancelled) return;
        setVerifyResult({
          token,
          status: "error",
          nama: "",
          email: "",
          message: resolveErrorMessage(
            cause,
            "Tautan verifikasi tidak valid atau sudah kedaluwarsa. Kamu dapat mengirim ulang email verifikasi di bawah ini."
          ),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function triggerResend(targetEmail: string) {
    const trimmedEmail = targetEmail.trim();
    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setResendError("Masukkan alamat email yang valid.");
      return;
    }

    setResending(true);
    setResendError("");
    setResendMessage("");
    try {
      const response = await customerApi.resendVerification(trimmedEmail);
      setResendMessage(response.message || GENERIC_RESEND_MESSAGE);
      setCooldown(60);
    } catch (cause) {
      setResendError(
        resolveErrorMessage(
          cause,
          "Pengiriman ulang email verifikasi belum berhasil. Silakan coba lagi."
        )
      );
    } finally {
      setResending(false);
    }
  }

  async function handleResendSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await triggerResend(email);
  }

  // Screen 1 & Screen 2 — Pasca-daftar (Welcome -> Cek Email Kamu)
  if (!token && (queryState === "welcome" || queryState === "sent")) {
    const displayName = queryName || "Pelanggan";
    const displayEmail = queryEmail || email || "email kamu";

    if (onboardingStep === "welcome") {
      return (
        <div className="c-rise mx-auto flex min-h-[64vh] w-full max-w-[440px] flex-col items-center justify-between overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-[0_18px_48px_rgba(21,101,245,0.10)]">
          <div className="flex w-full flex-col items-center bg-gradient-to-br from-[#0F2F7F] via-[#1565F5] to-[#3B82F6] px-7 py-10 text-center text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-xs">
              <Image src="/soju.png" alt="SOJU" width={44} height={44} className="rounded-xl object-cover" />
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-50">
              <Sparkles className="h-3.5 w-3.5" />
              Akun Berhasil Dibuat
            </span>
            <p className="mt-4 text-[24px] font-bold leading-snug tracking-[-0.02em]">
              Halo, {displayName}!
            </p>
            <h1 className="mt-1 text-[15px] font-medium text-blue-100">
              Selamat Datang di <span className="font-bold text-white">SOJU FnB</span>
            </h1>
          </div>

          <div className="w-full space-y-5 px-7 py-7 text-center">
            <p className="text-[13.5px] leading-relaxed text-slate-600">
              Sekarang kamu bisa menikmati promo spesial, pantau pesanan secara langsung, dan pesan ulang menu favorit dengan satu sentuhan.
            </p>
            <button
              type="button"
              onClick={() => setOnboardingStep("sent")}
              className="c-press inline-flex h-12 w-full items-center justify-center rounded-xl bg-[#1565F5] px-6 text-[15px] font-semibold text-white shadow-[0_8px_20px_rgba(21,101,245,0.22)] transition-colors hover:bg-[#0B57D0]"
            >
              Lanjutkan Verifikasi Email →
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="c-rise mx-auto flex min-h-[64vh] w-full max-w-[440px] flex-col items-center justify-center rounded-3xl border border-[#E2E8F0] bg-white px-7 py-10 text-center shadow-[0_12px_36px_rgba(15,23,42,0.05)]">
        <div className="w-full space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#1565F5]">
            <MailCheck className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-[24px] font-bold leading-tight tracking-[-0.02em] text-[#111827]">
              Cek Email Kamu
            </h1>
            <p className="mx-auto max-w-[330px] text-[13.5px] leading-relaxed text-[#64748B]">
              Kami telah mengirimkan tautan verifikasi ke{" "}
              <span className="font-semibold text-[#1E293B]">{displayEmail}</span>.
              Periksa juga folder <strong>Spam</strong> atau <strong>Promosi</strong> jika belum masuk.
            </p>
          </div>

          {resendMessage && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-4 py-3 text-[13px] leading-relaxed text-[#166534]"
            >
              {resendMessage}
            </p>
          )}

          <FormErrorCard
            title="Gagal mengirim ulang"
            message={resendError}
            onDismiss={() => setResendError("")}
            className="text-left"
          />

          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={() => router.replace(nextPath)}
              className="c-press inline-flex h-12 w-full items-center justify-center rounded-xl bg-[#1565F5] px-6 text-[15px] font-semibold text-white shadow-[0_8px_20px_rgba(21,101,245,0.22)] transition-colors hover:bg-[#0B57D0]"
            >
              Lanjut Belanja
            </button>

            {queryEmail && (
              <button
                type="button"
                disabled={resending || cooldown > 0}
                onClick={() => void triggerResend(queryEmail)}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-4 text-[13.5px] font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resending
                  ? "Mengirim ulang…"
                  : cooldown > 0
                    ? `Kirim ulang email (${cooldown} dtk)`
                    : "Kirim ulang email verifikasi"}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Screen 5 — Berhasil Verifikasi (Minimalis putih persis mockup)
  if (verifyStatus === "verified") {
    const isMobileSource = source === "mobile";
    const continueHref = customerApi.isAuthenticated() ? nextPath : "/login";

    return (
      <div className="c-rise mx-auto flex min-h-[68vh] w-full max-w-[440px] flex-col items-center justify-center rounded-3xl border border-[#E2E8F0] bg-white px-7 py-12 text-center shadow-[0_12px_36px_rgba(15,23,42,0.05)]">
        <div className="w-full space-y-8" role="status" aria-live="polite">
          <div className="space-y-2">
            <p className="text-[28px] font-normal leading-tight tracking-[-0.02em] text-[#2D1B4E]">
              Halo! <span className="font-bold text-[#1E1B4B]">{verifiedName || "Pelanggan"}</span>
            </p>
            <h1 className="text-[17px] font-medium leading-relaxed text-[#3B2A5A]">
              Akun Kamu Sudah Diverifikasi
            </h1>
            {verifiedEmail && (
              <p className="pt-1 text-[13px] text-[#64748B]">{verifiedEmail}</p>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {isMobileSource ? (
              <>
                <a
                  href="soju://email-verified"
                  className="c-press inline-flex h-13 w-full items-center justify-center rounded-full bg-[#1565F5] px-6 text-[15px] font-semibold text-white shadow-[0_8px_22px_rgba(21,101,245,0.24)] transition-colors hover:bg-[#0B57D0]"
                >
                  Lanjutkan ke SOJU FnB
                </a>
                <Link
                  href={continueHref}
                  className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#E2E8F0] bg-white px-5 text-[14px] font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
                >
                  Lanjutkan di Web
                </Link>
              </>
            ) : (
              <Link
                href={continueHref}
                className="c-press inline-flex h-13 w-full items-center justify-center rounded-full bg-[#1565F5] px-6 text-[15px] font-semibold text-white shadow-[0_8px_22px_rgba(21,101,245,0.24)] transition-colors hover:bg-[#0B57D0]"
              >
                Lanjutkan ke SOJU FnB
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Verifying / Error / Kirim Ulang manual
  return (
    <div className="c-rise mx-auto w-full max-w-[460px] rounded-3xl border border-[#E2E8F0] bg-white p-7 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-8">
      <p className="text-xs font-bold uppercase tracking-widest text-[#1565F5]">
        Verifikasi Akun SOJU FnB
      </p>
      <h1 className="mt-2 text-2xl font-bold text-[#111827]">
        {verifyStatus === "verifying" ? "Memverifikasi Email…" : "Verifikasi Email"}
      </h1>

      {verifyStatus === "verifying" && (
        <div
          role="status"
          aria-live="polite"
          className="mt-6 flex flex-col items-center gap-3 rounded-2xl bg-[#F8FAFC] p-6 text-center"
        >
          <span
            aria-hidden="true"
            className="size-8 animate-spin rounded-full border-[3px] border-[#1565F5]/25 border-t-[#1565F5]"
          />
          <p className="text-[14px] font-semibold text-[#111827]">
            Memverifikasi alamat email kamu…
          </p>
          <p className="text-[13px] text-[#64748B]">Mohon tunggu sebentar.</p>
        </div>
      )}

      {verifyStatus === "error" && (
        <FormErrorCard
          title="Verifikasi email gagal"
          message={verifyMessage}
          className="mt-5"
        />
      )}

      {(verifyStatus === "idle" || verifyStatus === "error") && (
        <div className="mt-5">
          <p className="text-[14px] leading-relaxed text-[#64748B]">
            Belum menerima email verifikasi atau tautan sudah kedaluwarsa? Masukkan email akun SOJU FnB kamu untuk mengirim ulang tautan verifikasi.
          </p>

          {resendMessage ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-5 space-y-4 rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-4 text-[14px] leading-relaxed text-[#166534]"
            >
              <div>
                <p className="font-bold">Cek Email Kamu</p>
                <p className="mt-1">{resendMessage}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResendMessage("");
                  setResendError("");
                }}
                className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#BBF7D0] bg-white text-[13.5px] font-semibold text-[#166534]"
              >
                Kirim ulang ke email lain
              </button>
            </div>
          ) : (
            <form onSubmit={handleResendSubmit} className="mt-5 flex flex-col gap-4" noValidate>
              <div className="space-y-1.5">
                <label
                  htmlFor="verify-email"
                  className="block text-xs font-bold uppercase tracking-wider text-[#334155]"
                >
                  Email akun
                </label>
                <input
                  id="verify-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  disabled={resending}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (resendError) setResendError("");
                  }}
                  placeholder="nama@email.com"
                  className="c-field h-12 w-full rounded-xl border border-[#CBD5E1] bg-white px-4 text-base text-[#111827] placeholder:text-[#94A3B8] outline-none focus:border-[#1565F5] disabled:opacity-60 sm:text-sm"
                />
                <FieldErrorCard message={resendError} />
              </div>

              <button
                type="submit"
                disabled={resending || !email.trim() || cooldown > 0}
                className="c-press inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1565F5] text-[14px] font-semibold text-white transition-colors hover:bg-[#0B57D0] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resending && (
                  <span
                    aria-hidden="true"
                    className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  />
                )}
                {resending
                  ? "Mengirim ulang…"
                  : cooldown > 0
                    ? `Kirim ulang (${cooldown} dtk)`
                    : "Kirim Ulang Email Verifikasi"}
              </button>
            </form>
          )}
        </div>
      )}

      <div className="mt-6 border-t border-[#E2E8F0] pt-4 text-center">
        <Link
          href="/login"
          className="text-sm font-semibold text-[#1E3A8A] underline-offset-4 hover:text-[#1565F5] hover:underline"
        >
          ← Kembali ke halaman masuk
        </Link>
      </div>
    </div>
  );
}

export default function CustomerVerifyEmailPage() {
  return (
    <section className="flex min-h-[calc(100vh-140px)] items-center justify-center bg-[#F8FAFC] px-5 py-10 sm:py-14">
      <Suspense
        fallback={
          <div className="mx-auto max-w-[440px] rounded-3xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B] shadow-sm">
            Memuat halaman verifikasi email…
          </div>
        }
      >
        <CustomerVerifyEmailContent />
      </Suspense>
    </section>
  );
}
