"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#F7F8FA",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          color: "#111827",
          padding: "24px",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "460px",
            background: "#FFFFFF",
            borderRadius: "24px",
            border: "1px solid #E2E8F0",
            boxShadow: "0 16px 40px -16px rgba(30, 58, 138, 0.16)",
            padding: "32px 28px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: "56px",
              height: "56px",
              margin: "0 auto 16px",
              borderRadius: "16px",
              background: "#EEF4FF",
              color: "#1565F5",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              fontWeight: 800,
            }}
          >
            S
          </div>
          <span
            style={{
              display: "inline-block",
              padding: "4px 12px",
              borderRadius: "999px",
              background: "#FEF2F2",
              color: "#DC2626",
              fontSize: "12px",
              fontWeight: 700,
              marginBottom: "12px",
            }}
          >
            SOJU FnB • Halaman Perlu Dimuat Ulang
          </span>
          <h1
            style={{
              margin: "0 0 8px",
              fontSize: "22px",
              fontWeight: 800,
              color: "#1E3A8A",
              lineHeight: 1.3,
            }}
          >
            Terjadi kendala saat menampilkan halaman
          </h1>
          <p
            style={{
              margin: "0 0 20px",
              fontSize: "14px",
              color: "#475569",
              lineHeight: 1.6,
            }}
          >
            Biasanya ini terjadi karena pembaruan aplikasi atau koneksi terputus sesaat. Silakan muat ulang halaman ini.
          </p>
          {error?.digest && (
            <p
              style={{
                margin: "0 0 18px",
                fontSize: "12px",
                color: "#64748B",
                fontFamily: "monospace",
              }}
            >
              Kode Referensi: {error.digest}
            </p>
          )}
          <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") {
                  window.location.reload();
                } else {
                  reset();
                }
              }}
              style={{
                height: "44px",
                padding: "0 22px",
                borderRadius: "12px",
                border: "none",
                background: "#1565F5",
                color: "#FFFFFF",
                fontSize: "14px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Muat Ulang Halaman
            </button>
            <a
              href="/customer"
              style={{
                height: "44px",
                padding: "0 20px",
                borderRadius: "12px",
                border: "1px solid #CBD5E1",
                background: "#FFFFFF",
                color: "#1E3A8A",
                fontSize: "14px",
                fontWeight: 700,
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              Ke Beranda
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
