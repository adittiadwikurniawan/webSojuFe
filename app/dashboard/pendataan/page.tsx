"use client";

import { TabelBebasTab } from "../data/components/TabelBebasTab";

export default function PendataanPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-bold leading-[1.15] tracking-[-.03em] text-ink sm:text-[32px]">
          Tabel Pendataan
        </h1>
        <p className="mt-1 text-[13.5px] text-body">
          Kelola tabel pendataan kustom (stok bahan, inventaris, jadwal, atau catatan operasional) secara terpisah dari pembukuan transaksi.
        </p>
      </div>
      <TabelBebasTab />
    </div>
  );
}
