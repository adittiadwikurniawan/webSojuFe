import { getDemoExportRows, getDemoFreeTable, handleDemoPreviewRequest, isDemoPreviewSession } from './demo-preview';
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000/api/v1';
const ADMIN_SESSION_HINT_KEY = 'soju_admin_signed_in';

// Non-sensitive UI hint only; JWT access & refresh tokens live exclusively in HttpOnly cookies.
const setAdminSessionHint = (signedIn: boolean): void => {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem('auth_token');
  if (signedIn) {
    window.localStorage.setItem(ADMIN_SESSION_HINT_KEY, '1');
  } else {
    window.localStorage.removeItem(ADMIN_SESSION_HINT_KEY);
  }
};

let adminRefreshInFlight: Promise<boolean> | null = null;

async function tryRefreshAdminSession(): Promise<boolean> {
  if (adminRefreshInFlight) return adminRefreshInFlight;
  adminRefreshInFlight = fetch(`${API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  })
    .then((res) => {
      if (res.ok) {
        setAdminSessionHint(true);
        return true;
      }
      setAdminSessionHint(false);
      return false;
    })
    .catch(() => false)
    .finally(() => {
      adminRefreshInFlight = null;
    });
  return adminRefreshInFlight;
}

type ApiRequestOptions = RequestInit & {
  requiresAuth?: boolean;
  _retried?: boolean;
};

// Generic API request function (HttpOnly Cookie Auth + automatic single-flight refresh)
async function apiRequest<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { requiresAuth = true, _retried = false, ...fetchOptions } = options;

  if (isDemoPreviewSession()) {
    return handleDemoPreviewRequest<T>(endpoint, fetchOptions);
  }
  const url = `${API_BASE_URL}${endpoint}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(fetchOptions.headers as Record<string, string>),
  };

  const response = await fetch(url, {
    ...fetchOptions,
    credentials: 'include',
    headers,
  });

  if (!response.ok) {
    if (requiresAuth && response.status === 401 && !_retried && endpoint !== '/auth/refresh') {
      const refreshed = await tryRefreshAdminSession();
      if (refreshed) {
        return apiRequest<T>(endpoint, { ...options, _retried: true });
      }
    }

    if (requiresAuth && response.status === 401 && typeof window !== 'undefined') {
      setAdminSessionHint(false);
      window.location.href = '/login';
      return new Promise<never>(() => {});
    }
    const error = await response.json().catch(() => ({ message: 'An error occurred' }));
    throw new Error(error.message || `HTTP error! status: ${response.status}`);
  }

  return response.json();
}

// Auth API
export const authApi = {
  isAuthenticated: () =>
    isDemoPreviewSession() ||
    (typeof window !== 'undefined' && window.localStorage.getItem(ADMIN_SESSION_HINT_KEY) === '1'),

  login: async (email: string, password: string) => {
    const response = await apiRequest<{ success: boolean; data: { token: string; refreshToken?: string; user: any } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      requiresAuth: false,
    });
    
    if (response.success) {
      setAdminSessionHint(true);
    }
    
    return response;
  },

  unifiedLogin: async (email: string, password: string) => {
    const response = await apiRequest<{
      success: boolean;
      data: {
        portal: 'ADMIN' | 'CUSTOMER';
        role: 'SUPER_ADMIN' | 'ADMIN' | 'CUSTOMER';
        token: string;
        refreshToken?: string;
        user?: any;
        customer?: any;
      };
    }>('/auth/unified-login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      requiresAuth: false,
    });

    if (response.success && response.data) {
      if (response.data.portal === 'ADMIN') {
        setAdminSessionHint(true);
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem('soju_customer_signed_in');
          window.localStorage.removeItem('customer_auth_token');
        }
      } else {
        setAdminSessionHint(false);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('soju_customer_signed_in', '1');
        }
      }
    }

    return response;
  },

  refresh: tryRefreshAdminSession,

  getMe: async () => {
    return apiRequest<{ success: boolean; data: any }>('/auth/me');
  },

  updateMe: async (data: { nama: string; email: string }) => apiRequest<{ success: boolean; data: any }>('/auth/me', { method: 'PATCH', body: JSON.stringify(data) }),
  changePassword: async (passwordLama: string, passwordBaru: string) => apiRequest<{ success: boolean; message?: string }>('/auth/change-password', { method: 'POST', body: JSON.stringify({ passwordLama, passwordBaru }) }),
  forgotPassword: async (email: string) =>
    apiRequest<{ success: boolean; data: null; message?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
      requiresAuth: false,
    }),
  unifiedForgotPassword: async (email: string) =>
    apiRequest<{ success: boolean; data: null; message?: string }>('/auth/unified-forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
      requiresAuth: false,
    }),
  resetPassword: async (token: string, passwordBaru: string) =>
    apiRequest<{ success: boolean; data: null; message?: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, passwordBaru }),
      requiresAuth: false,
    }),

  logout: () => {
    setAdminSessionHint(false);
    if (!isDemoPreviewSession()) {
      void fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      }).catch(() => undefined);
    }
  },
};

// Dashboard API
export const dashboardApi = {
  getSummary: async (periode?: string) => {
    const params = new URLSearchParams();
    if (periode) params.append('periode', periode);
    return apiRequest<{ success: boolean; data: any }>(`/dashboard/summary?${params}`);
  },

  getCashflowTrend: async (periode?: string) => {
    const params = new URLSearchParams();
    if (periode) params.append('periode', periode);
    return apiRequest<{ success: boolean; data: any }>(`/dashboard/grafik-kas?${params}`);
  },

  getInputSources: async (periode?: string) => {
    const params = new URLSearchParams();
    if (periode) params.append('periode', periode);
    return apiRequest<{ success: boolean; data: { ai: number; manual: number; total: number; aiPersen: number; manualPersen: number } }>(`/dashboard/sumber-input?${params}`);
  },

  getStockWarnings: async () => {
    return apiRequest<{ success: boolean; data: any }>('/dashboard/peringatan-stok');
  },

  getRecentActivity: async (limit?: number) => {
    const params = new URLSearchParams();
    if (limit) params.append('limit', limit.toString());
    return apiRequest<{ success: boolean; data: any }>(`/dashboard/aktivitas-terbaru?${params}`);
  },

  getPemasukanPengeluaran: async (periode?: string) => {
    const params = new URLSearchParams();
    if (periode) params.append('periode', periode);
    return apiRequest<{ success: boolean; data: any }>(`/dashboard/pemasukan-pengeluaran?${params}`);
  },
};

// Products API
export const productsApi = {
  getAll: async (search?: string, is_active?: boolean) => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (is_active !== undefined) params.append('is_active', is_active.toString());
    return apiRequest<{ success: boolean; data: any }>(`/products?${params}`);
  },

  getById: async (id: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/products/${id}`);
  },

  create: async (data: any) => {
    return apiRequest<{ success: boolean; data: any }>('/products', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: number, data: any) => {
    return apiRequest<{ success: boolean; data: any }>(`/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/products/${id}`, {
      method: 'DELETE',
    });
  },
};

// Public Products API (untuk customer page - tanpa auth)
export const publicProductsApi = {
  getAll: async (search?: string) => {
    if (isDemoPreviewSession()) {
      return handleDemoPreviewRequest<{ success: boolean; data: any }>(`/products?search=${encodeURIComponent(search || '')}`);
    }
    const baseUrl = API_BASE_URL.replace('/api/v1', '/api/public');
    const url = search ? `${baseUrl}/products?search=${encodeURIComponent(search)}` : `${baseUrl}/products`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch products');
    return response.json();
  },

  getById: async (id: number) => {
    if (isDemoPreviewSession()) {
      return handleDemoPreviewRequest<{ success: boolean; data: any }>(`/products/${id}`);
    }
    const url = `${API_BASE_URL.replace('/api/v1', '/api/public')}/products/${id}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch product');
    return response.json();
  },
};

// Transactions API (Entri Transaksi - generic, terikat ke JenisTransaksi)
export const transactionsApi = {
  getAll: async (filters?: { business_unit?: string; jenis_transaksi_id?: number; arah?: 'PEMASUKAN' | 'PENGELUARAN'; tanggal_mulai?: string; tanggal_selesai?: string; search?: string; page?: number; limit?: number }) => {
    const params = new URLSearchParams();
    if (filters?.business_unit) params.append('business_unit', filters.business_unit);
    if (filters?.jenis_transaksi_id) params.append('jenis_transaksi_id', filters.jenis_transaksi_id.toString());
    if (filters?.arah) params.append('arah', filters.arah);
    if (filters?.tanggal_mulai) params.append('tanggal_mulai', filters.tanggal_mulai);
    if (filters?.tanggal_selesai) params.append('tanggal_selesai', filters.tanggal_selesai);
    if (filters?.search) params.append('search', filters.search);
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());
    return apiRequest<{ success: boolean; data: any }>(`/transactions?${params}`);
  },

  getById: async (id: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/transactions/${id}`);
  },

  // data: { tanggal, jenis_transaksi_id, detail (keterangan), nominal,
  //   debit?, kredit? (teks bebas, opsional), custom_data: {kolomId: value} }
  create: async (data: any) => {
    return apiRequest<{ success: boolean; data: any }>('/transactions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: number, data: any) => {
    return apiRequest<{ success: boolean; data: any }>(`/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/transactions/${id}`, {
      method: 'DELETE',
    });
  },
};

// Orders API (subset transaksi bertipe order — dipakai dashboard)
export const ordersApi = {
  getAll: async (filters?: { business_unit?: string; jenis_order?: string; tanggal_mulai?: string; tanggal_selesai?: string }) => {
    const params = new URLSearchParams();
    if (filters?.business_unit) params.append('business_unit', filters.business_unit);
    if (filters?.jenis_order) params.append('jenis_order', filters.jenis_order);
    if (filters?.tanggal_mulai) params.append('tanggal_mulai', filters.tanggal_mulai);
    if (filters?.tanggal_selesai) params.append('tanggal_selesai', filters.tanggal_selesai);
    return apiRequest<{ success: boolean; data: any }>(`/orders?${params}`);
  },

  getById: async (id: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/orders/${id}`);
  },
};

// Transaction Types API (Master Transaksi - JenisTransaksi, full CRUD)
export const transactionTypesApi = {
  getAll: async (filters?: { business_unit?: string; aktif?: boolean }) => {
    const params = new URLSearchParams();
    if (filters?.business_unit) params.append('business_unit', filters.business_unit);
    if (filters?.aktif !== undefined) params.append('aktif', filters.aktif.toString());
    return apiRequest<{ success: boolean; data: any }>(`/transaction-types?${params}`);
  },

  getById: async (id: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/transaction-types/${id}`);
  },

  // data: { kode, nama_transaksi, arah: 'PEMASUKAN'|'PENGELUARAN', jenis_akun? (teks bebas, saran saja), unit_bisnis? }
  create: async (data: any) => {
    return apiRequest<{ success: boolean; data: any }>('/transaction-types', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: number, data: any) => {
    return apiRequest<{ success: boolean; data: any }>(`/transaction-types/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/transaction-types/${id}`, {
      method: 'DELETE',
    });
  },

  // ---- Kolom custom per jenis ----
  getColumns: async (jenisTransaksiId: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/transaction-types/${jenisTransaksiId}/columns`);
  },

  // data: { nama_kolom, tipe_data: 'TEKS'|'ANGKA'|'TANGGAL'|'DROPDOWN', opsi_dropdown?: string[], urutan? }
  createColumn: async (jenisTransaksiId: number, data: any) => {
    return apiRequest<{ success: boolean; data: any }>(`/transaction-types/${jenisTransaksiId}/columns`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateColumn: async (jenisTransaksiId: number, columnId: number, data: any) => {
    return apiRequest<{ success: boolean; data: any }>(`/transaction-types/${jenisTransaksiId}/columns/${columnId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteColumn: async (jenisTransaksiId: number, columnId: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/transaction-types/${jenisTransaksiId}/columns/${columnId}`, {
      method: 'DELETE',
    });
  },
};

// Free Tables API ("Buat Tabel Bebas" - murni pendataan, terpisah dari
// Master Transaksi/akuntansi)
export const freeTablesApi = {
  getAll: async () => {
    return apiRequest<{ success: boolean; data: any }>('/free-tables');
  },

  getById: async (id: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/free-tables/${id}`);
  },

  // data: { nama_tabel, deskripsi?, kolom: [{nama_kolom, tipe_data, opsi_dropdown?}] }
  create: async (data: any) => {
    return apiRequest<{ success: boolean; data: any }>('/free-tables', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: number, data: any) => {
    return apiRequest<{ success: boolean; data: any }>(`/free-tables/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/free-tables/${id}`, {
      method: 'DELETE',
    });
  },

  createColumn: async (tableId: number, data: any) => {
    return apiRequest<{ success: boolean; data: any }>(`/free-tables/${tableId}/columns`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateColumn: async (tableId: number, columnId: number, data: any) => {
    return apiRequest<{ success: boolean; data: any }>(`/free-tables/${tableId}/columns/${columnId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteColumn: async (tableId: number, columnId: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/free-tables/${tableId}/columns/${columnId}`, {
      method: 'DELETE',
    });
  },

  createRow: async (tableId: number, data: Record<string, any>) => {
    return apiRequest<{ success: boolean; data: any }>(`/free-tables/${tableId}/rows`, {
      method: 'POST',
      body: JSON.stringify({ data }),
    });
  },

  updateRow: async (tableId: number, rowId: number, data: Record<string, any>) => {
    return apiRequest<{ success: boolean; data: any }>(`/free-tables/${tableId}/rows/${rowId}`, {
      method: 'PUT',
      body: JSON.stringify({ data }),
    });
  },

  deleteRow: async (tableId: number, rowId: number) => {
    return apiRequest<{ success: boolean; data: any }>(`/free-tables/${tableId}/rows/${rowId}`, {
      method: 'DELETE',
    });
  },
};

// Reports API
export const reportsApi = {
  getBalanceSheet: async (tanggal?: string, business_unit?: string) => {
    const params = new URLSearchParams();
    if (tanggal) params.append('tanggal', tanggal);
    if (business_unit) params.append('business_unit', business_unit);
    return apiRequest<{ success: boolean; data: any }>(`/reports/neraca?${params}`);
  },

  getIncomeStatement: async (tanggal_mulai?: string, tanggal_selesai?: string, business_unit?: string) => {
    const params = new URLSearchParams();
    if (tanggal_mulai) params.append('tanggal_mulai', tanggal_mulai);
    if (tanggal_selesai) params.append('tanggal_selesai', tanggal_selesai);
    if (business_unit) params.append('business_unit', business_unit);
    return apiRequest<{ success: boolean; data: any }>(`/reports/laba-rugi?${params}`);
  },

  getEquityChanges: async (periode?: string, business_unit?: string) => {
    const params = new URLSearchParams();
    if (periode) params.append('periode', periode);
    if (business_unit) params.append('business_unit', business_unit);
    return apiRequest<{ success: boolean; data: any }>(`/reports/perubahan-modal?${params}`);
  },

  exportTransactions: async (filters?: { jenis_transaksi_id?: number; tanggal_mulai?: string; tanggal_selesai?: string }) => {
    if (isDemoPreviewSession()) {
      const rows = getDemoExportRows();
      const csv = ["Kode,Tanggal,Detail,Nominal", ...rows.map((row) => `"${row.kode}","${row.tanggal}","${row.detail}",${row.nominal}`)].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `transaksi_${Date.now()}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
      return;
    }
    const params = new URLSearchParams();
    if (filters?.jenis_transaksi_id) params.append('jenis_transaksi_id', filters.jenis_transaksi_id.toString());
    if (filters?.tanggal_mulai) params.append('tanggal_mulai', filters.tanggal_mulai);
    if (filters?.tanggal_selesai) params.append('tanggal_selesai', filters.tanggal_selesai);
    const url = `${API_BASE_URL}/reports/export/transactions?${params}`;
    let response = await fetch(url, { credentials: 'include' });
    if (response.status === 401 && (await tryRefreshAdminSession())) {
      response = await fetch(url, { credentials: 'include' });
    }
    if (!response.ok) throw new Error('Export gagal');
    const blob = await response.blob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `transaksi_${Date.now()}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },

  exportFreeTable: async (tableId: number, tableName?: string) => {
    const safeBaseName =
      (tableName || `tabel_${tableId}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || `tabel_${tableId}`;
    if (isDemoPreviewSession()) {
      const table = getDemoFreeTable(tableId);
      const columnNames = table?.kolom.map((column) => column.namaKolom) || ["Data"];
      const csv = [columnNames.join(","), ...(table?.baris.map((row) => columnNames.map((_, index) => row.data[String(index + 1)] || "").join(",")) || [])].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `${safeBaseName}_${Date.now()}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
      return;
    }
    const url = `${API_BASE_URL}/reports/export/free-table/${tableId}`;
    let response = await fetch(url, { credentials: 'include' });
    if (response.status === 401 && (await tryRefreshAdminSession())) {
      response = await fetch(url, { credentials: 'include' });
    }
    if (!response.ok) throw new Error('Export gagal');
    const blob = await response.blob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${safeBaseName}_${Date.now()}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  },
};

// Audit Log API - default backend 7 hari terakhir, kirim days untuk ubah
// rentang (data lama TIDAK pernah dihapus, ini murni filter tampilan)
export const auditLogApi = {
  getAll: async (filters?: { sheet?: string; source?: string; search?: string; page?: number; limit?: number; days?: number | 'all'; dateFrom?: string; dateTo?: string }) => {
    const params = new URLSearchParams();
    if (filters?.sheet && filters.sheet !== 'semua') params.append('sheet', filters.sheet);
    if (filters?.source && filters.source !== 'semua') params.append('source', filters.source);
    if (filters?.search) params.append('search', filters.search);
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.days !== undefined) params.append('days', filters.days.toString());
    if (filters?.dateFrom) params.append('dateFrom', filters.dateFrom);
    if (filters?.dateTo) params.append('dateTo', filters.dateTo);
    return apiRequest<{ success: boolean; data: any }>(`/audit-log?${params}`);
  },
};

export type AdminUserRole = 'ADMIN' | 'SUPER_ADMIN';

export interface AdminUserRecord {
  id: number;
  nama: string;
  email: string;
  peran: AdminUserRole;
  aktif: boolean;
  terakhirMasukPada: string | null;
  dibuatOleh: number | null;
  dibuatPada: string;
  diubahPada: string;
}

export interface ListUsersFilters {
  search?: string;
  peran?: AdminUserRole | '';
  aktif?: boolean | 'true' | 'false' | '';
}

export interface CreateAdminUserPayload {
  nama: string;
  email: string;
  password?: string;
  peran: AdminUserRole;
  sendInvite?: boolean;
}

export interface UpdateAdminUserPayload {
  nama?: string;
  email?: string;
  peran?: AdminUserRole;
}

export const usersApi = {
  getAll: (filters?: ListUsersFilters) => {
    const params = new URLSearchParams();
    if (filters?.search && filters.search.trim()) params.append('search', filters.search.trim());
    if (filters?.peran) params.append('peran', filters.peran);
    if (filters?.aktif !== undefined && filters.aktif !== '') {
      params.append('aktif', String(filters.aktif));
    }
    const query = params.toString();
    return apiRequest<{ success: boolean; data: AdminUserRecord[] }>(query ? `/users?${query}` : '/users');
  },

  create: (data: CreateAdminUserPayload) =>
    apiRequest<{ success: boolean; data: AdminUserRecord; message?: string }>('/users', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: number, data: UpdateAdminUserPayload) =>
    apiRequest<{ success: boolean; data: AdminUserRecord; message?: string }>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  updateStatus: (id: number, aktif: boolean) =>
    apiRequest<{ success: boolean; data: AdminUserRecord; message?: string }>(`/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ aktif }),
    }),

  resetPassword: (id: number) =>
    apiRequest<{ success: boolean; data: { userId: number; email: string }; message?: string }>(
      `/users/${id}/reset-password`,
      { method: 'POST' }
    ),

  softDelete: (id: number) =>
    apiRequest<{ success: boolean; data: AdminUserRecord; message?: string }>(`/users/${id}`, {
      method: 'DELETE',
    }),
};

// Hybrid RAG AI API
export type AiMessageRole = 'USER' | 'ASSISTANT';
export type AiRoutePath = 'SQL_TOOL' | 'VECTOR_RAG' | 'ACTION_DRAFT' | 'REFUSAL';
export type AiDocumentSourceType = 'SOP' | 'FAQ' | 'PRODUK' | 'CMS' | 'MANUAL';
export type ManualAiSourceType = 'SOP' | 'FAQ' | 'MANUAL';
export type AiRoleScope = 'ALL_ADMIN' | 'SUPER_ADMIN';

export interface AiDocumentCitation {
  id: string;
  documentId: number;
  chunkId: number;
  chunkIndex: number;
  title: string;
  sourceType: AiDocumentSourceType;
  sourceRef: string | null;
  roleScope: AiRoleScope;
  snippet: string;
  score: number;
}

export interface AiSqlCitation {
  id: string;
  sourceType: 'SQL_TOOL';
  toolName: string;
  label: string;
  querySummary: string;
  executedAt: string;
}

export type AiCitation = AiDocumentCitation | AiSqlCitation;

export interface AiActionDraftSummaryRow {
  label: string;
  value: string;
}

export interface AiActionDraftLineItem {
  produkId: number | null;
  nama: string;
  jumlah: number;
  satuan: string;
  hargaSatuan: number;
  subtotal: number;
  metode: 'QRIS' | 'CASH';
}

export interface AiActionDraft {
  id: string;
  type: 'CREATE_TRANSACTION' | 'CREATE_ORDER' | 'CREATE_PRODUCT';
  intent: 'PENJUALAN' | 'PEMBELIAN' | 'TRANSAKSI' | 'PESANAN' | 'PRODUK';
  requiresConfirmation: true;
  endpoint: '/api/v1/transactions' | '/api/v1/products';
  method: 'POST';
  title: string;
  sheet: 'Transaksi' | 'Order' | 'Produk';
  summaryRows: AiActionDraftSummaryRow[];
  total: string;
  totalAmount: number;
  sourceBadge: 'AI';
  badge: string;
  dateLabel: string;
  shiftLabel: string;
  totalLabel: string;
  breakdownTitle: string;
  items: AiActionDraftLineItem[];
  confirmLabel: string;
  correctLabel: string;
  note: string;
  payload: Record<string, unknown>;
  isReadyToConfirm: boolean;
  missingFields: string[];
}

export interface AiMessageDto {
  id: number;
  conversationId: number;
  role: AiMessageRole;
  content: string;
  routePath: AiRoutePath | null;
  citations: AiCitation[];
  actions: AiActionDraft[];
  createdAt: string;
}

export interface AiChatRequest {
  message: string;
  conversationId?: number | null;
}

export interface AiChatResponse {
  conversationId: number;
  title: string;
  routePath: AiRoutePath;
  reply: string;
  citations: AiCitation[];
  actions: AiActionDraft[];
  userMessage: AiMessageDto;
  assistantMessage: AiMessageDto;
}

export interface AiConversationSummary {
  id: number;
  penggunaId: number;
  title: string;
  messageCount: number;
  lastMessagePreview: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AiConversationDetail {
  id: number;
  penggunaId: number;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: AiMessageDto[];
}

export interface AiReindexResponse {
  documentsProcessed: number;
  chunksCreated: number;
  piiRedactedChunks: number;
  sources: {
    documents: number;
    products: number;
    cms: number;
  };
}

export interface AiUploadDocumentPayload {
  title: string;
  content: string;
  sourceType?: ManualAiSourceType;
  roleScope?: AiRoleScope;
  sourceRef?: string | null;
  rejectOnPii?: boolean;
}

export interface AiUploadDocumentResponse {
  document: {
    id: number;
    title: string;
    sourceType: AiDocumentSourceType;
    sourceRef: string | null;
    roleScope: AiRoleScope;
    content: string;
    aktif: boolean;
  };
  indexing: {
    documentId: number;
    chunksCreated: number;
    piiRedactedChunks: number;
    roleScope: AiRoleScope;
  };
}

export type AiTonePreset = 'ramah_profesional' | 'ringkas' | 'formal';

export interface AiPersonaConfig {
  tone: AiTonePreset;
  customInstructions: string;
  updatedAt: string | null;
}

export interface AiDocumentListItem {
  id: number;
  title: string;
  sourceType: AiDocumentSourceType;
  sourceRef: string | null;
  roleScope: AiRoleScope;
  aktif: boolean;
  chunkCount: number;
  contentPreview: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiSystemStatus {
  provider: 'gemini' | 'openrouter';
  generationModel: string;
  embeddingModel: string;
  keyLoaded: boolean;
  documentsCount: number;
  chunksCount: number;
  expectedEmbeddingDim: number;
  detectedEmbeddingDim: number | null;
  needsReindex: boolean;
}

export const aiApi = {
  chat: (payload: AiChatRequest) =>
    apiRequest<{ success: boolean; data: AiChatResponse; message?: string }>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getConversations: (limit?: number) => {
    const params = new URLSearchParams();
    if (limit !== undefined) params.append('limit', String(limit));
    const query = params.toString();
    return apiRequest<{ success: boolean; data: AiConversationSummary[] }>(
      query ? `/ai/conversations?${query}` : '/ai/conversations'
    );
  },

  getConversation: (id: number) =>
    apiRequest<{ success: boolean; data: AiConversationDetail }>(`/ai/conversations/${id}`),

  getStatus: () =>
    apiRequest<{ success: boolean; data: AiSystemStatus }>('/ai/status'),

  reindex: () =>
    apiRequest<{ success: boolean; data: AiReindexResponse; message?: string }>('/ai/reindex', {
      method: 'POST',
    }),

  getDocuments: () =>
    apiRequest<{ success: boolean; data: AiDocumentListItem[] }>('/ai/documents'),

  uploadDocument: (payload: AiUploadDocumentPayload) =>
    apiRequest<{ success: boolean; data: AiUploadDocumentResponse; message?: string }>(
      '/ai/documents',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  deleteDocument: (id: number) =>
    apiRequest<{ success: boolean; data: { id: number; title: string }; message?: string }>(
      `/ai/documents/${id}`,
      {
        method: 'DELETE',
      }
    ),

  getConfig: () =>
    apiRequest<{ success: boolean; data: AiPersonaConfig }>('/ai/config'),

  updateConfig: (payload: { tone: AiTonePreset; customInstructions: string }) =>
    apiRequest<{ success: boolean; data: AiPersonaConfig; message?: string }>('/ai/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};

export const customerOrdersApi = {
  getAll: () => apiRequest<{ success: boolean; data: any[] }>('/customer-orders'),
  updateStatus: (id: number, status: string) => apiRequest<{ success: boolean; data: any }>(`/customer-orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};

// CMS API (Admin - full CRUD)
export const cmsApi = {
  // Content CRUD
  getContent: async (key?: string) => {
    const params = key ? `?key=${key}` : '';
    return apiRequest<{ success: boolean; data: any }>(`/cms/content${params}`);
  },

  getContentByKey: async (key: string) => {
    return apiRequest<{ success: boolean; data: any }>(`/cms/content/${key}`);
  },

  createContent: async (data: { key: string; judul: string; subJudul?: string; konten?: string; aktif?: boolean }) => {
    return apiRequest<{ success: boolean; data: any }>('/cms/content', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateContent: async (key: string, data: { judul?: string; subJudul?: string; konten?: string; aktif?: boolean }) => {
    return apiRequest<{ success: boolean; data: any }>(`/cms/content/${key}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteContent: async (key: string) => {
    return apiRequest<{ success: boolean; data: any }>(`/cms/content/${key}`, {
      method: 'DELETE',
    });
  },
};

// Public CMS API (untuk customer page - tanpa auth)
export const publicCmsApi = {
  getContent: async (key?: string) => {
    if (isDemoPreviewSession()) {
      return handleDemoPreviewRequest<{ success: boolean; data: any }>(`/cms/content${key ? `?key=${encodeURIComponent(key)}` : ''}`);
    }
    const params = key ? `?key=${key}` : '';
    const url = `${API_BASE_URL.replace('/api/v1', '/api/public')}/cms/content${params}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch public content');
    return response.json();
  },

  getContentByKey: async (key: string) => {
    if (isDemoPreviewSession()) {
      return handleDemoPreviewRequest<{ success: boolean; data: any }>(`/cms/content/${encodeURIComponent(key)}`);
    }
    const url = `${API_BASE_URL.replace('/api/v1', '/api/public')}/cms/content/${key}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch public content');
    return response.json();
  },
};

// Helper to resolve image URL correctly
export function getImageUrl(path?: string | null): string {
  if (!path) return '';
  if (path.startsWith('data:') || path.startsWith('blob:')) return path;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  
  const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000/api/v1';
  const origin = apiBase.replace(/\/api\/v1\/?$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${origin}${cleanPath}`;
}

export type CrmCampaignSegment =
  | 'SEMUA_BERIZIN'
  | 'BELUM_PERNAH_MEMESAN'
  | 'TIDAK_MEMESAN_LAGI'
  | 'PELANGGAN_SETIA'
  | 'LANGGANAN_RUTIN'
  | 'BY_TAG';

export type CrmCampaignChannel = 'EMAIL' | 'PUSH' | 'EMAIL_DAN_PUSH';
export type CrmCampaignStatus = 'DRAF' | 'MENGIRIM' | 'TERKIRIM' | 'SEBAGIAN_GAGAL' | 'GAGAL';
export type CustomerSegmentCode = 'SETIA' | 'RUTIN' | 'BARU' | 'LAMA_TIDAK_ORDER' | 'PROSPEK';
export type ComplaintStatus = 'BARU' | 'DIPROSES' | 'SELESAI';

export interface AdminCustomerSummary {
  total: number;
  aktif: number;
  nonaktif: number;
  promosiDiizinkan: number;
  setia?: number;
  rutin?: number;
  lamaTidakOrder?: number;
  baru?: number;
  prospek?: number;
  repeatRatePct?: number;
  omzetPelanggan?: number;
  komplainTerbuka?: number;
}

export interface AdminCustomerItem {
  id: number;
  nama: string;
  email: string;
  noTelepon: string;
  alamat?: string;
  aktif: boolean;
  promosiDiizinkan: boolean;
  catatanCrm?: string;
  tags?: string[];
  tanggalLahir?: string | null;
  dibuatPada: string;
  terakhirMasukPada: string | null;
  totalBelanja?: number;
  totalBelanja12Bulan?: number;
  rataRataOrder?: number;
  totalPesananSelesai?: number;
  hariSejakOrderTerakhir?: number | null;
  menuFavorit?: string[];
  levelMember?: 'Bronze' | 'Silver' | 'Gold';
  poinEstimasi?: number;
  segmen?: CustomerSegmentCode;
  segmenLabel?: string;
  _count?: { pesanan: number; komplain?: number };
  pesanan?: Array<{
    kode: string;
    status: string;
    dibuatPada: string;
    total: number | string;
  }>;
}

export interface CrmCampaignItem {
  id: number;
  judul: string;
  subjek: string;
  isi: string;
  segmen: CrmCampaignSegment;
  channel?: CrmCampaignChannel;
  filterTag?: string | null;
  hariTidakMemesan: number | null;
  status?: CrmCampaignStatus;
  dikirimPada?: string | null;
  totalTarget?: number;
  totalTerkirim?: number;
  totalGagal?: number;
  dibuatPada?: string;
  diubahPada?: string;
  pengguna?: { id: number; nama: string } | null;
}

export interface CrmCampaignLogItem {
  id: number;
  channel: CrmCampaignChannel;
  status: string;
  messageId: string | null;
  errorPesan: string | null;
  dikirimPada: string;
  pelanggan: { id: number; nama: string; email: string };
}

export interface CustomerComplaintItem {
  id: number;
  kode: string;
  pelangganId: number;
  pesananId: number | null;
  judul: string;
  deskripsi: string;
  status: ComplaintStatus;
  tanggapanAdmin: string | null;
  dibuatPada: string;
  diubahPada: string;
  diselesaikanPada: string | null;
  pelanggan?: { id: number; nama: string; email: string; noTelepon: string };
  pesanan?: { id: number; kode: string; total?: number | string; status?: string } | null;
  penangan?: { id: number; nama: string } | null;
}

export const customersAdminApi = {
  getSummary: () =>
    apiRequest<{ success: boolean; data: AdminCustomerSummary }>('/customers/summary'),

  getAll: (params?: {
    q?: string;
    status?: 'semua' | 'aktif' | 'nonaktif';
    segmen?: string;
    tag?: string;
    sort?: 'terbaru' | 'belanja_desc' | 'order_desc';
    page?: number;
    limit?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.q?.trim()) query.set('q', params.q.trim());
    if (params?.status) query.set('status', params.status);
    if (params?.segmen && params.segmen !== 'SEMUA') query.set('segmen', params.segmen);
    if (params?.tag?.trim()) query.set('tag', params.tag.trim());
    if (params?.sort) query.set('sort', params.sort);
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return apiRequest<{
      success: boolean;
      data: {
        customers: AdminCustomerItem[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
      };
    }>(qs ? `/customers?${qs}` : '/customers');
  },

  getById: (id: number) =>
    apiRequest<{ success: boolean; data: any }>(`/customers/${id}`),

  updateCrm: (
    id: number,
    payload: { catatanCrm?: string; tags?: string[]; tanggalLahir?: string | null }
  ) =>
    apiRequest<{ success: boolean; data: AdminCustomerItem; message?: string }>(
      `/customers/${id}/crm`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  updateStatus: (id: number, aktif: boolean) =>
    apiRequest<{ success: boolean; data: AdminCustomerItem; message?: string }>(
      `/customers/${id}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ aktif }),
      }
    ),

  exportExcel: async (params?: {
    q?: string;
    status?: 'semua' | 'aktif' | 'nonaktif';
    segmen?: string;
    tag?: string;
    sort?: string;
  }) => {
    const query = new URLSearchParams();
    if (params?.q?.trim()) query.set('q', params.q.trim());
    if (params?.status && params.status !== 'semua') query.set('status', params.status);
    if (params?.segmen && params.segmen !== 'SEMUA') query.set('segmen', params.segmen);
    if (params?.tag?.trim()) query.set('tag', params.tag.trim());
    if (params?.sort) query.set('sort', params.sort);
    const qs = query.toString();
    const url = `${API_BASE_URL}/customers/export${qs ? `?${qs}` : ''}`;
    let response = await fetch(url, { credentials: 'include' });
    if (response.status === 401 && (await tryRefreshAdminSession())) {
      response = await fetch(url, { credentials: 'include' });
    }
    if (!response.ok) throw new Error('Gagal mengunduh data pelanggan Excel');
    const blob = await response.blob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `pelanggan_soju_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  },
};

export const customerCampaignsApi = {
  getAll: () =>
    apiRequest<{ success: boolean; data: CrmCampaignItem[] }>('/customer-campaigns'),

  preview: (segmen: CrmCampaignSegment, hariTidakMemesan?: number, filterTag?: string) => {
    const query = new URLSearchParams({ segmen });
    if (segmen === 'TIDAK_MEMESAN_LAGI' && hariTidakMemesan) {
      query.set('hariTidakMemesan', String(hariTidakMemesan));
    }
    if (segmen === 'BY_TAG' && filterTag?.trim()) {
      query.set('filterTag', filterTag.trim());
    }
    return apiRequest<{
      success: boolean;
      data: {
        total: number;
        customers: Array<{ id: number; nama: string; email: string }>;
        previewDibatasi: boolean;
      };
    }>(`/customer-campaigns/preview?${query.toString()}`);
  },

  create: (payload: {
    judul: string;
    subjek: string;
    isi: string;
    segmen: CrmCampaignSegment;
    channel?: CrmCampaignChannel;
    filterTag?: string | null;
    hariTidakMemesan?: number | null;
  }) =>
    apiRequest<{ success: boolean; data: CrmCampaignItem; message?: string }>(
      '/customer-campaigns',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  update: (
    id: number,
    payload: {
      judul: string;
      subjek: string;
      isi: string;
      segmen: CrmCampaignSegment;
      channel?: CrmCampaignChannel;
      filterTag?: string | null;
      hariTidakMemesan?: number | null;
    }
  ) =>
    apiRequest<{ success: boolean; data: CrmCampaignItem; message?: string }>(
      `/customer-campaigns/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  testSend: (id: number, email?: string) =>
    apiRequest<{
      success: boolean;
      data: { to: string; mode: string; renderedSubject: string };
      message?: string;
    }>(`/customer-campaigns/${id}/test-send`, {
      method: 'POST',
      body: JSON.stringify(email ? { email } : {}),
    }),

  send: (id: number) =>
    apiRequest<{ success: boolean; data: CrmCampaignItem; message?: string }>(
      `/customer-campaigns/${id}/send`,
      { method: 'POST' }
    ),

  getLogs: (id: number) =>
    apiRequest<{
      success: boolean;
      data: { campaign: CrmCampaignItem; logs: CrmCampaignLogItem[] };
    }>(`/customer-campaigns/${id}/logs`),

  delete: (id: number) =>
    apiRequest<{ success: boolean; data: { id: number }; message?: string }>(
      `/customer-campaigns/${id}`,
      {
        method: 'DELETE',
      }
    ),
};

export const complaintsApi = {
  getAll: (params?: { status?: string; q?: string }) => {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'SEMUA') query.set('status', params.status);
    if (params?.q?.trim()) query.set('q', params.q.trim());
    const qs = query.toString();
    return apiRequest<{
      success: boolean;
      data: {
        complaints: CustomerComplaintItem[];
        counts: { baru: number; diproses: number; selesai: number; total: number };
      };
    }>(qs ? `/complaints?${qs}` : '/complaints');
  },

  create: (payload: {
    pelangganId: number;
    pesananId?: number | null;
    judul: string;
    deskripsi: string;
  }) =>
    apiRequest<{ success: boolean; data: CustomerComplaintItem; message?: string }>(
      '/complaints',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  update: (id: number, payload: { status?: ComplaintStatus; tanggapanAdmin?: string }) =>
    apiRequest<{ success: boolean; data: CustomerComplaintItem; message?: string }>(
      `/complaints/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),
};

export interface NotificationItem {
  id: number;
  targetType: 'ADMIN' | 'CUSTOMER';
  tipe: string;
  judul: string;
  pesan: string;
  actionUrl: string | null;
  meta?: Record<string, unknown> | null;
  dibacaPada: string | null;
  dibuatPada: string;
}

export const notificationsApi = {
  streamUrl: `${API_BASE_URL}/notifications/stream`,

  getAll: (params?: { limit?: number; unreadOnly?: boolean }) => {
    const query = new URLSearchParams();
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.unreadOnly) query.set('unreadOnly', 'true');
    const qs = query.toString();
    return apiRequest<{
      success: boolean;
      data: { notifications: NotificationItem[]; unreadCount: number };
    }>(qs ? `/notifications?${qs}` : '/notifications');
  },

  getVapidPublicKey: () =>
    apiRequest<{ success: boolean; data: { publicKey: string; configured: boolean } }>(
      '/notifications/vapid-public-key'
    ),

  subscribe: (subscription: { endpoint: string; keys: { p256dh: string; auth: string } }) =>
    apiRequest<{ success: boolean; data: any; message?: string }>('/notifications/subscribe', {
      method: 'POST',
      body: JSON.stringify({ platform: 'web', ...subscription }),
    }),

  unsubscribe: (endpoint: string) =>
    apiRequest<{ success: boolean; message?: string }>('/notifications/subscribe', {
      method: 'DELETE',
      body: JSON.stringify({ endpoint }),
    }),

  markRead: (id: number) =>
    apiRequest<{ success: boolean; data: NotificationItem }>(`/notifications/${id}/read`, {
      method: 'PATCH',
    }),

  markAllRead: () =>
    apiRequest<{ success: boolean; data: { updatedCount: number } }>('/notifications/read-all', {
      method: 'PATCH',
    }),
};

export interface ProductVariantItem {
  id: number;
  produkId: number;
  namaVarian: string;
  sku?: string | null;
  harga: number;
  hargaMinimum: number;
  stok: number;
  stokMinimum: number;
  beratGram?: number | null;
  expiredPada?: string | null;
  aktif: boolean;
}

export const productVariantsApi = {
  getByProduct: (productId: number) =>
    apiRequest<{ success: boolean; data: ProductVariantItem[] }>(`/products/${productId}/variants`),

  create: (
    productId: number,
    payload: {
      namaVarian: string;
      sku?: string | null;
      harga: number;
      hargaMinimum: number;
      stok?: number;
      stokMinimum?: number;
      beratGram?: number | null;
      expiredPada?: string | null;
      aktif?: boolean;
    }
  ) =>
    apiRequest<{ success: boolean; data: ProductVariantItem }>(`/products/${productId}/variants`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (productId: number, variantId: number, payload: Partial<ProductVariantItem>) =>
    apiRequest<{ success: boolean; data: ProductVariantItem }>(
      `/products/${productId}/variants/${variantId}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  adjustStock: (
    productId: number,
    variantId: number,
    payload: { stok?: number; delta?: number; expiredPada?: string | null }
  ) =>
    apiRequest<{ success: boolean; data: ProductVariantItem }>(
      `/products/${productId}/variants/${variantId}/stock`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  delete: (productId: number, variantId: number) =>
    apiRequest<{ success: boolean; data: { message: string } }>(
      `/products/${productId}/variants/${variantId}`,
      {
        method: 'DELETE',
      }
    ),
};

export type PromoRuleType = 'PROMO_PUBLIK' | 'FLASH_SALE' | 'GROSIR' | 'MEMBER';
export type PromoDiscountKind = 'NOMINAL' | 'PERSEN';

export interface PromoRuleItem {
  id: number;
  nama: string;
  tipe: PromoRuleType;
  tipePotongan: PromoDiscountKind;
  nilai: number;
  minQty: number;
  produkId: number | null;
  produkVarianId: number | null;
  berlakuMulai: string;
  berlakuSampai: string;
  kuotaTotal: number | null;
  terpakai: number;
  limitPerUser: number | null;
  prioritas: number;
  bolehDigabung: boolean;
  aktif: boolean;
  produk?: { id: number; namaBarang: string } | null;
  produkVarian?: { id: number; namaVarian: string } | null;
}

export interface VoucherItem {
  id: number;
  kode: string;
  nama: string;
  tipePotongan: PromoDiscountKind;
  nilai: number;
  minBelanja: number;
  maksPotongan: number | null;
  berlakuMulai: string;
  berlakuSampai: string;
  kuotaTotal: number | null;
  terpakai: number;
  limitPerUser: number;
  bolehDigabung: boolean;
  aktif: boolean;
}

export interface PricingSimulationResponse {
  subtotalNormal: number;
  totalHargaMinimum: number;
  ongkir: number;
  diskonPromo: number;
  diskonVoucher: number;
  totalDiskon: number;
  totalAkhir: number;
  terkunciHargaMinimum: boolean;
  aturanDipakai: Array<{ id: number; nama: string; tipe: PromoRuleType; potongan: number }>;
  voucherDipakai: { id: number; kode: string; nama: string; potongan: number } | null;
  alasanVoucherDitolak: string | null;
}

export const promosApi = {
  getAll: (tipe?: PromoRuleType) =>
    apiRequest<{
      success: boolean;
      data: { rules: PromoRuleItem[]; vouchers: VoucherItem[] };
    }>(tipe ? `/promos?tipe=${encodeURIComponent(tipe)}` : '/promos'),

  simulate: (payload: {
    items: Array<{
      produkId?: number;
      produkVarianId?: number | null;
      nama?: string;
      qty: number;
      hargaNormal?: number;
      hargaMinimum?: number;
    }>;
    voucherKode?: string;
    isMember?: boolean;
    previewRules?: Array<Partial<PromoRuleItem>>;
    previewVoucher?: Partial<VoucherItem> | null;
  }) =>
    apiRequest<{ success: boolean; data: PricingSimulationResponse }>('/promos/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createRule: (payload: Partial<PromoRuleItem>) =>
    apiRequest<{ success: boolean; data: PromoRuleItem }>('/promos/rules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRule: (id: number, payload: Partial<PromoRuleItem>) =>
    apiRequest<{ success: boolean; data: PromoRuleItem }>(`/promos/rules/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteRule: (id: number) =>
    apiRequest<{ success: boolean; data: { message: string } }>(`/promos/rules/${id}`, {
      method: 'DELETE',
    }),

  createVoucher: (payload: Partial<VoucherItem>) =>
    apiRequest<{ success: boolean; data: VoucherItem }>('/promos/vouchers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateVoucher: (id: number, payload: Partial<VoucherItem>) =>
    apiRequest<{ success: boolean; data: VoucherItem }>(`/promos/vouchers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteVoucher: (id: number) =>
    apiRequest<{ success: boolean; data: { message: string } }>(`/promos/vouchers/${id}`, {
      method: 'DELETE',
    }),
};

export const posApi = {
  createOrder: (payload: {
    namaPelanggan: string;
    kanal: string;
    metodeBayar: string;
    catatan?: string;
    voucherKode?: string;
    isMember?: boolean;
    items: Array<{ produkId: number; produkVarianId?: number | null; qty: number }>;
  }) =>
    apiRequest<{
      success: boolean;
      data: { transaksi: any; pricing: PricingSimulationResponse };
    }>('/pos/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const publicPromosApi = {
  getAll: async (): Promise<{
    success: boolean;
    data: { rules: PromoRuleItem[]; vouchers: VoucherItem[] };
  }> => {
    if (isDemoPreviewSession()) {
      return { success: true, data: { rules: [], vouchers: [] } };
    }
    const url = `${API_BASE_URL.replace('/api/v1', '/api/public')}/promos`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch public promos');
    return response.json();
  },
};

// Export all APIs
export const api = {
  auth: authApi,
  dashboard: dashboardApi,
  products: productsApi,
  productVariants: productVariantsApi,
  promos: promosApi,
  publicPromos: publicPromosApi,
  pos: posApi,
  transactions: transactionsApi,
  orders: ordersApi,
  transactionTypes: transactionTypesApi,
  reports: reportsApi,
  auditLog: auditLogApi,
  users: usersApi,
  ai: aiApi,
  customerOrders: customerOrdersApi,
  customersAdmin: customersAdminApi,
  customerCampaigns: customerCampaignsApi,
  complaints: complaintsApi,
  notifications: notificationsApi,
  freeTables: freeTablesApi,
  cms: cmsApi,
  publicCms: publicCmsApi,
  publicProducts: publicProductsApi,
  getImageUrl,
};
