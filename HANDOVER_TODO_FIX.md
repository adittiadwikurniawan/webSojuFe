# Panduan Handover, Daftar Error & TODO Tim — Web Frontend (`-1WebF-kakdea-FnB`)

Dokumen ini merangkum status terbaru branch `main` (hasil stabilisasi **SOJU FnB v3.1**) serta daftar **error/bug nyata yang masih perlu diperbaiki** dan **kekurangan fitur** khusus untuk repositori **Web Frontend (Next.js)**.

---

## Status Terakhir (SOJU FnB v3.2 — Production Ready)
- `npx tsc --noEmit`: **0 error**
- `npx next build --webpack`: **0 error (35/35 halaman)**
- Sudah tersedia:
  - Komponen error kustom (`FieldErrorCard`, `FormErrorCard`, `PageErrorCard`), `global-error.tsx` dengan fallback inline CSS, `RupiahInput` live format ribuan, `PasswordStrengthChecklist`.
  - Etalase pelanggan + Hero Promo live countdown, Checkout (Antar vs Ambil di Toko) + Voucher Progress Bar, auto-open Midtrans Snap, Pusat Promo 4 tab, CRM 2-tab + Antrean Broadcast WA 1-klik.
  - Stream notifikasi SSE auto-reconnect backoff (3s → 6s → 12s) + fallback polling 8 detik + portal `PushPermissionModal` & `NotificationToastStack` anti-clip + timeout `pushNotifications.ts` + tombol **Proses Pesanan** & **Tandai Selesai** 1-klik + **Tes Push** di dropdown Lonceng.

---

## 1. Status Perbaikan Bug & UX Prioritas Tinggi

### `[BUG-WEB-1]` ✅ SELESAI — Popup `PushPermissionModal` Portal & Anti-Hang Timeout
- `components/notifications/PushPermissionModal.tsx` & `NotificationToastStack.tsx` kini dirender via `createPortal(..., document.body)` dengan guard `mounted` SSR-safe agar tidak terpotong di dalam header `sticky` + `backdrop-blur`.
- `lib/pushNotifications.ts` dilengkapi `withTimeout` (7 detik pada SW register/ready/subscribe, 5 detik pada `getSubscription`, 15 detik pada `requestPermission`) sehingga tombol tidak pernah macet di `"Mengaktifkan…"`.

### `[BUG-WEB-2]` ✅ SELESAI — Pesan Error Pembayaran & Retry Midtrans yang Ramah
- Diperbaiki di Backend (`[BUG-BE-1]`) dan di `app/(customer)/customer/pembayaran/[id]/page.tsx` dengan pesan panduan konkret serta tombol ulang buka Midtrans Snap tetap terbuka saat sync sementara gagal.

### `[BUG-WEB-3]` ✅ SELESAI — SSE Auto-Reconnect di `Pesanan Masuk` & `Pembayaran`
- `app/dashboard/orders/page.tsx` & `app/(customer)/customer/pembayaran/[id]/page.tsx` kini menerapkan reconnect terbatas dengan exponential backoff (3s → 6s → 12s, maks 5 percobaan) saat koneksi SSE terputus.

### `[TODO-WEB-1]` ✅ SELESAI — Tombol Aksi Cepat 1-Klik di Notifikasi & Kartu Pesanan Masuk
- `NotificationToastStack.tsx` & `NotificationBellMenu.tsx` menampilkan tombol **"Proses Pesanan"** langsung untuk notifikasi `PESANAN_BARU` / `PEMBAYARAN_LUNAS` menggunakan `meta.pesananId`.
- `app/dashboard/orders/page.tsx` menampilkan tombol cepat **"Proses Pesanan"** (`MENUNGGU_KONFIRMASI`) dan **"Tandai Selesai"** (`DIPROSES` + `PAID`) tepat di samping `Chat WA`.
- `public/sw.js` meneruskan `parsed.meta` dan memasang `actions: [{ action: "open_order", title: "Buka Pesanan" }]`.

---

## 3. Catatan Operasional Penting untuk Tim Web
- **Wajib Restart Setelah Build:** Jika menjalankan `npm start` (`next start`), lalu menjalankan `npm run build` tanpa menghentikan proses lama, semua chunk CSS/JS lama akan berubah hash dan mengembalikan `500` secara global (tampilan menjadi HTML polos tanpa CSS). Selalu tekan `Ctrl+C` lalu jalankan `npm start` ulang setelah build — atau gunakan `npm run dev` selama pengembangan lokal.
- **Konfigurasi `next.config.ts`:** Mode `output: "standalone"` kini hanya aktif saat `DOCKER_BUILD=1`, jadi `npm start` di lokal berjalan normal tanpa warning.
- **Uji Push Notifikasi OS (macOS/Chrome):** Akses lewat `http://localhost:3000` (bukan `http://192.168.x.x`), pastikan izin notifikasi browser aktif di **System Settings → Notifications**, dan matikan mode Focus / Do Not Disturb.
