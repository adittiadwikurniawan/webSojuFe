import { Suspense } from "react";
import { CustomersCrmView } from "./components/CustomersCrmView";

export default function CustomersCrmPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat halaman Pelanggan &amp; Promo…
        </div>
      }
    >
      <CustomersCrmView />
    </Suspense>
  );
}
