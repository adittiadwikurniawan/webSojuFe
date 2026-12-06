"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { customerApi } from "@/lib/customerApi";
import { isDemoPreviewSession } from "@/lib/demo-preview";
import {
  openMidtransSnapPayment,
  type MidtransPaymentConfig,
} from "@/lib/midtransSnap";

const money = (value: unknown) =>
  `Rp ${Math.round(Number(value || 0)).toLocaleString("id-ID")}`;

const statusLabel: Record<string, string> = {
  MENUNGGU_KONFIRMASI: "Menunggu konfirmasi dapur",
  DIPROSES: "Sedang disiapkan",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

function formatCountdown(msLeft: number): string {
  if (msLeft <= 0) return "00:00";
  const totalSeconds = Math.floor(msLeft / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function CustomerPaymentVerificationPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const orderParam = typeof params?.id === "string" ? decodeURIComponent(params.id) : "";

  const [order, setOrder] = useState<any | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<MidtransPaymentConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const pollBusyRef = useRef(false);

  const payStatus = useMemo(
    () => String(order?.paymentStatus || "PENDING").toUpperCase(),
    [order]
  );
  const isPaid = payStatus === "PAID" || payStatus === "SETTLEMENT";
  const isExpiredOrFailed =
    payStatus === "EXPIRED" ||
    payStatus === "EXPIRE" ||
    payStatus === "FAILED" ||
    payStatus === "FAILURE" ||
    payStatus === "CANCEL" ||
    String(order?.status || "").toUpperCase() === "DIBATALKAN";
  const isPending = Boolean(order) && !isPaid && !isExpiredOrFailed;

  const verifyWithMidtrans = useCallback(
    async (targetId: number | string, opts?: { silent?: boolean }) => {
      const silent = opts?.silent === true;
      if (!silent) {
        setChecking(true);
        setError("");
      }
      try {
        const res = await customerApi.syncOrderPayment(targetId, { silent });
        if (res.data) {
          setOrder(res.data);
        }
        if (res.message) {
          setStatusMessage(res.message);
        }
      } catch (cause: any) {
        if (!silent) {
          setError(
            cause?.message || "Gagal memeriksa status verifikasi ke Midtrans."
          );
        }
      } finally {
        if (!silent) {
          setChecking(false);
        }
      }
    },
    []
  );

  // Muat detail pesanan & konfigurasi publik Midtrans
  useEffect(() => {
    if (!orderParam) return;
    if (!isDemoPreviewSession() && !customerApi.isAuthenticated()) {
      router.replace(
        `/login?next=${encodeURIComponent(`/customer/pembayaran/${orderParam}`)}`
      );
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");

    void Promise.all([
      customerApi.getOrder(orderParam),
      customerApi
        .getPaymentConfig()
        .then((res) => res.data ?? null)
        .catch(() => null),
    ])
      .then(([orderRes, cfg]) => {
        if (cancelled) return;
        setOrder(orderRes.data);
        if (cfg) setPaymentConfig(cfg);
      })
      .catch((cause: any) => {
        if (cancelled) return;
        setError(cause?.message || "Pesanan tidak ditemukan.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [orderParam, router]);

  // Countdown 1 detik untuk batas waktu bayar
  useEffect(() => {
    if (!isPending) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isPending]);

  // Auto-cek verifikasi ke Midtrans Status API setiap 3 detik selama status masih PENDING
  // Hanya berubah ke "Pembayaran Berhasil" setelah Midtrans mengonfirmasi settlement/capture.
  useEffect(() => {
    if (!isPending || !order?.id) return;
    const targetId = order.id;

    const tick = async () => {
      if (pollBusyRef.current) return;
      pollBusyRef.current = true;
      try {
        await verifyWithMidtrans(targetId, { silent: true });
      } finally {
        pollBusyRef.current = false;
      }
    };

    const interval = window.setInterval(() => {
      void tick();
    }, 3000);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void tick();
      }
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isPending, order?.id, verifyWithMidtrans]);

  const handleOpenMidtrans = async () => {
    if (!order) return;
    setError("");
    await openMidtransSnapPayment({
      snapToken: order.snapToken,
      snapRedirectUrl: order.snapRedirectUrl,
      config: paymentConfig,
      callbacks: {
        // Jangan pernah langsung menandai berhasil di browser — selalu verifikasi ke Backend Midtrans!
        onSuccess: () => {
          void verifyWithMidtrans(order.id);
        },
        onPending: () => {
          setStatusMessage(
            "Metode pembayaran telah dipilih. Silakan lanjut ke Midtrans Sandbox Simulator untuk menyelesaikan pembayaran agar terverifikasi."
          );
          void verifyWithMidtrans(order.id, { silent: true });
        },
        onError: () => {
          setError("Pembayaran belum selesai di Midtrans. Silakan coba lagi.");
        },
        onClose: () => {
          void verifyWithMidtrans(order.id, { silent: true });
        },
      },
    });
  };

  const handleCopyCode = async () => {
    const code = order?.midtransOrderId || order?.kode || "";
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (loading) {
    return (
      <section className="min-h-[70vh] bg-[#FAF8FF] px-5 py-16">
        <div className="mx-auto max-w-[540px] rounded-3xl border border-[#E2E7FF] bg-white p-8 text-center">
          <div className="mx-auto size-10 animate-spin rounded-full border-3 border-[#DAE2FD] border-t-[#1E3A8A]" />
          <p className="mt-4 text-[14.5px] font-medium text-slate-600">
            Memuat status verifikasi pembayaran…
          </p>
        </div>
      </section>
    );
  }

  if (!order) {
    return (
      <section className="min-h-[70vh] bg-[#FAF8FF] px-5 py-16">
        <div className="mx-auto max-w-[540px] rounded-3xl border border-[#E2E7FF] bg-white p-8 text-center">
          <h1 className="text-xl font-bold text-[#131B2E]">Pesanan tidak ditemukan</h1>
          <p className="mt-2 text-[14px] text-slate-600">
            {error || "Periksa kembali tautan pesanan Anda."}
          </p>
          <Link
            href="/dashboard-customer/pesanan"
            className="mt-6 inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#1E3A8A] px-6 text-[14px] font-bold text-white"
          >
            Ke Pesanan Saya
          </Link>
        </div>
      </section>
    );
  }

  const orderCode = order.midtransOrderId || order.kode;
  const simulatorUrl =
    paymentConfig?.simulatorUrl || "https://simulator.sandbox.midtrans.com/";
  const isSandboxMode = paymentConfig ? !paymentConfig.isProduction : true;
  const msLeft = order.paymentExpiredAt
    ? new Date(order.paymentExpiredAt).getTime() - nowTick
    : 0;

  // ═══════════════════════════════════════════════════════════════
  // STATE 2: PEMBAYARAN BERHASIL (Hanya setelah terverifikasi Midtrans!)
  // ═══════════════════════════════════════════════════════════════
  if (isPaid) {
    const methodLabel = order.paymentMethod || order.paymentType;
    return (
      <section className="min-h-[72vh] bg-[#FAF8FF] px-5 py-10">
        <div className="mx-auto max-w-[560px] rounded-3xl border border-[#D1FAE5] bg-white p-6 shadow-sm sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-[#DCFCE7] text-[#059669]">
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <path d="m9 11 3 3L22 4" />
              </svg>
            </div>
            <p className="mt-4 text-xs font-extrabold uppercase tracking-[0.12em] text-[#059669]">
              Terverifikasi Midtrans · SOJU FnB
            </p>
            <h1 className="mt-1.5 text-[26px] font-bold tracking-[-0.02em] text-[#111827]">
              Pembayaran Berhasil!
            </h1>
            <p className="mt-2 text-[14.5px] leading-relaxed text-slate-600">
              Pembayaran Anda telah terverifikasi. Pesanan sedang{" "}
              <strong className="text-[#111827]">
                {statusLabel[order.status] || "menunggu konfirmasi dapur"}
              </strong>{" "}
              SOJU FnB.
            </p>
          </div>

          {/* Struk Digital SOJU */}
          <div className="mt-6 rounded-2xl border-2 border-dashed border-[#A7F3D0] bg-[#F8FFFB] p-5 text-[13.5px] text-[#064E3B]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#A7F3D0] pb-3">
              <div>
                <p className="text-[15px] font-extrabold tracking-tight text-[#065F46]">
                  STRUK DIGITAL SOJU FnB
                </p>
                <p className="font-mono text-xs text-[#047857]">{order.kode}</p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[36px] rounded-lg border border-[#059669] bg-white px-3 text-xs font-bold text-[#047857] transition hover:bg-[#ECFDF5] print:hidden"
              >
                Cetak Struk
              </button>
            </div>

            <div className="mt-3 space-y-1.5">
              <p>
                Status Pembayaran:{" "}
                <strong className="text-[#047857]">
                  LUNAS{methodLabel ? ` (${String(methodLabel).toUpperCase()})` : ""}
                </strong>
              </p>
              {order.paidAt && (
                <p>
                  Terverifikasi Pada:{" "}
                  {new Date(order.paidAt).toLocaleString("id-ID")}
                </p>
              )}
              {order.namaPenerima && <p>Penerima: {order.namaPenerima}</p>}
            </div>

            <div className="my-3 space-y-1.5 border-y border-dashed border-[#A7F3D0] py-3">
              {(order.item || []).map((item: any) => (
                <div key={item.id} className="flex justify-between gap-3 text-[13.5px]">
                  <span>
                    {item.namaProduk}
                    {item.varian ? ` (${item.varian})` : ""} × {item.jumlah}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {money(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[13px]">
                <span>Ongkos Kirim</span>
                <span className="font-semibold">Gratis (Rp 0)</span>
              </div>
              <div className="flex justify-between text-[16px] font-extrabold text-[#065F46]">
                <span>Total Dibayar</span>
                <span className="tabular-nums">{money(order.total)}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row print:hidden">
            <Link
              href={`/dashboard-customer/pesanan?kode=${encodeURIComponent(order.kode)}`}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-[#1E3A8A] px-5 text-[14.5px] font-bold text-white transition hover:bg-[#1565F5]"
            >
              Lihat Pesanan Saya
            </Link>
            <Link
              href="/customer/menu"
              className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full border border-[#CBD5E1] bg-white px-5 text-[14.5px] font-semibold text-[#1E3A8A] transition hover:bg-slate-50"
            >
              Pesan Menu Lagi
            </Link>
          </div>
        </div>
      </section>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // STATE 3: KEDALUWARSA / DIBATALKAN / GAGAL
  // ═══════════════════════════════════════════════════════════════
  if (isExpiredOrFailed) {
    return (
      <section className="min-h-[70vh] bg-[#FAF8FF] px-5 py-12">
        <div className="mx-auto max-w-[540px] rounded-3xl border border-red-200 bg-white p-7 text-center shadow-sm">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-red-50 text-red-600">
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="m15 9-6 6" />
              <path d="m9 9 6 6" />
            </svg>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#111827]">
            Pembayaran Kedaluwarsa atau Dibatalkan
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-slate-600">
            Pesanan <strong className="font-mono">{order.kode}</strong> tidak lagi menunggu pembayaran. Anda dapat membuat pesanan baru kapan saja.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/customer/menu"
              className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-[#1E3A8A] px-5 text-[14.5px] font-bold text-white"
            >
              Buat Pesanan Baru
            </Link>
            <Link
              href="/dashboard-customer/pesanan"
              className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-[14.5px] font-semibold text-slate-700"
            >
              Riwayat Pesanan
            </Link>
          </div>
        </div>
      </section>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // STATE 1: MENUNGGU VERIFIKASI PEMBAYARAN (Simulator Midtrans Sandbox)
  // ═══════════════════════════════════════════════════════════════
  return (
    <section className="min-h-[75vh] bg-[#FAF8FF] px-5 py-10">
      <div className="mx-auto max-w-[580px] rounded-3xl border border-[#D8E2FF] bg-white p-6 shadow-sm sm:p-8">
        {/* Status Menunggu Verifikasi */}
        <div className="text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-1.5 text-xs font-bold text-[#1D4ED8]">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#2563EB] opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-[#1D4ED8]" />
            </span>
            Menunggu Verifikasi Pembayaran
          </div>
          <h1 className="mt-3 text-[24px] font-bold tracking-[-0.02em] text-[#111827] sm:text-[26px]">
            Selesaikan Pembayaran Anda
          </h1>
          <p className="mt-1.5 text-[14px] leading-relaxed text-slate-600">
            Layar ini akan tetap menunggu hingga pembayaran Anda{" "}
            <strong className="text-[#111827]">terverifikasi di Midtrans</strong>{" "}
            (lewat Simulator Midtrans Sandbox), lalu otomatis menampilkan{" "}
            <strong className="text-[#059669]">Pembayaran Berhasil</strong>.
          </p>
        </div>

        {/* Ringkasan Tagihan & Kode Pesanan */}
        <div className="mt-6 rounded-2xl border border-[#E2E7FF] bg-[#F8FAFF] p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[13px] font-semibold text-slate-600">Total Tagihan</span>
            <span className="text-[24px] font-extrabold tabular-nums text-[#1E3A8A]">
              {money(order.total)}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E7FF] pt-3">
            <div>
              <p className="text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
                ID Pesanan Midtrans
              </p>
              <code className="font-mono text-[13.5px] font-bold text-[#111827]">
                {orderCode}
              </code>
            </div>
            <div className="flex items-center gap-2">
              {order.paymentExpiredAt && (
                <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-mono text-xs font-bold text-amber-800">
                  {formatCountdown(msLeft)}
                </span>
              )}
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="min-h-[36px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#1E3A8A] transition hover:bg-[#EFF6FF]"
              >
                {copied ? "✓ Tersalin" : "Salin ID"}
              </button>
            </div>
          </div>
        </div>

        {paymentConfig?.mockMode && (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900">
            <strong>Perhatian Konfigurasi Server:</strong> Kunci Midtrans Sandbox (<code>MIDTRANS_SERVER_KEY</code>) belum aktif di server ini, sehingga verifikasi Simulator Midtrans belum bisa menerima status <code>settlement</code>.
          </div>
        )}

        {/* 3 Langkah Pembayaran via Midtrans Sandbox Simulator */}
        <div className="mt-6 space-y-3">
          <div className="rounded-2xl border border-slate-200 p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#1E3A8A] text-xs font-extrabold text-white">
                1
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-bold text-[#111827]">
                  Pilih Metode Pembayaran di Midtrans
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600">
                  Pilih <strong>Virtual Account (BCA / BNI / BRI / Mandiri)</strong> atau{" "}
                  <strong>QRIS</strong> di jendela Midtrans untuk mendapatkan Nomor VA atau Kode QR.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleOpenMidtrans()}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#1E3A8A] px-5 text-[14px] font-bold text-white transition hover:bg-[#1565F5]"
                  >
                    Buka Pembayaran Midtrans
                  </button>
                  {order.snapRedirectUrl && (
                    <a
                      href={order.snapRedirectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-[13.5px] font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      Buka di Tab Baru ↗
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          {isSandboxMode && (
            <div className="rounded-2xl border border-slate-200 p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#1565F5] text-xs font-extrabold text-white">
                  2
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-bold text-[#111827]">
                    Bayar Lewat Simulator Midtrans Sandbox
                  </p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600">
                    Buka Simulator Sandbox, pilih kanal yang sama (mis. BCA VA / QRIS), tempel Nomor VA / QR dari langkah 1, lalu klik <strong>Inquire → Pay</strong>.
                  </p>
                  <a
                    href={simulatorUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#1565F5] bg-[#EEF4FF] px-5 text-[14px] font-bold text-[#1E3A8A] transition hover:bg-[#DCE8FF]"
                  >
                    Buka Simulator Midtrans Sandbox ↗
                  </a>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-[#D8E2FF] bg-[#F5F8FF] p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#059669] text-xs font-extrabold text-white">
                {isSandboxMode ? "3" : "2"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-bold text-[#111827]">
                  Verifikasi Otomatis Setiap 3 Detik
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600">
                  {statusMessage ||
                    "Setelah Anda menyelesaikan pembayaran di Simulator, halaman ini akan otomatis berganti menjadi Pembayaran Berhasil."}
                </p>
                <button
                  type="button"
                  disabled={checking}
                  onClick={() => void verifyWithMidtrans(order.id)}
                  className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#059669] bg-white px-5 text-[14px] font-bold text-[#047857] transition hover:bg-[#ECFDF5] disabled:opacity-50"
                >
                  {checking ? "Memeriksa ke Midtrans…" : "Saya Sudah Bayar · Cek Verifikasi"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-[13.5px]">
          <Link
            href="/dashboard-customer/pesanan"
            className="font-semibold text-slate-600 hover:text-[#1E3A8A]"
          >
            ← Kembali ke Riwayat Pesanan
          </Link>
          <span className="text-xs text-slate-500">
            {(order.item || []).length} menu · Ongkir Gratis
          </span>
        </div>
      </div>
    </section>
  );
}
