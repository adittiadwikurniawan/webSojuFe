export const ORDER_STATUS_LABELS: Record<string, string> = {
  MENUNGGU_KONFIRMASI: "Menunggu konfirmasi",
  DIPROSES: "Diproses",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

export const ORDER_STATUS_KEYS = Object.keys(ORDER_STATUS_LABELS);

export const PAYMENT_BADGES: Record<string, { label: string; className: string }> = {
  PAID: { label: "Lunas", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  SETTLEMENT: { label: "Lunas", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  PENDING: { label: "Menunggu Bayar", className: "bg-amber-50 text-amber-700 border-amber-200" },
  UNPAID: { label: "Belum Dibayar", className: "bg-amber-50 text-amber-700 border-amber-200" },
  EXPIRED: { label: "Kedaluwarsa", className: "bg-red-50 text-red-700 border-red-200" },
  EXPIRE: { label: "Kedaluwarsa", className: "bg-red-50 text-red-700 border-red-200" },
  CANCEL: { label: "Batal Bayar", className: "bg-red-50 text-red-700 border-red-200" },
  FAILED: { label: "Gagal Bayar", className: "bg-red-50 text-red-700 border-red-200" },
  FAILURE: { label: "Gagal Bayar", className: "bg-red-50 text-red-700 border-red-200" },
};

export type OrderFilter =
  | "SEMUA"
  | "MENUNGGU_KONFIRMASI"
  | "DIPROSES"
  | "SELESAI"
  | "DIBATALKAN";

export type AdminOrderItem = {
  id: number;
  namaProduk: string;
  varian?: string | null;
  jumlah: number;
  catatan?: string | null;
  subtotal: number | string;
};

export type AdminCustomerOrder = {
  id: number;
  kode: string;
  namaPenerima: string;
  emailPenerima: string;
  noTelepon: string;
  alamat: string;
  dibuatPada: string;
  status: string;
  paymentStatus?: string | null;
  paymentMethod?: string | null;
  paymentType?: string | null;
  paidAt?: string | null;
  total: number | string;
  item: AdminOrderItem[];
};

export const formatOrderMoney = (value: unknown) =>
  `Rp ${Number(value || 0).toLocaleString("id-ID")}`;
