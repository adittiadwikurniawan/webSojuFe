import Image from "next/image";

type SidebarBrandProps = {
  onClose?: () => void;
};

/** Logo + nama usaha di bagian atas sidebar, dengan tombol tutup pada drawer <1024px. */
export function SidebarBrand({ onClose }: SidebarBrandProps) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-slate-200/90 px-5 py-4">
      <div className="flex min-w-0 items-center gap-3">
        <Image src="/soju.png" alt="" width={36} height={36} loading="eager" className="size-9 shrink-0 rounded-full border border-slate-200 object-cover" />
        <div className="min-w-0">
          <div className="text-[17px] font-extrabold tracking-tight text-[#1E3A8A]">SOJU FnB</div>
          <div className="truncate text-[11px] font-semibold tracking-wide text-slate-500">FROZEN FOOD &amp; OPERASIONAL</div>
        </div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup menu navigasi"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 lg:hidden"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}
