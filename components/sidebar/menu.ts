import type { SidebarIconName } from "./SidebarIcon";

export type SidebarMenuItem = { label: string; href: string; icon: SidebarIconName; superAdminOnly?: boolean };

/** Daftar menu sidebar — ubah/tambah menu cukup di sini. */
export const SIDEBAR_MENU: SidebarMenuItem[] = [
  { label: "Ringkasan", href: "/dashboard", icon: "dashboard" },
  { label: "Kasir & Tahan Pesanan", href: "/dashboard/pos", icon: "pos" },
  { label: "Pesanan Masuk", href: "/dashboard/orders", icon: "orders" },
  { label: "Catatan Keuangan", href: "/dashboard/data", icon: "data" },
  { label: "Kelola Menu", href: "/dashboard/cms", icon: "cms" },
  { label: "Pusat Promo", href: "/dashboard/promo", icon: "promo", superAdminOnly: true },
  { label: "Pelanggan & Broadcast", href: "/dashboard/customers", icon: "crm" },
  { label: "Asisten AI", href: "/dashboard/ai", icon: "bot" },
  { label: "Riwayat Aktivitas", href: "/dashboard/audit", icon: "history", superAdminOnly: true },
  { label: "Kelola Pengguna", href: "/dashboard/users", icon: "users", superAdminOnly: true },
  { label: "Profil & Pengaturan", href: "/dashboard/profile", icon: "settings" },
];
