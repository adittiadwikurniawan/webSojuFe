"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function MobilePaymentReturnBridgePage() {
  const [orderId, setOrderId] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("order_id") || "";
    const txStatus = params.get("transaction_status") || "";
    setOrderId(id);
    setStatus(txStatus);

    const deepLink = `soju://payment-finish${id ? `?order_id=${encodeURIComponent(id)}${txStatus ? `&transaction_status=${encodeURIComponent(txStatus)}` : ""}` : ""}`;
    const timer = window.setTimeout(() => {
      window.location.href = deepLink;
    }, 350);
    return () => window.clearTimeout(timer);
  }, []);

  const deepLinkHref = `soju://payment-finish${orderId ? `?order_id=${encodeURIComponent(orderId)}${status ? `&transaction_status=${encodeURIComponent(status)}` : ""}` : ""}`;
  const webOrdersHref = orderId
    ? `/dashboard-customer/pesanan?order_id=${encodeURIComponent(orderId)}`
    : "/dashboard-customer/pesanan";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF8FF] px-5 py-12">
      <div className="w-full max-w-[440px] rounded-3xl border border-[#E2E7FF] bg-white p-7 text-center shadow-sm">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669]">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <path d="m9 11 3 3L22 4" />
          </svg>
        </div>
        <h1 className="mt-4 text-xl font-bold text-[#131B2E]">Kembali ke Aplikasi SOJU</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-slate-600">
          Pembayaran Midtrans Anda telah diproses{orderId ? ` untuk pesanan ${orderId}` : ""}. Klik tombol di bawah jika aplikasi SOJU tidak terbuka otomatis.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <a
            href={deepLinkHref}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#1E3A8A] px-5 text-[15px] font-bold text-white transition hover:opacity-95"
          >
            Buka Aplikasi SOJU
          </a>
          <Link
            href={webOrdersHref}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-[#CBD5E1] bg-white px-5 text-[14px] font-semibold text-[#1E3A8A] transition hover:bg-[#F8FAFC]"
          >
            Lihat Pesanan &amp; Struk di Web
          </Link>
        </div>
      </div>
    </main>
  );
}
