import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://soju.my.id";

export const viewport: Viewport = {
  themeColor: "#0f172a",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "SOJU — Operasional F&B, Kuliner & Frozen Food",
    template: "%s | SOJU F&B",
  },
  description:
    "Platform manajemen operasional F&B cerdas dengan asisten AI, pembukuan kas otomatis, katalog kuliner nusantara, dan frozen food higienis berstandar HACCP.",
  keywords: [
    "SOJU",
    "F&B",
    "Kuliner Nusantara",
    "Frozen Food",
    "Buku Dapur",
    "Aplikasi Kasir UMKM",
    "Manajemen Keuangan Resto",
    "AI F&B Assistant",
  ],
  authors: [{ name: "Tim SOJU PBL" }],
  creator: "SOJU Software Engineering Team",
  publisher: "SOJU",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: siteUrl,
    siteName: "SOJU — F&B Operations & Kuliner",
    title: "SOJU — Operasional F&B, Kuliner & Frozen Food",
    description:
      "Platform manajemen operasional F&B cerdas dengan asisten AI, pembukuan kas otomatis, dan katalog menu siap saji.",
    images: [
      {
        url: "/favicon.ico",
        width: 1200,
        height: 630,
        alt: "SOJU F&B Hero Showcase",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "SOJU — Operasional F&B, Kuliner & Frozen Food",
    description:
      "Platform manajemen operasional F&B cerdas dengan asisten AI dan katalog menu siap saji.",
    images: ["/favicon.ico"],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FoodEstablishment",
  name: "SOJU Kuliner & Frozen Food",
  description:
    "Sajian kuliner nusantara siap santap dan produk beku berstandar HACCP dengan sistem pemesanan modern.",
  url: siteUrl,
  currenciesAccepted: "IDR",
  paymentAccepted: "Cash, QRIS, Bank Transfer",
  servesCuisine: "Indonesian, Frozen Food",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={`${plusJakarta.variable} h-full antialiased`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
