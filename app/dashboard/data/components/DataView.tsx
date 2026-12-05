"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { DataHeader } from "./DataHeader";
import { DataTabs } from "./DataTabs";
import { Button } from "./Button";
import { EditJenisModal } from "./EditJenisModal";
import { JenisEntriesTable } from "./JenisEntriesTable";
import { MasterTransaksiFeed } from "./MasterTransaksiFeed";
import { TabelBebasTab } from "./TabelBebasTab";
import { TambahTransaksiModal } from "./TambahTransaksiModal";
import { errMsg } from "./format";
import type { ChipOption, Jenis } from "./types";
import { useTambahTransaksi } from "./useTambahTransaksi";
import { useToast } from "@/components/feedback/ToastProvider";
import { StatePanel } from "@/components/feedback/StatePanel";

type ArahFilter = "SEMUA" | "PEMASUKAN" | "PENGELUARAN";

const FIXED_TABS: ChipOption[] = [
  { id: "master", label: "Catatan Keuangan" },
  { id: "tabel_bebas", label: "Catatan & Pendataan" },
];

export function DataView() {
  const toast = useToast();
  const [jenisList, setJenisList] = useState<Jenis[]>([]);
  const [activeTab, setActiveTab] = useState<"master" | "tabel_bebas">("master");
  const [selectedJenisId, setSelectedJenisId] = useState<number | null>(null);
  const [arahFilter, setArahFilter] = useState<ArahFilter>("SEMUA");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loadingTabs, setLoadingTabs] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [tick, setTick] = useState(0);
  const refresh = () => setTick((k) => k + 1);

  const [editJenisTarget, setEditJenisTarget] = useState<Jenis | null>(null);

  const loadJenisList = useCallback(async () => {
    try {
      const res = await api.transactionTypes.getAll();
      if (res.success) {
        setJenisList(Array.isArray(res.data) ? res.data : []);
        setLoadError(false);
      }
    } catch (e) {
      console.error(e);
      setLoadError(true);
    } finally {
      setLoadingTabs(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadJenisList();
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tab === "pendataan" || tab === "tabel_bebas") {
        setActiveTab("tabel_bebas");
      }
    }
  }, [loadJenisList]);

  const activeJenisList = useMemo(
    () => jenisList.filter((j) => j.aktif !== false),
    [jenisList]
  );

  const filteredJenisOptions = useMemo(() => {
    if (arahFilter === "SEMUA") return activeJenisList;
    return activeJenisList.filter((j) => j.arah === arahFilter);
  }, [activeJenisList, arahFilter]);

  const selectedJenis = useMemo(
    () => jenisList.find((j) => j.id === selectedJenisId) || null,
    [jenisList, selectedJenisId]
  );

  const handleModalTabRedirect = useCallback((id: string) => {
    if (id === "tabel_bebas") {
      setActiveTab("tabel_bebas");
      return;
    }
    setActiveTab("master");
    if (id === "master") {
      setSelectedJenisId(null);
      return;
    }
    const numericId = Number(id);
    if (Number.isInteger(numericId) && numericId > 0) {
      setSelectedJenisId(numericId);
    }
  }, []);

  const tambah = useTambahTransaksi({
    loadJenisList,
    refresh,
    setActiveTab: handleModalTabRedirect,
  });

  const handleExportTransactions = async (jenisId?: number) => {
    try {
      await api.reports.exportTransactions({
        jenis_transaksi_id: jenisId,
        tanggal_mulai: dateFrom || undefined,
        tanggal_selesai: dateTo || undefined,
      });
    } catch (e) {
      toast.error("File Excel gagal dibuat", {
        description: errMsg(e, "Server sibuk, tidak ada file yang dihasilkan."),
        actionLabel: "Ulangi",
        onAction: () => handleExportTransactions(jenisId),
      });
    }
  };

  const hasActiveFilters =
    arahFilter !== "SEMUA" || selectedJenisId !== null || Boolean(dateFrom) || Boolean(dateTo);

  const resetFilters = () => {
    setArahFilter("SEMUA");
    setSelectedJenisId(null);
    setDateFrom("");
    setDateTo("");
  };

  return (
    <>
      {loadError ? (
        <StatePanel
          kind="gagal-memuat"
          subject="Catatan keuangan"
          description="Server tidak merespons saat mengambil catatan keuangan. Datamu aman, belum ada yang hilang."
          onRetry={loadJenisList}
        />
      ) : (
        <div className="flex flex-col gap-5">
          <DataHeader />

          {/* Baris tunggal: 2 Tab Underline di kiri + Aksi Utama di kanan */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <DataTabs
              loading={loadingTabs}
              tabs={FIXED_TABS}
              value={activeTab}
              onChange={(next) => setActiveTab(next === "tabel_bebas" ? "tabel_bebas" : "master")}
            />

            {activeTab === "master" && (
              <div className="flex flex-wrap items-center gap-2 pb-1">
                <Button
                  variant="secondary"
                  size="sm"
                  icon="download"
                  onClick={() => handleExportTransactions(selectedJenis?.id)}
                >
                  Export ke Excel
                </Button>
                <Button
                  size="sm"
                  icon="plus"
                  onClick={() => tambah.openTambahTransaksi(selectedJenis?.id)}
                >
                  Tambah Transaksi
                </Button>
              </div>
            )}
          </div>

          {activeTab === "master" ? (
            <div className="flex flex-col gap-4">
              {/* Filter Bar terpadu: Arah, Kategori Dropdown, Rentang Tanggal, Edit Kategori, Reset */}
              <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-white p-3.5 shadow-card">
                <div
                  role="group"
                  aria-label="Filter jenis arus kas"
                  className="inline-flex rounded-xl bg-app p-1"
                >
                  {(
                    [
                      { id: "SEMUA", label: "Semua" },
                      { id: "PEMASUKAN", label: "Pemasukan" },
                      { id: "PENGELUARAN", label: "Pengeluaran" },
                    ] as const
                  ).map((opt) => {
                    const active = arahFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setArahFilter(opt.id);
                          if (
                            opt.id !== "SEMUA" &&
                            selectedJenis &&
                            selectedJenis.arah !== opt.id
                          ) {
                            setSelectedJenisId(null);
                          }
                        }}
                        className={
                          "min-h-[38px] rounded-lg px-3.5 text-[13.5px] font-bold transition " +
                          (active
                            ? "bg-brand text-white shadow-sm"
                            : "text-body hover:text-ink")
                        }
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <label className="sr-only" htmlFor="filter-kategori-transaksi">
                  Filter kategori transaksi
                </label>
                <select
                  id="filter-kategori-transaksi"
                  value={selectedJenisId ? String(selectedJenisId) : ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedJenisId(val ? Number(val) : null);
                  }}
                  className="h-10 min-w-[200px] rounded-xl border border-line bg-white px-3.5 text-[14px] font-semibold text-ink outline-none transition focus:border-brand"
                >
                  <option value="">Semua Kategori ({filteredJenisOptions.length})</option>
                  {filteredJenisOptions.map((j) => (
                    <option key={j.id} value={String(j.id)}>
                      {j.namaTransaksi} ({j.arah === "PEMASUKAN" ? "Masuk" : "Keluar"})
                    </option>
                  ))}
                </select>

                {!selectedJenis && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      aria-label="Dari tanggal"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="h-10 rounded-xl border border-line bg-white px-3 text-[13.5px] font-medium text-ink outline-none focus:border-brand"
                    />
                    <span className="text-xs font-semibold text-faint">s/d</span>
                    <input
                      type="date"
                      aria-label="Sampai tanggal"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="h-10 rounded-xl border border-line bg-white px-3 text-[13.5px] font-medium text-ink outline-none focus:border-brand"
                    />
                  </div>
                )}

                <div className="ml-auto flex flex-wrap items-center gap-2">
                  {selectedJenis && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditJenisTarget(selectedJenis)}
                    >
                      Edit Kategori
                    </Button>
                  )}
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex h-10 items-center rounded-xl border border-line px-3.5 text-[13.5px] font-bold text-body transition hover:bg-app hover:text-ink"
                    >
                      Reset Filter
                    </button>
                  )}
                </div>
              </div>

              {selectedJenis ? (
                <JenisEntriesTable
                  key={selectedJenis.id}
                  jenis={selectedJenis}
                  refreshKey={tick}
                  onChanged={refresh}
                />
              ) : (
                <MasterTransaksiFeed
                  refreshKey={tick}
                  arah={arahFilter === "SEMUA" ? undefined : arahFilter}
                  tanggalMulai={dateFrom || undefined}
                  tanggalSelesai={dateTo || undefined}
                  onOpenJenis={(id) => setSelectedJenisId(id)}
                />
              )}
            </div>
          ) : (
            <TabelBebasTab />
          )}
        </div>
      )}

      <TambahTransaksiModal ctrl={tambah} jenisList={activeJenisList} />

      {editJenisTarget && (
        <EditJenisModal
          key={editJenisTarget.id}
          jenis={editJenisTarget}
          onClose={() => setEditJenisTarget(null)}
          onSaved={() => {
            loadJenisList();
            setEditJenisTarget(null);
          }}
          onDeleted={() => {
            loadJenisList();
            setEditJenisTarget(null);
            setSelectedJenisId(null);
          }}
        />
      )}
    </>
  );
}
