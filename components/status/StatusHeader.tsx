import Link from "next/link";

export function StatusHeader() {
  return (
    <header
      className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "20px 24px",
        maxWidth: "1120px",
        width: "100%",
        margin: "0 auto",
      }}
    >
      <Link
        href="/customer"
        className="flex items-center gap-3"
        style={{ display: "flex", alignItems: "center", gap: "12px", textDecoration: "none" }}
      >
        <span
          className="flex size-10 items-center justify-center rounded-xl bg-brand text-[18px] font-extrabold text-white shadow-blue"
          style={{
            width: "40px",
            height: "40px",
            borderRadius: "12px",
            background: "#1565F5",
            color: "#FFFFFF",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 800,
            fontSize: "18px",
          }}
        >
          S
        </span>
        <span className="leading-tight" style={{ lineHeight: 1.2 }}>
          <span className="block text-[18px] font-extrabold text-ink" style={{ display: "block", fontWeight: 800, fontSize: "18px", color: "#111827" }}>
            SOJU FnB
          </span>
          <span className="block text-[10px] font-bold tracking-[.08em] text-faint" style={{ display: "block", fontSize: "10px", fontWeight: 700, color: "#64748B" }}>
            KULINER &amp; FROZEN FOOD
          </span>
        </span>
      </Link>
      <nav
        className="hidden items-center gap-5 text-[13px] font-semibold text-body sm:flex"
        style={{ display: "flex", alignItems: "center", gap: "18px", fontSize: "13px", fontWeight: 600 }}
      >
        <Link href="/customer" className="transition hover:text-ink" style={{ color: "#334155", textDecoration: "none" }}>
          Beranda
        </Link>
        <Link href="/customer/menu" className="transition hover:text-ink" style={{ color: "#334155", textDecoration: "none" }}>
          Lihat Menu
        </Link>
        <Link
          href="/login"
          className="rounded-xl bg-brand px-4 py-2 text-white transition hover:bg-brand-hover"
          style={{
            padding: "8px 16px",
            borderRadius: "10px",
            background: "#1565F5",
            color: "#FFFFFF",
            textDecoration: "none",
            fontWeight: 700,
          }}
        >
          Masuk
        </Link>
      </nav>
    </header>
  );
}
