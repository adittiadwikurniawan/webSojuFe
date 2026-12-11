"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronDown, ChevronUp, Copy, CreditCard, RefreshCw, ShieldCheck } from "@/components/ui/Icons";
import { customerApi } from "@/lib/customerApi";
import { isDemoPreviewSession } from "@/lib/demo-preview";
import { humanizeApiError, isAuthOrRateLimitError } from "@/lib/errorHumanizer";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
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
  const searchParams = useSearchParams();
  const orderParam = typeof params?.id === "string" ? decodeURIComponent(params.id) : "";
  const shouldAutoOpen = searchParams.get("autopen") === "1";

  const [order, setOrder] = useState<any | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<MidtransPaymentConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const pollBusyRef = useRef(false);
  const pollingStoppedRef = useRef(false);
  const autoOpenedRef = useRef(false);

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
        if (res.message && !silent) {
          setStatusMessage(res.message);
        }
      } catch (cause: unknown) {
        if (isAuthOrRateLimitError(cause)) {
          pollingStoppedRef.current = true;
        }
        if (!silent) {
          setError(
            humanizeApiError(
              cause,
              "Belum dapat memeriksa status pembayaran saat ini. Pastikan pembayaran sudah diselesaikan di jendela Midtrans lalu klik cek lagi."
            )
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

  // Muat detail pesanan & konfigurasi publik Midtrans + langsung cek status 1x
  useEffect(() => {
    if (!orderParam) return;
    if (!isDemoPreviewSession() && !customerApi.isAuthenticated()) {
      router.replace(
        `/login?next=${encodeURIComponent(`/customer/pembayaran/${orderParam}`)}`
      );
      return;
    }

    let cancelled = false;
    pollingStoppedRef.current = false;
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
      .catch((cause: unknown) => {
        if (cancelled) return;
        setError(humanizeApiError(cause, "Pesanan tidak ditemukan."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [orderParam, router]);

  const handleOpenMidtrans = useCallback(async () => {
    if (!order) return;
    setError("");
    await openMidtransSnapPayment({
      snapToken: order.snapToken,
      snapRedirectUrl: order.snapRedirectUrl,
      config: paymentConfig,
      callbacks: {
        onSuccess: () => {
          void verifyWithMidtrans(order.id);
        },
        onPending: () => {
          setStatusMessage(
            "Metode pembayaran sudah dipilih. Selesaikan transfer atau pemindaian QRIS — halaman ini otomatis berubah setelah dana diterima."
          );
          void verifyWithMidtrans(order.id, { silent: true });
        },
        onError: () => {
          setError("Pembayaran belum selesai. Silakan buka kembali jendela pembayaran.");
        },
        onClose: () => {
          void verifyWithMidtrans(order.id, { silent: true });
        },
      },
    });
  }, [order, paymentConfig, verifyWithMidtrans]);

  // Auto-buka popup Midtrans Snap begitu tiba dari Checkout (?autopen=1)
  useEffect(() => {
    if (!shouldAutoOpen || !isPending || !order || autoOpenedRef.current) return;
    if (!order.snapToken && !order.snapRedirectUrl) return;
    autoOpenedRef.current = true;
    void handleOpenMidtrans();
  }, [shouldAutoOpen, isPending, order, handleOpenMidtrans]);

  // Countdown 1 detik untuk batas waktu bayar
  useEffect(() => {
    if (!isPending) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isPending]);

  // SSE real-time listener untuk PEMBAYARAN_LUNAS (dengan auto-reconnect)
  useEffect(() => {
    if (!isPending || !order?.id || isDemoPreviewSession()) return;
    const targetId = order.id;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let attempts = 0;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      try {
        source = new EventSource(customerApi.notifications.streamUrl, {
          withCredentials: true,
        });
        source.onopen = () => {
          attempts = 0;
        };
        source.addEventListener("notification", (evt) => {
          try {
            const parsed = JSON.parse((evt as MessageEvent).data || "{}");
            if (parsed?.tipe === "PEMBAYARAN_LUNAS") {
              void verifyWithMidtrans(targetId, { silent: true });
            }
          } catch {
            // ignore malformed SSE event
          }
        });
        source.onerror = () => {
          source?.close();
          source = null;
          if (disposed || attempts >= 5) return;
          const delay = Math.min(12000, 3000 * Math.pow(2, attempts));
          attempts += 1;
          reconnectTimer = window.setTimeout(connect, delay);
        };
      } catch {
        // Fallback ke polling 5 detik
      }
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      source?.close();
    };
  }, [isPending, order?.id, verifyWithMidtrans]);

  // Polling cepat tiap 2,5 detik + cek langsung 1x saat halaman pending terbuka
  // (berhenti otomatis jika 401/403/429 atau sudah lunas)
  useEffect(() => {
    if (!isPending || !order?.id) return;
    const targetId = order.id;

    const tick = async () => {
      if (pollBusyRef.current || pollingStoppedRef.current) return;
      pollBusyRef.current = true;
      try {
        await verifyWithMidtrans(targetId, { silent: true });
      } finally {
        pollBusyRef.current = false;
      }
    };

    // Segera verifikasi 1x saat tiba di halaman pembayaran (mis. setelah redirect dari Midtrans)
    void tick();

    const interval = window.setInterval(() => {
      void tick();
    }, 2500);

    const onVisible = () => {
      if (document.visibilityState === "visible" && !pollingStoppedRef.current) {
        void tick();
      }
    };
    const onNotif = (evt: Event) => {
      const detail = (evt as CustomEvent<{
        notification?: { tipe?: string };
      }>).detail;
      if (String(detail?.notification?.tipe || "").toUpperCase() === "PEMBAYARAN_LUNAS") {
        void tick();
      }
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("soju:notification", onNotif);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("soju:notification", onNotif);
    };
  }, [isPending, order?.id, verifyWithMidtrans]);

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
          <div className="mx-auto size-10 animate-spin rounded-full border-3 border-[#DAE2FD] border-t-[#1565F5]" />
          <p className="mt-4 text-[14.5px] font-medium text-slate-600">
            Memuat rincian pembayaran…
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
            className="mt-6 inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#1565F5] px-6 text-[14px] font-bold text-white"
          >
            Ke Pesanan Saya
          </Link>
        </div>
      </section>
    );
  }

  const orderCode = order.midtransOrderId || order.kode;
  const msLeft = order.paymentExpiredAt
    ? new Date(order.paymentExpiredAt).getTime() - nowTick
    : 0;

  // STATE 2: PEMBAYARAN BERHASIL + STRUK DIGITAL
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
              Pembayaran Terkonfirmasi · SOJU FnB
            </p>
            <h1 className="mt-1.5 text-[26px] font-bold tracking-[-0.02em] text-[#111827]">
              Pembayaran Berhasil!
            </h1>
            <p className="mt-2 text-[14.5px] leading-relaxed text-slate-600">
              Terima kasih! Pesanan Anda sedang{" "}
              <strong className="text-[#111827]">
                {statusLabel[order.status] || "menunggu konfirmasi dapur"}
              </strong>{" "}
              SOJU FnB.
            </p>
          </div>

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
                <p>Terverifikasi Pada: {new Date(order.paidAt).toLocaleString("id-ID")}</p>
              )}
              {order.alamat && <p>Pengiriman: {order.alamat}</p>}
            </div>

            <div className="my-3 space-y-1.5 border-y border-dashed border-[#A7F3D0] py-3">
              {(order.item || []).map((item: any) => (
                <div key={item.id} className="flex justify-between gap-3 text-[13.5px]">
                  <span>
                    {item.namaProduk}
                    {item.varian ? ` (${item.varian})` : ""} × {item.jumlah}
                  </span>
                  <span className="font-semibold tabular-nums">{money(item.subtotal)}</span>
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
              className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-[#1565F5] px-5 text-[14.5px] font-bold text-white transition hover:bg-[#0B57D0]"
            >
              Pantau Pesanan Saya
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

  // STATE 3: KEDALUWARSA / DIBATALKAN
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
              className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-[#1565F5] px-5 text-[14.5px] font-bold text-white"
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

  // STATE 1: MENUNGGU PEMBAYARAN (Bersih, profesional, tanpa teks simulator)
  return (
    <section className="min-h-[75vh] bg-[#FAF8FF] px-5 py-10">
      <div className="mx-auto max-w-[560px] rounded-3xl border border-[#D8E2FF] bg-white p-6 shadow-sm sm:p-8">
        <div className="text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-1.5 text-xs font-bold text-[#1D4ED8]">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#2563EB] opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-[#1D4ED8]" />
            </span>
            Menunggu Pembayaran
          </div>
          <h1 className="mt-3 text-[24px] font-bold tracking-[-0.02em] text-[#111827] sm:text-[26px]">
            Selesaikan Pembayaran Anda
          </h1>
          <p className="mt-1.5 text-[14px] leading-relaxed text-slate-600">
            Pilih metode pembayaran pilihan Anda (QRIS, Virtual Account, atau E-Wallet). Halaman ini otomatis berubah setelah pembayaran diterima.
          </p>
        </div>

        {/* Ringkasan Tagihan */}
        <div className="mt-6 rounded-2xl border border-[#E2E7FF] bg-[#F8FAFF] p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[13px] font-semibold text-slate-600">Total Tagihan</span>
            <span className="text-[26px] font-extrabold tabular-nums text-[#1565F5]">
              {money(order.total)}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E7FF] pt-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Nomor Pesanan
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
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#1E3A8A] transition hover:bg-[#EFF6FF]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Tersalin" : "Salin"}
              </button>
            </div>
          </div>

          {/* Detail Item Expandable */}
          <div className="mt-3 border-t border-[#E2E7FF] pt-2.5">
            <button
              type="button"
              onClick={() => setDetailOpen((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-slate-600 hover:text-[#1565F5]"
            >
              <span>Detail Pesanan ({(order.item || []).length} menu)</span>
              {detailOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {detailOpen && (
              <div className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                {(order.item || []).map((item: any) => (
                  <div key={item.id} className="flex justify-between gap-2">
                    <span>
                      {item.namaProduk}
                      {item.varian ? ` (${item.varian})` : ""} × {item.jumlah}
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {money(item.subtotal)}
                    </span>
                  </div>
                ))}
                {order.alamat && (
                  <p className="pt-1 text-[11.5px] text-slate-500">Pengiriman: {order.alamat}</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Tombol Utama Pembayaran */}
        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={() => void handleOpenMidtrans()}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#1565F5] px-6 text-[15px] font-bold text-white shadow-sm transition hover:bg-[#0B57D0]"
          >
            <CreditCard className="h-4.5 w-4.5" />
            Bayar Sekarang via Midtrans
          </button>

          <button
            type="button"
            disabled={checking}
            onClick={() => void verifyWithMidtrans(order.id)}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-5 text-[14px] font-semibold text-[#1E3A8A] transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
            {checking ? "Memeriksa Status Pembayaran…" : "Saya Sudah Bayar · Cek Status"}
          </button>

          <div className="flex items-start gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              {statusMessage ||
                "Transaksi dilindungi Midtrans. Status pesanan akan otomatis diperbarui menjadi Lunas segera setelah pembayaran Anda diterima."}
            </span>
          </div>
        </div>

        <FormErrorCard
          title="Kendala pembayaran"
          message={error}
          onDismiss={() => setError("")}
          className="mt-4"
        />

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-[13.5px]">
          <Link
            href="/dashboard-customer/pesanan"
            className="font-semibold text-slate-600 hover:text-[#1565F5]"
          >
            ← Riwayat Pesanan
          </Link>
          <span className="text-xs text-slate-500">Ongkir Gratis</span>
        </div>
      </div>
    </section>
  );
}
