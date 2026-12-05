"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CustomerForgotPasswordRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/forgot-password");
  }, [router]);

  return (
    <section className="px-5 py-16 text-center" style={{ backgroundColor: "#FAF8FF" }}>
      <p className="text-sm font-medium text-slate-600">
        Mengalihkan ke halaman pemulihan kata sandi SOJU…
      </p>
    </section>
  );
}
