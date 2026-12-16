# Changelog

Semua perubahan penting pada proyek **SOJU FnB Web Frontend** didokumentasikan di file ini.
Format mengacu pada [Keep a Changelog](https://keepachangelog.com/id-ID/1.0.0/) dan [Semantic Versioning](https://semver.org/).

## [3.5.0] - 2026-12-17

### Added
- **Checkout Idempotency:** Pengiriman header `Idempotency-Key` saat membuat pesanan agar klik ganda tidak memicu transaksi duplikat.
- **Struk Pesanan Akurat:** Tampilan status pembayaran dinamis dan detail transaksi pada halaman menunggu/proses/selesai.

### Changed
- **Profil Pengelola Lebih Ringkas:** Menghapus field nomor telepon pada halaman profil Admin/Super Admin sesuai kebutuhan operasional.
- **Standarisasi Rilis:** Pembaruan `README.md`, `CHANGELOG.md`, `RELEASE_NOTES.md`, `LICENSE`, dan sinkronisasi versi `3.5.0`.

### Fixed
- **Persistensi Status Dibaca Notifikasi:** Aksi *Tandai Semua Dibaca* kini tetap tersimpan saat polling pembaruan berjalan (badge belum dibaca tidak kembali muncul).
- **Popup Izin Notifikasi:** Perbaikan wrapping tombol (`whitespace-nowrap`) pada `PushPermissionModal`.

---

## [3.4.0] - 2026-12-12

### Fixed
- Dropdown promo hanya menampilkan produk aktif, harga coret keranjang mengikuti diskon promo, toggle persetujuan CRM berfungsi penuh, penyelarasan navbar customer, dan popup push non-intrusif.

---

## [3.3.0] - 2026-12-08

### Fixed
- Reset otomatis langganan VAPID kedaluwarsa, penyatuan event SSE/order, serta deduplikasi push notification pada Service Worker.

---

## [3.2.0] - 2026-12-05

### Added
- Hero Banner berubah menjadi carousel slider berbasis CMS + Flash Sale.

---

## [3.0.0] - 2026-11-28

### Added
- Rilis awal Next.js App Router Web Storefront, Dashboard Admin/Super Admin, Midtrans Snap, CRM 360° & Broadcast, Analitik & Ekspor Excel, serta Asisten AI SOJU.
