<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---

# SOJU Web App (`-1WebF-kakdea-FnB`) — Agent & Developer Guide

## 1. Konvensi Inti & Build
- **Framework:** Next.js 16.3.4 (App Router), React 19, Tailwind CSS v4.
- **Route Proxy:** Gunakan `proxy.ts` (bukan `middleware.ts`). Semua sesi belum login diarahkan ke `/login?next=...`.
- **Build Command:**
  ```bash
  npx tsc --noEmit
  npx next build --webpack
  ```
  *(Gunakan `--webpack` agar menghindari panic PostCSS Turbopack pada Tailwind v4.)*

## 2. Alur Autentikasi & RBAC v3.0
- **Unified Login (`/login`):** Satu halaman login + tab Daftar Pelanggan di `app/(auth)/login/components/LoginView.tsx` & `LoginCard.tsx`. Memanggil `authApi.unifiedLogin(...)` lalu mengarahkan otomatis ke `/dashboard` (Staff) atau `/dashboard-customer/pesanan` (Customer) sambil menggabungkan keranjang lokal (`soju_customer_cart`).
- `/customer/akun` dipertahankan hanya sebagai halaman redirect transparan menuju `/login`.
- **RBAC v3.0 di UI:**
  - Sidebar (`components/sidebar/menu.ts`) & guard (`app/dashboard/layout.tsx`) membatasi `/dashboard/audit` dan `/dashboard/users` khusus `SUPER_ADMIN`.
  - Di `/dashboard/cms` (`CmsView.tsx`, `ProductModal.tsx`): untuk `ADMIN`, tombol Tambah/Hapus menu disembunyikan dan kolom harga dikunci (`disabled`).
  - Di `/dashboard/customers` (`CustomersCrmView.tsx`): `ADMIN` mendapat mode lihat saja (read-only); toggle status akun dan tab kampanye promo khusus `SUPER_ADMIN`.

## 3. Halaman Data Keuangan (2 Tab Rapi)
- `app/dashboard/data/components/DataTabs.tsx` & `DataView.tsx` menggunakan **2 tab underline tetap 1 baris**: **Catatan Keuangan** dan **Catatan & Pendataan**.
- Filter jenis transaksi diletakkan di toolbar terpadu (Segmented `Semua / Pemasukan / Pengeluaran`, dropdown `Semua Kategori`, rentang tanggal, tombol `Edit Kategori` & `Reset Filter`). Jangan mengembalikan chip kategori dinamis sebagai baris tab yang meluber.

## 4. Midtrans & Notifikasi Real-Time
- **Checkout (`app/(customer)/customer/checkout/page.tsx`):** Menampilkan Ongkir Gratis (`Rp 0`) dan navigasi langsung (`window.location.assign`) ke Midtrans Snap.
- **Auto-Return & Struk Digital (`app/(customer)/dashboard-customer/pesanan/page.tsx`):** Membaca `?order_id=...`, memanggil `customerApi.syncOrderPayment(...)`, menampilkan banner *"Pembayaran Berhasil! Pesanan menunggu konfirmasi dapur"*, dan membuka Struk Digital (dengan tombol Cetak).
- **Bridge Mobile (`app/payment/return/page.tsx`):** Mengalihkan callback Midtrans Mobile ke deep link `soju://payment-finish`.
- **Notifikasi (`components/topbar/NotificationMenu.tsx`, `public/sw.js`, `lib/pushNotifications.ts`):** Mendukung `mode="admin"` dan `mode="customer"`, terhubung ke API + SSE (`EventSource` `withCredentials: true`) + Web Push VAPID 1-klik.
