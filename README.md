# SOJU FnB — Web Storefront & Admin Dashboard (`v3.5.0`)

Aplikasi Web untuk ekosistem **SOJU FnB** (Storefront Pelanggan, Checkout Midtrans Snap, serta Dashboard Admin & Super Admin), dibangun menggunakan **Next.js 16 (App Router)**, **React 19**, **TypeScript**, dan **Tailwind CSS v4**.

---

## Tech Stack

- **Framework:** Next.js 16.3 (`App Router`), React 19, TypeScript
- **Styling:** Tailwind CSS v4
- **Pembayaran:** Midtrans Snap JS (Sandbox Demo) dengan `Idempotency-Key`
- **Notifikasi Real-time:** Server-Sent Events (SSE) + Web Push Service Worker (VAPID)
- **Integrasi API:** Same-origin reverse proxy (`/api/v1` → Backend Render) melalui `next.config.ts`

---

## URL Produksi

- **Web App (Vercel):** `https://1-web-f-kakdea-fn-b.vercel.app`
- **Backend API (Render):** `https://1backend-kakdea-fnb.onrender.com`

---

## Fitur Utama

- **Storefront Pelanggan:** Katalog menu aktif, hero carousel CMS & Flash Sale, badge promo/grosir, keranjang belanja dengan perhitungan diskon real-time, voucher checkout, dan struk pesanan dinamis.
- **Autentikasi Lancar:** Registrasi customer langsung masuk ke beranda tanpa tertahan verifikasi email, login JWT HttpOnly cookie, serta alur lupa kata sandi.
- **Dashboard Admin & Super Admin:** Ringkasan arus kas, analitik pemasukan/pengeluaran, filter metode bayar, ekspor Excel (`.xlsx`), kelola produk & upload foto Cloudflare R2, serta pusat promo & voucher.
- **CRM 360° & Broadcast:** Pemantauan pelanggan aktif, riwayat transaksi, tindak lanjut keluhan, toggle persetujuan marketing, serta broadcast promo via Email (Brevo) & WhatsApp.
- **Asisten AI SOJU:** Antarmuka chat Hybrid RAG + konfirmasi manual draf pendataan kas (*Zero Auto-Commit*).

---

## Struktur Folder

```text
.
├── app/
│   ├── (auth)/                # Halaman login, register, & lupa kata sandi
│   ├── (customer)/            # Storefront katalog, keranjang, checkout, & pesanan
│   ├── (dashboard)/           # Dashboard Admin & Super Admin (Analitik, CMS, CRM, AI)
│   └── payment/return/        # Halaman status pembayaran Midtrans
├── components/                # Komponen UI reusable (navbar, modal, notifikasi)
├── lib/                       # API client, formatter, & helper state
├── public/                    # Aset statis, logo, & Service Worker Web Push
├── proxy.ts                   # Middleware proteksi sesi & rute
└── .env.example               # Template environment variables
```

---

## Instalasi & Menjalankan Lokal

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Siapkan environment variables:**
   Salin `.env.example` menjadi `.env.local`.
   ```bash
   cp .env.example .env.local
   ```
   - **Pengembangan Lokal:** set `NEXT_PUBLIC_API_BASE_URL="http://localhost:4000/api/v1"`
   - **Produksi Vercel (Same-Origin Proxy):** set `NEXT_PUBLIC_API_BASE_URL="/api/v1"` dan `BACKEND_API_ORIGIN="https://1backend-kakdea-fnb.onrender.com"`

3. **Jalankan server development:**
   ```bash
   npm run dev
   ```

---

## Perintah Build & Pengujian

```bash
npx tsc --noEmit     # Pengecekan tipe TypeScript
npm run lint         # Pengecekan ESLint
npm run build        # Build produksi Next.js
npm start            # Menjalankan hasil build produksi
```

---

## Dokumentasi Rilis & Lisensi

- [CHANGELOG.md](./CHANGELOG.md) — Riwayat perubahan versi
- [RELEASE_NOTES.md](./RELEASE_NOTES.md) — Catatan rilis `v3.5.0`
- [LICENSE](./LICENSE) — Lisensi MIT
