# Panduan Handover, Daftar Error & TODO Tim — Web Frontend (`-1WebF-kakdea-FnB`)

Dokumen ini merangkum status terbaru branch `main` (hasil stabilisasi **SOJU FnB v3.1**) serta daftar **error/bug nyata yang masih perlu diperbaiki** dan **kekurangan fitur** khusus untuk repositori **Web Frontend (Next.js)**.

---

## Status Terakhir Sebelum Handover
- `npx tsc --noEmit`: **0 error**
- `npx next build --webpack`: **0 error (35/35 halaman)**
- Sudah tersedia:
  - Komponen error kustom (`FieldErrorCard`, `FormErrorCard`, `PageErrorCard`), `global-error.tsx` dengan fallback inline CSS, `RupiahInput` live format ribuan, `PasswordStrengthChecklist`.
  - Etalase pelanggan + Hero Promo live countdown, Checkout (Antar vs Ambil di Toko) + Voucher Progress Bar, auto-open Midtrans Snap, Pusat Promo 4 tab, CRM 2-tab + Antrean Broadcast WA 1-klik.
  - Stream notifikasi SSE reconnect + fallback polling 8 detik + tombol **Tes Push** di dropdown Lonceng.

---

## 1. Error / Bug Nyata yang Perlu Diperbaiki (Prioritas Tinggi)

### `[BUG-WEB-1]` Popup `PushPermissionModal` Terpotong di Atas Navbar & Macet di `"Mengaktifkan…"`
- **Lokasi:**
  - `components/notifications/PushPermissionModal.tsx` (baris 23)
  - `components/notifications/NotificationBellMenu.tsx` (baris 144–173 & 440–446)
  - `lib/pushNotifications.ts` (baris 104–210)
  - `app/(customer)/customer/layout.tsx` (baris 219)
- **Gejala (Terbukti di Screenshot):**
  1. Banner ajakan izin push (`[Mengaktifkan...] [Nanti Saja]`) muncul terpotong di bagian atas navbar alih-alih di pojok kanan bawah layar.
  2. Setelah diklik **"Aktifkan Sekarang"**, tombol macet di teks **"Mengaktifkan…"** tanpa selesai.
- **Penyebab & Langkah Perbaikan:**
  1. **UI terpotong:** `NotificationBellMenu` dirender di dalam `<header>` yang memakai `sticky` + `backdrop-blur`. Properti CSS `backdrop-filter` membuat *containing block* baru, sehingga elemen `fixed bottom-4 right-4` di dalamnya terperangkap di dalam kotak header 64px.
     - **Solusi:** Bungkus render `PushPermissionModal` dan `NotificationToastStack` dengan `createPortal(..., document.body)` dari `react-dom` (pastikan aman terhadap SSR dengan state `mounted`).
  2. **Macet `"Mengaktifkan…"`:** Pemanggilan `Notification.requestPermission()`, `navigator.serviceWorker.ready`, dan `registration.pushManager.subscribe(...)` di `lib/pushNotifications.ts` belum memiliki timeout. Jika browser menahan prompt izin atau layanan push browser sedang hang di jaringan lokal, `await` menggantung selamanya.
     - **Solusi:** Tambahkan helper `withTimeout(promise, 7000)` pada `serviceWorker.ready` dan `pushManager.subscribe`, pastikan `try/finally` selalu mereset `enablingPush` ke `false`, dan fallback mulus ke notifikasi tab aktif.

### `[BUG-WEB-2]` Kartu Error `"Kendala pembayaran — Terjadi gangguan pada server kami"` di Halaman Pembayaran
- **Lokasi:**
  - `app/(customer)/customer/pembayaran/[id]/page.tsx` (baris 68–102 & 144–169)
- **Gejala (Terbukti di Screenshot):**
  - Saat berada di `/customer/pembayaran/[id]` (contoh: `PSN-1796711007030-924520`) dan klik **"Saya Sudah Bayar · Cek Status"**, muncul error merah *"Kendala pembayaran — Terjadi gangguan pada server kami."*
- **Penyebab & Langkah Perbaikan:**
  1. Akar utama berasal dari respons HTTP 500 pada `POST /api/customer/pesanan/:id/sync-payment` di Backend (lihat `[BUG-BE-1]` di `HANDOVER_TODO_FIX.md` repo Backend).
  2. Di sisi Web, tambahkan penanganan khusus jika `syncOrderPayment` gagal sementara agar tidak memblokir pengguna membuka ulang Midtrans Snap, serta pastikan pesan error memberikan saran konkret (mis. "Pastikan pembayaran sudah diselesaikan di jendela Midtrans lalu coba cek lagi").

### `[BUG-WEB-3]` SSE Auto-Refresh di Halaman `Pesanan Masuk` & `Pembayaran` Mati Permanen Saat `onerror`
- **Lokasi:**
  - `app/dashboard/orders/page.tsx` (baris 113–115)
  - `app/(customer)/customer/pembayaran/[id]/page.tsx` (baris 205–207)
- **Penyebab:**
  - Kedua halaman masih menggunakan `source.onerror = () => { source?.close(); }` tanpa reconnect (berbeda dengan `components/notifications/useNotificationStream.ts` yang sudah memiliki exponential backoff). Akibatnya jika koneksi sempat putus 1×, auto-refresh pesanan/pembayaran berhenti bekerja hingga halaman di-reload.
- **Langkah Perbaikan:**
  - Tambahkan mekanisme reconnect terbatas (3s → 6s → 12s) atau gunakan CustomEvent dari `useNotificationStream` agar tidak membuka koneksi `EventSource` ganda pada halaman yang sama.

---

## 2. Kekurangan Fitur / UX yang Perlu Ditambahkan

### `[TODO-WEB-1]` Tombol Konfirmasi / Proses Pesanan 1-Klik Langsung dari Notifikasi & Kartu Pesanan Masuk
- **Lokasi:**
  - `components/notifications/NotificationToastStack.tsx` (baris 50–59)
  - `components/notifications/NotificationBellMenu.tsx` (baris 233–268)
  - `public/sw.js` (baris 30–39 & 57–74)
  - `app/dashboard/orders/page.tsx` (baris 285–319)
- **Kondisi saat ini:**
  - Toast popup, dropdown Lonceng, dan Web Push hanya memicu navigasi ke `/dashboard/orders` — Admin **belum bisa klik "Konfirmasi / Proses"** langsung dari notifikasi yang muncul.
  - Di kartu halaman **Pesanan Masuk** (`app/dashboard/orders/page.tsx`), perubahan status baru menyediakan `<select>` dropdown (`Menunggu konfirmasi`), belum ada tombol cepat 1-klik **"Proses Pesanan"** / **"Tandai Selesai"** di samping tombol `Chat WA`.
- **Langkah Perbaikan:**
  1. Baca `item.meta?.pesananId` pada notifikasi bertipe `PESANAN_BARU` / `PEMBAYARAN_LUNAS` untuk menampilkan tombol **"Proses Pesanan"** langsung di `NotificationToastStack` dan `NotificationBellMenu` (memanggil `api.customerOrders.updateStatus(pesananId, "DIPROSES")`).
  2. Tambahkan tombol cepat **"Proses Pesanan"** (untuk `MENUNGGU_KONFIRMASI`) dan **"Tandai Selesai"** (untuk `DIPROSES` yang sudah `PAID`) di kartu `app/dashboard/orders/page.tsx`.
  3. (Opsional) Tambahkan `actions` pada `self.registration.showNotification(...)` di `public/sw.js` agar popup OS juga memiliki tombol buka/proses cepat.

---

## 3. Catatan Operasional Penting untuk Tim Web
- **Wajib Restart Setelah Build:** Jika menjalankan `npm start` (`next start`), lalu menjalankan `npm run build` tanpa menghentikan proses lama, semua chunk CSS/JS lama akan berubah hash dan mengembalikan `500` secara global (tampilan menjadi HTML polos tanpa CSS). Selalu tekan `Ctrl+C` lalu jalankan `npm start` ulang setelah build — atau gunakan `npm run dev` selama pengembangan lokal.
- **Konfigurasi `next.config.ts`:** Mode `output: "standalone"` kini hanya aktif saat `DOCKER_BUILD=1`, jadi `npm start` di lokal berjalan normal tanpa warning.
- **Uji Push Notifikasi OS (macOS/Chrome):** Akses lewat `http://localhost:3000` (bukan `http://192.168.x.x`), pastikan izin notifikasi browser aktif di **System Settings → Notifications**, dan matikan mode Focus / Do Not Disturb.
