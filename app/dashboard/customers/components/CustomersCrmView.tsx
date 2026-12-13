"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  api,
  type AdminCustomerItem,
  type AdminCustomerSummary,
  type CrmCampaignItem,
} from "@/lib/api";
import { humanizeApiError } from "@/lib/errorHumanizer";
import { useToast } from "@/components/feedback/ToastProvider";
import { PageErrorCard } from "@/components/ui/PageErrorCard";
import { CustomerDetailDrawer } from "./CustomerDetailDrawer";
import { BroadcastTab } from "./BroadcastTab";

const SEGMENT_CHIPS = [
  { id: "SEMUA", label: "Semua" },
  { id: "AKTIF", label: "Pelanggan Aktif" },
  { id: "PERLU_FOLLOW_UP", label: "Perlu Follow-Up" },
] as const;

const money = (value: unknown) =>
  `Rp ${Math.round(Number(value || 0)).toLocaleString("id-ID")}`;

export function CustomersCrmView() {
  const toast = useToast();
  const searchParams = useSearchParams();
  const [roleChecked, setRoleChecked] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const initialTab = searchParams.get("tab") === "campaigns" ? "campaigns" : "customers";
  const [activeTab, setActiveTab] = useState<"customers" | "campaigns">(initialTab);
  const [summary, setSummary] = useState<AdminCustomerSummary>({
    total: 0,
    aktif: 0,
    nonaktif: 0,
    promosiDiizinkan: 0,
    pelangganAktif: 0,
    perluFollowUp: 0,
    repeatRatePct: 0,
  });

  const [customers, setCustomers] = useState<AdminCustomerItem[]>([]);
  const [campaigns, setCampaigns] = useState<CrmCampaignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"semua" | "aktif" | "nonaktif">("semua");
  const [segmentFilter, setSegmentFilter] = useState<string>("SEMUA");
  const [sortBy, setSortBy] = useState<"terbaru" | "belanja_desc" | "order_desc">("terbaru");
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const [detailCustomer, setDetailCustomer] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadAll = useCallback(
    async (opts?: {
      q?: string;
      status?: "semua" | "aktif" | "nonaktif";
      segmen?: string;
      sort?: "terbaru" | "belanja_desc" | "order_desc";
      superAdmin?: boolean;
    }) => {
      setLoading(true);
      setError("");
      try {
        const q = opts?.q ?? searchQuery;
        const status = opts?.status ?? statusFilter;
        const segmen = opts?.segmen ?? segmentFilter;
        const sort = opts?.sort ?? sortBy;
        const canManageCampaigns = opts?.superAdmin ?? isSuperAdmin;
        const [summaryRes, customersRes, campaignsRes] = await Promise.all([
          api.customersAdmin.getSummary(),
          api.customersAdmin.getAll({ q, status, segmen, sort, limit: 100 }),
          canManageCampaigns
            ? api.customerCampaigns.getAll()
            : Promise.resolve({ success: true, data: [] as CrmCampaignItem[] }),
        ]);
        if (summaryRes.data) setSummary(summaryRes.data);
        setCustomers(customersRes.data?.customers ?? []);
        setCampaigns(Array.isArray(campaignsRes.data) ? campaignsRes.data : []);
      } catch (err) {
        setError(humanizeApiError(err, "Gagal memuat data Pelanggan & Broadcast."));
      } finally {
        setLoading(false);
      }
    },
    [searchQuery, statusFilter, segmentFilter, sortBy, isSuperAdmin]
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

  const handleOpenDetail = async (id: number) => {
    setLoadingDetail(true);
    try {
      const res = await api.customersAdmin.getById(id);
      setDetailCustomer(res.data);
    } catch (err) {
      toast.error("Gagal memuat profil pelanggan", {
        description: humanizeApiError(err),
      });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleToggleStatus = async (customer: AdminCustomerItem) => {
    if (togglingId !== null) return;
    setTogglingId(customer.id);
    try {
      const nextActive = !customer.aktif;
      const res = await api.customersAdmin.updateStatus(customer.id, nextActive);
      toast.success(
        nextActive ? "Akun pelanggan diaktifkan" : "Akun pelanggan dinonaktifkan",
        { description: res.message || customer.nama }
      );
      await loadAll();
      if (detailCustomer?.id === customer.id) {
        await handleOpenDetail(customer.id);
      }
    } catch (err) {
      toast.error("Gagal mengubah status pelanggan", {
        description: humanizeApiError(err),
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleTogglePromoConsent = async (customer: AdminCustomerItem) => {
    setTogglingId(customer.id);
    try {
      const nextPromo = !customer.promosiDiizinkan;
      await api.customersAdmin.updateCrm(customer.id, { promosiDiizinkan: nextPromo });
      toast.success(
        nextPromo
          ? `Izin promo ${customer.nama} diaktifkan — siap menerima broadcast.`
          : `Izin promo ${customer.nama} dinonaktifkan.`
      );
      await loadAll();
    } catch (err) {
      toast.error("Gagal mengubah izin promo pelanggan", {
        description: humanizeApiError(err),
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      await api.customersAdmin.exportExcel({
        q: searchQuery,
        status: statusFilter,
        segmen: segmentFilter,
        sort: sortBy,
      });
      toast.success("File Excel (.xlsx) pelanggan berhasil diunduh");
    } catch (err) {
      toast.error("Gagal mengunduh Excel pelanggan", {
        description: humanizeApiError(err),
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-[-0.025em] text-[#111827] sm:text-[30px]">
            Pelanggan &amp; Broadcast
          </h1>
          <p className="mt-1 text-[14px] text-slate-600">
            {isSuperAdmin
              ? "Pantau pelanggan aktif & perlu follow-up, kirim sapaan WhatsApp, ekspor Excel, dan kelola broadcast promo."
              : "Pantau profil pelanggan, catat preferensi, dan lakukan sapaan WhatsApp langsung."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {roleChecked && !isSuperAdmin && (
            <span className="inline-flex min-h-11 items-center rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800">
              Akses Staf Admin (Broadcast khusus Super Admin)
            </span>
          )}
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportExcel()}
            className="min-h-11 rounded-xl border border-emerald-600 bg-white px-4 text-[13.5px] font-bold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50"
          >
            {exporting ? "Menyiapkan…" : "Unduh Excel (.xlsx)"}
          </button>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-4 text-[13.5px] font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Muat Ulang
          </button>
        </div>
      </div>

      {/* Ringkasan KPI (4 Kartu Sederhana & Akurat) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total Pelanggan", value: summary.total, accent: "text-[#111827]" },
          {
            label: "Pelanggan Aktif (≤ 30 Hari)",
            value: summary.pelangganAktif ?? 0,
            accent: "text-emerald-700",
          },
          {
            label: "Perlu Follow-Up",
            value: summary.perluFollowUp ?? 0,
            accent: "text-amber-700",
          },
          {
            label: "Siap Terima Promo",
            value: summary.promosiDiizinkan,
            accent: "text-[#1565F5]",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <p className="text-[12.5px] font-semibold text-slate-500">{card.label}</p>
            <p className={`mt-1 text-[24px] font-extrabold tabular-nums ${card.accent}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* 2 Sub-Tab Bersih */}
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("customers")}
          className={`min-h-11 shrink-0 border-b-2 px-4 text-[14px] transition ${
            activeTab === "customers"
              ? "border-[#1565F5] font-bold text-[#1E3A8A]"
              : "border-transparent font-medium text-slate-600 hover:text-slate-900"
          }`}
        >
          Daftar Pelanggan ({summary.total})
        </button>
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab("campaigns")}
            className={`min-h-11 shrink-0 border-b-2 px-4 text-[14px] transition ${
              activeTab === "campaigns"
                ? "border-[#1565F5] font-bold text-[#1E3A8A]"
                : "border-transparent font-medium text-slate-600 hover:text-slate-900"
            }`}
          >
            Broadcast Promo ({campaigns.length})
          </button>
        )}
      </div>

      {error && (
        <PageErrorCard
          title="Data pelanggan belum berhasil dimuat"
          message={error}
          onRetry={() => void loadAll()}
        />
      )}

      {/* TAB 1: DAFTAR PELANGGAN */}
      {activeTab === "customers" && !error && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void loadAll({ q: searchQuery });
              }}
              placeholder="Cari nama, email, atau nomor WhatsApp…"
              className="h-11 min-w-[240px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-[14px]"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                const next = e.target.value as "semua" | "aktif" | "nonaktif";
                setStatusFilter(next);
                void loadAll({ status: next });
              }}
              aria-label="Filter status akun"
              className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px]"
            >
              <option value="semua">Semua Status Akun</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => {
                const next = e.target.value as "terbaru" | "belanja_desc" | "order_desc";
                setSortBy(next);
                void loadAll({ sort: next });
              }}
              aria-label="Urutkan pelanggan"
              className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px]"
            >
              <option value="terbaru">Terbaru Gabung</option>
              <option value="belanja_desc">Total Belanja Tertinggi</option>
              <option value="order_desc">Pesanan Terbanyak</option>
            </select>
            <button
              type="button"
              onClick={() => void loadAll({ q: searchQuery })}
              className="min-h-11 rounded-xl bg-[#1E3A8A] px-5 text-[14px] font-bold text-white hover:bg-[#1565F5]"
            >
              Cari
            </button>
          </div>

          {/* 3 Pil Segmen Ringkas */}
          <div className="flex flex-wrap gap-2">
            {SEGMENT_CHIPS.map((chip) => {
              const active = segmentFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setSegmentFilter(chip.id);
                    void loadAll({ segmen: chip.id });
                  }}
                  className={`min-h-10 rounded-full border px-4 text-[13px] font-bold transition ${
                    active
                      ? "border-[#1565F5] bg-[#1565F5] text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-[14px] text-slate-500">
              Memuat daftar pelanggan…
            </div>
          ) : customers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-[16px] font-bold text-[#111827]">
                Tidak ada pelanggan yang cocok
              </p>
              <p className="mt-1 text-[14px] text-slate-500">
                Ubah kata kunci pencarian atau pilih kategori lainnya.
              </p>
            </div>
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2">
              {customers.map((c) => {
                const favText =
                  Array.isArray(c.menuFavorit) && c.menuFavorit.length > 0
                    ? c.menuFavorit.join(", ")
                    : "Belum ada menu favorit";
                const isAktifSegment = c.segmen === "AKTIF";
                return (
                  <article
                    key={c.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-[#93B4FF]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-[16px] font-bold text-[#111827]">
                            {c.nama}
                          </h3>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                              isAktifSegment
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {c.segmenLabel || (isAktifSegment ? "Pelanggan Aktif" : "Perlu Follow-Up")}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-[13px] text-slate-500">
                          {c.email} · {c.noTelepon || "-"}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          c.aktif
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {c.aktif ? "Aktif" : "Nonaktif"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F8FAFC] p-3 text-[12.5px]">
                      <div>
                        <span className="text-slate-500">Total Belanja</span>
                        <p className="font-extrabold tabular-nums text-[#1E3A8A]">
                          {money(c.totalBelanja)}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-500">Jumlah Pesanan</span>
                        <p className="font-extrabold tabular-nums text-[#111827]">
                          {c._count?.pesanan ?? 0}×
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-[13px]">
                      <p className="truncate text-slate-600">
                        Menu favorit: <strong className="text-[#111827]">{favText}</strong>
                      </p>
                      {Array.isArray(c.tags) && c.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {c.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11.5px] font-semibold text-slate-700"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        disabled={togglingId === c.id}
                        onClick={() => void handleTogglePromoConsent(c)}
                        className={`inline-flex min-h-9 items-center rounded-lg border px-2.5 text-xs font-bold transition disabled:opacity-50 ${
                          c.promosiDiizinkan
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                        }`}
                      >
                        {togglingId === c.id
                          ? "Menyimpan…"
                          : c.promosiDiizinkan
                            ? "Izin Promo: Aktif"
                            : "Izin Promo: Tidak (Klik Aktifkan)"}
                      </button>
                      <button
                        type="button"
                        disabled={loadingDetail}
                        onClick={() => void handleOpenDetail(c.id)}
                        className="min-h-10 rounded-xl bg-[#EEF4FF] px-4 text-[13px] font-bold text-[#1E3A8A] transition hover:bg-[#DCE8FF]"
                      >
                        Buka Detail &amp; Sapa WA
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BROADCAST PROMO (SUPER_ADMIN) */}
      {activeTab === "campaigns" && isSuperAdmin && (
        <BroadcastTab
          campaigns={campaigns}
          onRefresh={() => loadAll({ superAdmin: true })}
        />
      )}

      {/* Slide-Over Detail Pelanggan */}
      <CustomerDetailDrawer
        customer={detailCustomer}
        isSuperAdmin={isSuperAdmin}
        onClose={() => setDetailCustomer(null)}
        onUpdated={() => {
          void loadAll();
          if (detailCustomer?.id) {
            void handleOpenDetail(detailCustomer.id);
          }
        }}
        onToggleStatus={(cust) => void handleToggleStatus(cust)}
      />
    </div>
  );
}
