# Release Notes — SOJU FnB Web `v3.5.0`

**Tanggal Rilis:** 17 Desember 2026  
**Target Produksi:** `https://1-web-f-kakdea-fn-b.vercel.app`

---

## Ringkasan Rilis

Rilis `v3.5.0` menyempurnakan pengalaman checkout **Midtrans Snap**, memperbaiki konsistensi **notifikasi real-time**, merapikan tampilan **profil Admin/Super Admin**, serta menyinkronkan Web Storefront dengan **Backend API v3.5.0**.

---

## Fitur & Peningkatan Utama

1. **Checkout Lebih Aman dengan `Idempotency-Key`:**
   - Mencegah pembuatan pesanan ganda apabila tombol bayar ditekan berulang kali.
2. **Struk & Status Pembayaran Dinamis:**
   - Detail struk pesanan pada status menunggu, proses, dan selesai kini menampilkan informasi pembayaran yang lebih jelas.
3. **Penyederhanaan Profil Admin/Super Admin:**
   - Menghapus input nomor telepon yang tidak diperlukan di halaman profil pengelola.

---

## Perbaikan Bug Kritis

- **Notifikasi Terbaca Tetap Konsisten:** Menekan *Tandai Semua Dibaca* tidak lagi tertimpa oleh siklus polling.
- **Tampilan Modal Notifikasi:** Memperbaiki tata letak tombol *Aktifkan Sekarang* dan *Nanti Saja* agar tidak terpotong baris.

---

## Verifikasi Kualitas

- `npx tsc --noEmit`: **0 error**
- `npm run build` (Next.js 16): **35/35 route berhasil di-build**
