"use client";

import { useCallback, useEffect, useState } from "react";
import {
  api,
  type AdminCustomerItem,
  type AdminCustomerSummary,
  type CrmCampaignItem,
  type CrmCampaignSegment,
} from "@/lib/api";
import { useToast } from "@/components/feedback/ToastProvider";

const SEGMENT_LABELS: Record<CrmCampaignSegment, string> = {
  SEMUA_BERIZIN: "Semua Pelanggan Berizin Promo",
  BELUM_PERNAH_MEMESAN: "Belum Pernah Memesan",
  TIDAK_MEMESAN_LAGI: "Tidak Memesan Lagi (Pasif)",
};

const money = (value: unknown) => `Rp ${Number(value || 0).toLocaleString("id-ID")}`;

function formatDateTime(iso?: string | null): string {
  if (!iso) return "Belum pernah masuk";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CustomersCrmView() {
  const toast = useToast();
  const [roleChecked, setRoleChecked] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const [activeTab, setActiveTab] = useState<"customers" | "campaigns">("customers");
  const [summary, setSummary] = useState<AdminCustomerSummary>({
    total: 0,
    aktif: 0,
    nonaktif: 0,
    promosiDiizinkan: 0,
  });

  const [customers, setCustomers] = useState<AdminCustomerItem[]>([]);
  const [campaigns, setCampaigns] = useState<CrmCampaignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"semua" | "aktif" | "nonaktif">("semua");
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const [detailCustomer, setDetailCustomer] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<CrmCampaignItem | null>(null);
  const [judul, setJudul] = useState("");
  const [subjek, setSubjek] = useState("");
  const [isi, setIsi] = useState("");
  const [segmen, setSegmen] = useState<CrmCampaignSegment>("SEMUA_BERIZIN");
  const [hariTidakMemesan, setHariTidakMemesan] = useState("14");
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [savingCampaign, setSavingCampaign] = useState(false);
  const [deletingCampaignId, setDeletingCampaignId] = useState<number | null>(null);
  const [formError, setFormError] = useState("");

  const loadAll = useCallback(
    async (opts?: { q?: string; status?: "semua" | "aktif" | "nonaktif"; superAdmin?: boolean }) => {
      setLoading(true);
      setError("");
      try {
        const q = opts?.q ?? searchQuery;
        const status = opts?.status ?? statusFilter;
        const canManageCampaigns = opts?.superAdmin ?? isSuperAdmin;
        const [summaryRes, customersRes, campaignsRes] = await Promise.all([
          api.customersAdmin.getSummary(),
          api.customersAdmin.getAll({ q, status, limit: 100 }),
          canManageCampaigns ? api.customerCampaigns.getAll() : Promise.resolve({ success: true, data: [] as CrmCampaignItem[] }),
        ]);
        if (summaryRes.data) setSummary(summaryRes.data);
        setCustomers(customersRes.data?.customers ?? []);
        setCampaigns(Array.isArray(campaignsRes.data) ? campaignsRes.data : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal memuat data Pelanggan & Promo.");
      } finally {
        setLoading(false);
      }
    },
    [searchQuery, statusFilter, isSuperAdmin]
  );

  useEffect(() => {
    let active = true;
    api.auth
      .getMe()
      .then((res) => {
        if (!active) return;
        const superAdmin = res.data?.peran === "SUPER_ADMIN";
        setIsSuperAdmin(superAdmin);
        setRoleChecked(true);
        void loadAll({ superAdmin });
      })
      .catch(() => {
        if (!active) return;
        setIsSuperAdmin(false);
        setRoleChecked(true);
        setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleStatus = async (customer: AdminCustomerItem) => {
    if (togglingId !== null) return;
    setTogglingId(customer.id);
    try {
      const nextActive = !customer.aktif;
      const res = await api.customersAdmin.updateStatus(customer.id, nextActive);
      toast.success(nextActive ? "Akun pelanggan diaktifkan" : "Akun pelanggan dinonaktifkan", {
        description: res.message || customer.nama,
      });
      await loadAll();
    } catch (err) {
      toast.error("Gagal mengubah status pelanggan", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleOpenDetail = async (id: number) => {
    setLoadingDetail(true);
    try {
      const res = await api.customersAdmin.getById(id);
      setDetailCustomer(res.data);
    } catch (err) {
      toast.error("Gagal memuat detail pelanggan", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setLoadingDetail(false);
    }
  };

  const openCampaignModal = (existing?: CrmCampaignItem) => {
    setEditingCampaign(existing ?? null);
    setJudul(existing?.judul ?? "");
    setSubjek(existing?.subjek ?? "");
    setIsi(existing?.isi ?? "");
    setSegmen(existing?.segmen ?? "SEMUA_BERIZIN");
    setHariTidakMemesan(String(existing?.hariTidakMemesan ?? 14));
    setPreviewCount(null);
    setFormError("");
    setCampaignModalOpen(true);
  };

  const handlePreviewSegment = async () => {
    setPreviewLoading(true);
    setFormError("");
    try {
      const days = segmen === "TIDAK_MEMESAN_LAGI" ? Number(hariTidakMemesan) : undefined;
      const res = await api.customerCampaigns.preview(segmen, days);
      setPreviewCount(res.data?.total ?? 0);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menghitung pratinjau segmen.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSaveCampaign = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingCampaign) return;
    if (!judul.trim() || !subjek.trim() || !isi.trim()) {
      setFormError("Judul, subjek, dan isi kampanye wajib diisi.");
      return;
    }
    const days = segmen === "TIDAK_MEMESAN_LAGI" ? Number(hariTidakMemesan) : null;
    if (segmen === "TIDAK_MEMESAN_LAGI" && (!Number.isInteger(days) || Number(days) < 1)) {
      setFormError("Jumlah hari tidak memesan harus berupa angka minimal 1.");
      return;
    }

    setSavingCampaign(true);
    setFormError("");
    try {
      const payload = {
        judul: judul.trim(),
        subjek: subjek.trim(),
        isi: isi.trim(),
        segmen,
        hariTidakMemesan: days,
      };
      if (editingCampaign) {
        await api.customerCampaigns.update(editingCampaign.id, payload);
        toast.success("Draf kampanye diperbarui");
      } else {
        await api.customerCampaigns.create(payload);
        toast.success("Draf kampanye CRM dibuat");
      }
      setCampaignModalOpen(false);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan kampanye CRM.");
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleDeleteCampaign = async (campaign: CrmCampaignItem) => {
    if (deletingCampaignId !== null) return;
    setDeletingCampaignId(campaign.id);
    try {
      await api.customerCampaigns.delete(campaign.id);
      toast.success("Draf kampanye dihapus", { description: campaign.judul });
      await loadAll();
    } catch (err) {
      toast.error("Gagal menghapus kampanye", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setDeletingCampaignId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold leading-[1.15] tracking-[-.03em] text-ink sm:text-[32px]">
            Pelanggan &amp; Promo
          </h1>
          <p className="mt-1 text-[14px] text-body">
            {isSuperAdmin
              ? "Kelola data pelanggan, pantau riwayat pesanan, dan atur draf promo pelanggan."
              : "Lihat daftar pelanggan dan riwayat pesanan. Pengaturan promo & status akun khusus Super Admin."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {roleChecked && !isSuperAdmin && (
            <span className="inline-flex h-10 items-center rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800">
              Mode Lihat Saja (Admin)
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadAll()}
            className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:bg-app"
          >
            Muat Ulang
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => openCampaignModal()}
              className="rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white shadow-blue transition hover:opacity-95"
            >
              + Buat Promo
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan KPI */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total Pelanggan", value: summary.total, accent: "text-ink" },
          { label: "Akun Aktif", value: summary.aktif, accent: "text-emerald-700" },
          { label: "Nonaktif", value: summary.nonaktif, accent: "text-red-600" },
          { label: "Izin Promo", value: summary.promosiDiizinkan, accent: "text-brand" },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-line-soft bg-white p-4 shadow-card"
          >
            <p className="text-xs font-semibold text-body">{card.label}</p>
            <p className={`mt-1 text-2xl font-extrabold tabular ${card.accent}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1.5 rounded-2xl border border-line bg-white p-1.5 shadow-card">
          <button
            type="button"
            onClick={() => setActiveTab("customers")}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTab === "customers"
                ? "bg-brand text-white shadow-blue"
                : "text-body hover:bg-app hover:text-ink"
            }`}
          >
            Daftar Pelanggan ({customers.length})
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab("campaigns")}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                activeTab === "campaigns"
                  ? "bg-brand text-white shadow-blue"
                  : "text-body hover:bg-app hover:text-ink"
              }`}
            >
              Kampanye Promo ({campaigns.length})
            </button>
          )}
        </div>

        {activeTab === "customers" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadAll({ q: searchQuery, status: statusFilter });
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, email, atau no. HP..."
              className="h-10 w-60 rounded-xl border border-line bg-white px-3.5 text-sm text-ink outline-none focus:border-brand"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                const next = e.target.value as "semua" | "aktif" | "nonaktif";
                setStatusFilter(next);
                void loadAll({ q: searchQuery, status: next });
              }}
              className="h-10 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink outline-none focus:border-brand"
            >
              <option value="semua">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
            <button
              type="submit"
              className="h-10 rounded-xl bg-navy px-4 text-sm font-bold text-white hover:opacity-95"
            >
              Cari
            </button>
          </form>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : activeTab === "customers" ? (
        customers.length === 0 ? (
          <div className="rounded-2xl border border-line-soft bg-white p-10 text-center text-sm text-body shadow-card">
            Tidak ada data pelanggan yang cocok dengan filter saat ini.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line-soft bg-white shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-line-soft bg-app/70 text-xs font-bold uppercase text-body">
                  <tr>
                    <th className="px-4 py-3">Pelanggan</th>
                    <th className="px-4 py-3">Kontak</th>
                    <th className="px-4 py-3">Pesanan</th>
                    <th className="px-4 py-3">Terakhir Masuk</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {customers.map((c) => (
                    <tr key={c.id} className="transition hover:bg-app/40">
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-ink">{c.nama}</p>
                        <span
                          className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            c.promosiDiizinkan
                              ? "bg-[#eef4ff] text-brand"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {c.promosiDiizinkan ? "Izin Promo" : "Tanpa Promo"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-ink">{c.email}</p>
                        <p className="text-xs text-body">{c.noTelepon || "-"}</p>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-ink">
                        {c._count?.pesanan ?? 0} Pesanan
                      </td>
                      <td className="px-4 py-3.5 text-xs text-body">
                        {formatDateTime(c.terakhirMasukPada)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${
                            c.aktif
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {c.aktif ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleOpenDetail(c.id)}
                            className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-ink hover:bg-app"
                          >
                            Detail
                          </button>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              disabled={togglingId === c.id}
                              onClick={() => void handleToggleStatus(c)}
                              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                                c.aktif
                                  ? "bg-red-50 text-red-700 hover:bg-red-100"
                                  : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              }`}
                            >
                              {togglingId === c.id
                                ? "..."
                                : c.aktif
                                ? "Nonaktifkan"
                                : "Aktifkan"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : campaigns.length === 0 ? (
        <div className="rounded-2xl border border-line-soft bg-white p-10 text-center shadow-card">
          <p className="font-bold text-ink">Belum ada draf kampanye CRM</p>
          <p className="mt-1 text-sm text-body">
            Buat kampanye promosi untuk pelanggan yang telah memberikan izin promo.
          </p>
          <button
            type="button"
            onClick={() => openCampaignModal()}
            className="mt-4 rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white"
          >
            + Buat Kampanye Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {campaigns.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-line-soft bg-white p-5 shadow-card"
            >
              <div>
                <span className="inline-block rounded-full bg-[#eef4ff] px-3 py-1 text-xs font-bold text-brand">
                  {SEGMENT_LABELS[item.segmen] || item.segmen}
                  {item.segmen === "TIDAK_MEMESAN_LAGI" && item.hariTidakMemesan
                    ? ` (${item.hariTidakMemesan} hari)`
                    : ""}
                </span>
                <h2 className="mt-3 text-base font-bold text-ink">{item.judul}</h2>
                <p className="mt-1 text-xs font-semibold text-brand">Subjek: {item.subjek}</p>
                <p className="mt-2 whitespace-pre-line text-sm text-body">{item.isi}</p>
              </div>
              <div className="mt-4 flex items-center justify-end gap-2 border-t border-line-soft pt-3">
                <button
                  type="button"
                  onClick={() => openCampaignModal(item)}
                  className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-ink hover:bg-app"
                >
                  Ubah
                </button>
                <button
                  type="button"
                  disabled={deletingCampaignId === item.id}
                  onClick={() => void handleDeleteCampaign(item)}
                  className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                >
                  {deletingCampaignId === item.id ? "Menghapus..." : "Hapus"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Detail Pelanggan */}
      {(detailCustomer || loadingDetail) && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-navy/40 p-4 backdrop-blur-[2px]"
          onClick={() => !loadingDetail && setDetailCustomer(null)}
        >
          <div
            className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-pop"
            onClick={(e) => e.stopPropagation()}
          >
            {loadingDetail ? (
              <p className="text-sm text-body">Memuat detail pelanggan...</p>
            ) : (
              detailCustomer && (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-ink">{detailCustomer.nama}</h3>
                      <p className="text-sm text-body">{detailCustomer.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDetailCustomer(null)}
                      className="rounded-lg px-2.5 py-1 text-sm font-bold text-body hover:bg-app"
                    >
                      Tutup
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 rounded-2xl bg-app/60 p-3.5 text-xs">
                    <div>
                      <p className="text-body">No. Telepon</p>
                      <p className="font-bold text-ink">{detailCustomer.noTelepon || "-"}</p>
                    </div>
                    <div>
                      <p className="text-body">Terakhir Masuk</p>
                      <p className="font-bold text-ink">
                        {formatDateTime(detailCustomer.terakhirMasukPada)}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-body">Alamat</p>
                      <p className="font-bold text-ink">{detailCustomer.alamat || "-"}</p>
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-ink">
                      Riwayat Pesanan ({detailCustomer.pesanan?.length ?? 0})
                    </h4>
                    {!detailCustomer.pesanan?.length ? (
                      <p className="mt-2 text-xs text-body">Belum pernah melakukan pesanan.</p>
                    ) : (
                      <div className="mt-2 space-y-2">
                        {detailCustomer.pesanan.slice(0, 10).map((ord: any) => (
                          <div
                            key={ord.id}
                            className="flex items-center justify-between rounded-xl border border-line-soft px-3 py-2 text-xs"
                          >
                            <div>
                              <p className="font-bold text-ink">{ord.kode}</p>
                              <p className="text-body">{formatDateTime(ord.dibuatPada)}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-ink">{money(ord.total)}</p>
                              <p className="text-[11px] font-semibold text-brand">{ord.status}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* Modal Buat / Ubah Kampanye CRM */}
      {campaignModalOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-navy/40 p-4 backdrop-blur-[2px]"
          onClick={() => !savingCampaign && setCampaignModalOpen(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-ink">
              {editingCampaign ? "Ubah Draf Kampanye CRM" : "Buat Draf Kampanye CRM"}
            </h3>
            <p className="mt-1 text-xs text-body">
              Kampanye disimpan sebagai draf yang ditargetkan ke pelanggan berizin promo.
            </p>

            {formError && (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {formError}
              </p>
            )}

            <form onSubmit={handleSaveCampaign} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-label">Judul Kampanye</label>
                <input
                  type="text"
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="Contoh: Promo Akhir Pekan SOJU 15%"
                  className="w-full rounded-xl border border-line bg-field px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-label">Subjek Pesan</label>
                <input
                  type="text"
                  value={subjek}
                  onChange={(e) => setSubjek(e.target.value)}
                  placeholder="Contoh: Diskon Spesial Menu Favorit Akhir Pekan!"
                  className="w-full rounded-xl border border-line bg-field px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-label">Target Segmen</label>
                  <select
                    value={segmen}
                    onChange={(e) => {
                      setSegmen(e.target.value as CrmCampaignSegment);
                      setPreviewCount(null);
                    }}
                    className="w-full rounded-xl border border-line bg-field px-3 py-2.5 text-sm text-ink outline-none focus:border-brand focus:bg-white"
                  >
                    <option value="SEMUA_BERIZIN">Semua Pelanggan Berizin Promo</option>
                    <option value="BELUM_PERNAH_MEMESAN">Belum Pernah Memesan</option>
                    <option value="TIDAK_MEMESAN_LAGI">Tidak Memesan Lagi</option>
                  </select>
                </div>

                {segmen === "TIDAK_MEMESAN_LAGI" && (
                  <div>
                    <label className="mb-1 block text-xs font-bold text-label">
                      Hari Tidak Memesan
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      value={hariTidakMemesan}
                      onChange={(e) => setHariTidakMemesan(e.target.value)}
                      className="w-full rounded-xl border border-line bg-field px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand focus:bg-white"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between rounded-xl bg-app/70 px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-body">
                  {previewCount === null
                    ? "Cek estimasi jumlah penerima yang cocok"
                    : `Estimasi target penerima: ${previewCount} pelanggan`}
                </span>
                <button
                  type="button"
                  disabled={previewLoading}
                  onClick={() => void handlePreviewSegment()}
                  className="font-bold text-brand hover:underline disabled:opacity-50"
                >
                  {previewLoading ? "Menghitung..." : "Pratinjau Target"}
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-label">Isi Kampanye</label>
                <textarea
                  rows={4}
                  value={isi}
                  onChange={(e) => setIsi(e.target.value)}
                  placeholder="Tulis isi pesan promosi untuk pelanggan SOJU..."
                  className="w-full rounded-xl border border-line bg-field px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingCampaign}
                  onClick={() => setCampaignModalOpen(false)}
                  className="rounded-xl border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-app"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingCampaign}
                  className="rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white shadow-blue disabled:opacity-50"
                >
                  {savingCampaign ? "Menyimpan..." : "Simpan Draf"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
