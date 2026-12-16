import { ApiError } from "./errorHumanizer";

const API_ROOT = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1").replace(/\/api\/v1\/?$/, "");
const CUSTOMER_API = `${API_ROOT}/api/customer`;
const SESSION_HINT_KEY = "soju_customer_signed_in";

export type CustomerProfile = {
  id: number;
  nama: string;
  email: string;
  noTelepon: string;
  alamat: string;
  dibuatPada?: string;
  emailTerverifikasiPada?: string | null;
};
export type CustomerCartItem = {
  productId: number;
  nama?: string;
  varian: string;
  jumlah: number;
  catatan: string;
  harga?: number;
  hargaNormal?: number;
  satuan?: string;
  gambar?: string | null;
};

export interface CustomerAvailableVoucher {
  kode: string;
  nama: string;
  tipePotongan: "NOMINAL" | "PERSEN";
  nilai: number;
  minBelanja: number;
  maksPotongan: number | null;
  bolehDigabung: boolean;
  berlakuSampai: string;
  memenuhiMinBelanja: boolean;
}

export interface CustomerCheckoutPricingPreview {
  subtotalNormal: number;
  ongkir: number;
  diskonPromo: number;
  diskonVoucher: number;
  totalDiskon: number;
  totalAkhir: number;
  aturanDipakai: Array<{ id: number; nama: string; tipe: string; potongan: number }>;
  voucherDipakai: { id: number; kode: string; nama: string; potongan: number } | null;
  alasanVoucherDitolak: string | null;
  availableVouchers: CustomerAvailableVoucher[];
}

// Non-sensitive UI state hint only; JWT access & refresh tokens live in HttpOnly cookies.
export const customerToken = {
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(SESSION_HINT_KEY)),
  set: (_token: string) => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("customer_auth_token");
      localStorage.setItem(SESSION_HINT_KEY, "1");
    }
  },
  clear: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("customer_auth_token");
      localStorage.removeItem(SESSION_HINT_KEY);
    }
  },
};

let customerRefreshInFlight: Promise<boolean> | null = null;

async function tryRefreshCustomerSession(): Promise<boolean> {
  if (customerRefreshInFlight) return customerRefreshInFlight;
  customerRefreshInFlight = fetch(`${CUSTOMER_API}/auth/refresh`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  })
    .then((res) => {
      if (res.ok) {
        customerToken.set("1");
        return true;
      }
      customerToken.clear();
      return false;
    })
    .catch(() => false)
    .finally(() => {
      customerRefreshInFlight = null;
    });
  return customerRefreshInFlight;
}

async function request<T>(path: string, options: RequestInit = {}, requiresAuth = true): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(options.headers as Record<string, string> | undefined) };
  let response = await fetch(`${CUSTOMER_API}${path}`, {
    ...options,
    credentials: "include",
    headers,
  });
  if (response.status === 401 && requiresAuth && path !== "/auth/refresh") {
    const refreshed = await tryRefreshCustomerSession();
    if (refreshed) {
      response = await fetch(`${CUSTOMER_API}${path}`, {
        ...options,
        credentials: "include",
        headers,
      });
    }
  }
  const body = await response.json().catch(() => ({ message: "Terjadi kesalahan" }));
  if (!response.ok) {
    if (response.status === 401 && requiresAuth) customerToken.clear();
    throw new ApiError(body.message || "Permintaan customer gagal", response.status);
  }
  return body as T;
}

export const customerApi = {
  isAuthenticated: () => Boolean(customerToken.get()),
  register: async (data: {
    nama: string;
    email: string;
    noTelepon: string;
    alamat: string;
    password: string;
    promosiDiizinkan?: boolean;
  }) => {
    const result = await request<{ success: boolean; data: { token: string; refreshToken?: string; customer: CustomerProfile } }>("/auth/daftar", { method: "POST", body: JSON.stringify(data) }, false);
    customerToken.set("1");
    return result;
  },
  login: async (email: string, password: string) => {
    const result = await request<{ success: boolean; data: { token: string; refreshToken?: string; customer: CustomerProfile } }>("/auth/masuk", { method: "POST", body: JSON.stringify({ email, password }) }, false);
    customerToken.set("1");
    return result;
  },
  logout: () => {
    customerToken.clear();
    if (typeof window !== "undefined") {
      localStorage.removeItem("soju_customer_cart");
      window.dispatchEvent(new Event("soju:customer-logout"));
    }
    void fetch(`${CUSTOMER_API}/auth/keluar`, {
      method: "POST",
      credentials: "include",
    }).catch(() => undefined);
  },
  forgotPassword: (email: string) =>
    request<{ success: boolean; data: null; message?: string }>(
      "/auth/lupa-password",
      { method: "POST", body: JSON.stringify({ email }) },
      false
    ),
  resetPassword: (token: string, passwordBaru: string) =>
    request<{ success: boolean; data: null; message?: string }>(
      "/auth/reset-password",
      { method: "POST", body: JSON.stringify({ token, passwordBaru }) },
      false
    ),
  verifyEmail: (token: string) =>
    request<{ success: boolean; data: CustomerProfile; message?: string }>(
      "/auth/verifikasi-email",
      { method: "POST", body: JSON.stringify({ token }) },
      false
    ),
  resendVerification: (email: string) =>
    request<{ success: boolean; data: null; message?: string }>(
      "/auth/kirim-ulang-verifikasi",
      { method: "POST", body: JSON.stringify({ email }) },
      false
    ),
  changePassword: (passwordLama: string, passwordBaru: string) =>
    request<{ success: boolean; data: null; message?: string }>(
      "/ubah-password",
      { method: "POST", body: JSON.stringify({ passwordLama, passwordBaru }) },
      true
    ),
  getProfile: () => request<{ success: boolean; data: CustomerProfile }>("/profil"),
  updateProfile: (data: Partial<Pick<CustomerProfile, "nama" | "email" | "noTelepon" | "alamat">>) =>
    request<{ success: boolean; data: CustomerProfile }>("/profil", { method: "PATCH", body: JSON.stringify(data) }),
  getCart: () => request<{ success: boolean; data: CustomerCartItem[] }>("/keranjang"),
  updateCart: (items: Array<Pick<CustomerCartItem, "productId" | "varian" | "jumlah" | "catatan">>) =>
    request<{ success: boolean; data: { jumlahItem: number } }>("/keranjang", { method: "PUT", body: JSON.stringify({ items }) }),
  previewCheckout: (params?: {
    voucherKode?: string;
    items?: Array<Pick<CustomerCartItem, "productId" | "varian" | "jumlah" | "catatan">>;
  }) =>
    request<{ success: boolean; data: CustomerCheckoutPricingPreview }>("/checkout/preview", {
      method: "POST",
      body: JSON.stringify({
        voucherKode: params?.voucherKode?.trim() || undefined,
        items: params?.items,
      }),
    }),
  checkout: (alamat?: string, voucherKode?: string, idempotencyKey?: string) =>
    request<{ success: boolean; data: any; message: string }>("/checkout", {
      method: "POST",
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
      body: JSON.stringify({
        alamat,
        voucherKode: voucherKode?.trim() || undefined,
        clientSource: "web",
      }),
    }),
  getOrders: () => request<{ success: boolean; data: any[] }>("/pesanan"),
  getOrder: (idOrCode: number | string) =>
    request<{ success: boolean; data: any }>(`/pesanan/${encodeURIComponent(String(idOrCode))}`),
  getPaymentConfig: () =>
    request<{
      success: boolean;
      data: {
        clientKey: string;
        isProduction: boolean;
        mockMode: boolean;
        snapScriptUrl: string;
        simulatorUrl: string | null;
      };
    }>("/payment-config"),
  syncOrderPayment: (idOrCode: number | string, options?: { silent?: boolean }) =>
    request<{ success: boolean; data: any; message?: string }>(
      `/pesanan/${encodeURIComponent(String(idOrCode))}/sync-payment${options?.silent ? "?silent=true" : ""}`,
      {
        method: "POST",
      }
    ),
  notifications: {
    streamUrl: `${CUSTOMER_API}/notifications/stream`,
    getAll: (params?: { limit?: number; unreadOnly?: boolean }) => {
      const query = new URLSearchParams();
      if (params?.limit) query.set("limit", String(params.limit));
      if (params?.unreadOnly) query.set("unreadOnly", "true");
      const qs = query.toString();
      return request<{
        success: boolean;
        data: {
          notifications: Array<{
            id: number;
            targetType: "ADMIN" | "CUSTOMER";
            tipe: string;
            judul: string;
            pesan: string;
            actionUrl: string | null;
            meta?: Record<string, unknown> | null;
            dibacaPada: string | null;
            dibuatPada: string;
          }>;
          unreadCount: number;
        };
      }>(qs ? `/notifications?${qs}` : "/notifications");
    },
    getVapidPublicKey: () =>
      request<{ success: boolean; data: { publicKey: string; configured: boolean } }>(
        "/notifications/vapid-public-key"
      ),
    subscribe: (subscription: { endpoint: string; keys: { p256dh: string; auth: string } }) =>
      request<{ success: boolean; data: any; message?: string }>("/notifications/subscribe", {
        method: "POST",
        body: JSON.stringify({ platform: "web", ...subscription }),
      }),
    unsubscribe: (endpoint: string) =>
      request<{ success: boolean; message?: string }>("/notifications/subscribe", {
        method: "DELETE",
        body: JSON.stringify({ endpoint }),
      }),
    markRead: (id: number) =>
      request<{ success: boolean; data: any }>(`/notifications/${id}/read`, {
        method: "PATCH",
        body: JSON.stringify({}),
      }),
    markAllRead: () =>
      request<{ success: boolean; data: { updatedCount: number } }>("/notifications/read-all", {
        method: "PATCH",
        body: JSON.stringify({}),
      }),
    testPush: () =>
      request<{
        success: boolean;
        data?: {
          notification: any;
          sseClients: number;
          webPush: { configured: boolean; attempted: number; succeeded: number; errors: string[] };
        };
        message?: string;
      }>("/notifications/test-push", {
        method: "POST",
      }),
  },
};
