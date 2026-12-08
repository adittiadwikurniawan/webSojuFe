export function StatusFooter({ status }: { status: string }) {
  return (
    <footer
      className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-6 py-4 text-[12px] font-medium text-faint sm:px-10"
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "8px",
        padding: "16px 24px",
        maxWidth: "1120px",
        width: "100%",
        margin: "0 auto",
        fontSize: "12px",
        color: "#64748B",
      }}
    >
      <span>{status}</span>
      <span>© {new Date().getFullYear()} SOJU FnB. Hak Cipta Dilindungi.</span>
    </footer>
  );
}
