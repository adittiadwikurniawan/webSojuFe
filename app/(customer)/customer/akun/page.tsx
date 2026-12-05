"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CustomerAccountRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    const query = typeof window !== "undefined" ? window.location.search : "";
    router.replace(`/login${query}`);
  }, [router]);

  return (
    <section className="px-5 py-16 text-center" style={{ backgroundColor: "#FAF8FF" }}>
      <p className="text-sm font-medium text-slate-600">Mengalihkan ke halaman masuk SOJU…</p>
    </section>
  );
}
