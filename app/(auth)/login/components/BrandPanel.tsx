import Image from "next/image";
import Link from "next/link";
import { ShieldCheck, Sparkles, Truck } from "@/components/ui/Icons";

export function BrandPanel() {
  return (
    <section className="relative hidden overflow-hidden bg-[linear-gradient(145deg,#0B245B_0%,#153B8B_55%,#1565F5_100%)] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 size-[380px] rounded-full bg-white/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-20 size-[340px] rounded-full bg-[#82F5C1]/10 blur-3xl"
      />

      <div className="relative z-10 flex items-center justify-between gap-4">
        <Link
          href="/customer"
          className="flex items-center gap-3 rounded-xl focus-visible:outline-white"
        >
          <Image
            src="/soju.png"
            alt="Logo SOJU"
            width={44}
            height={44}
            loading="eager"
            className="size-11 shrink-0 rounded-full object-cover shadow-blue"
          />
          <span className="leading-tight">
            <span className="block text-[20px] font-extrabold tracking-wide">SOJU</span>
            <span className="block text-[10px] font-semibold tracking-[.08em] text-[#82F5C1]">
              KULINER &amp; FROZEN FOOD
            </span>
          </span>
        </Link>

        <span className="hidden items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[11.5px] font-semibold text-white/95 backdrop-blur-xs xl:inline-flex">
          <Sparkles className="size-3.5 text-[#82F5C1]" />
          Segar &amp; Higienis Setiap Hari
        </span>
      </div>

      <div className="relative z-10 max-w-[440px]">
        <h1 className="text-[30px] font-extrabold leading-[1.18] tracking-[-.025em] xl:text-[34px]">
          Kelezatan Kuliner &amp; Frozen Food SOJU dalam Satu Akun.
        </h1>
        <p className="mt-4 text-[15px] leading-7 text-blue-100/90">
          Masuk untuk memesan hidangan favorit dengan pembayaran praktis, memantau status pesanan
          secara langsung, atau mengelola operasional dapur SOJU.
        </p>

        <div className="mt-8 grid max-w-[420px] grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/[0.08] p-3.5 backdrop-blur-xs">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#82F5C1]/20 text-[#82F5C1]">
              <Truck className="size-4" />
            </span>
            <div>
              <p className="text-[13px] font-bold text-white">Pesan &amp; Lacak</p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-blue-100/80">
                Status pesanan &amp; pembayaran real-time
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/[0.08] p-3.5 backdrop-blur-xs">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <ShieldCheck className="size-4" />
            </span>
            <div>
              <p className="text-[13px] font-bold text-white">Satu Portal Aman</p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-blue-100/80">
                Terpisah otomatis untuk Pelanggan &amp; Tim
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-between gap-4 border-t border-white/20 pt-4 text-[12px] text-blue-100/75">
        <span>Dapur SOJU · Kuliner &amp; Frozen Food</span>
        <span>© 2026 SOJU FnB</span>
      </div>
    </section>
  );
}
