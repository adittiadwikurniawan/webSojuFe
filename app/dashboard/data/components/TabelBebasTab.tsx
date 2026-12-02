"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Button } from "./Button";
import { emptyColumn } from "./constants";
import { CreateTabelModal } from "./CreateTabelModal";
import { errMsg, parseOpsi } from "./format";
import { Icon } from "./Icon";
import { Panel } from "./Panel";
import { TabelBebasCard } from "./TabelBebasCard";
import { TabelBebasDetail } from "./TabelBebasDetail";
import type { ColumnDraft, FreeTable } from "./types";
import { InlineState } from "@/components/status/InlineState";
import { useToast } from "@/components/feedback/ToastProvider";
import { useConfirm } from "@/components/feedback/ConfirmDialog";

type QuickTemplate = {
  title: string;
  subtitle: string;
  namaTabel: string;
  deskripsi: string;
  columns: ColumnDraft[];
};

const SOJU_TEMPLATES: QuickTemplate[] = [
  {
    title: "Stok Supermarket",
    subtitle: "Pantau stok & restock 2 mingguan",
    namaTabel: "Stok Supermarket (2 Mingguan)",
    deskripsi: "Catatan pengecekan sisa stok frozen di toko swalayan dan pengiriman restock per 2 minggu.",
    columns: [
      { namaKolom: "Tanggal Cek", tipeData: "TANGGAL", opsiDropdown: "" },
      { namaKolom: "Nama Swalayan", tipeData: "TEKS", opsiDropdown: "" },
      { namaKolom: "Nama Produk", tipeData: "TEKS", opsiDropdown: "" },
      { namaKolom: "Sisa Stok", tipeData: "ANGKA", opsiDropdown: "" },
      { namaKolom: "Kirim Restock", tipeData: "ANGKA", opsiDropdown: "" },
      { namaKolom: "Status", tipeData: "DROPDOWN", opsiDropdown: "Aman, Perlu Restock, Habis" },
    ],
  },
  {
    title: "Stock Opname Bulanan",
    subtitle: "Rekap stok awal, terjual & expired",
    namaTabel: "Stock Opname Bulanan",
    deskripsi: "Pencatatan stock opname bulanan produk tanpa pengawet (masa simpan 6 bulan, batas return 5%).",
    columns: [
      { namaKolom: "Tanggal Opname", tipeData: "TANGGAL", opsiDropdown: "" },
      { namaKolom: "Nama Produk", tipeData: "TEKS", opsiDropdown: "" },
      { namaKolom: "Stok Awal", tipeData: "ANGKA", opsiDropdown: "" },
      { namaKolom: "Terjual", tipeData: "ANGKA", opsiDropdown: "" },
      { namaKolom: "Return / Expired", tipeData: "ANGKA", opsiDropdown: "" },
      { namaKolom: "Stok Akhir", tipeData: "ANGKA", opsiDropdown: "" },
    ],
  },
  {
    title: "Log Komplain & Return",
    subtitle: "Catat komplain siap saji & free produk",
    namaTabel: "Log Komplain & Return",
    deskripsi: "Rekap penanganan komplain pesanan siap saji atau return produk beserta kompensasinya.",
    columns: [
      { namaKolom: "Tanggal", tipeData: "TANGGAL", opsiDropdown: "" },
      { namaKolom: "Lini Penjualan", tipeData: "DROPDOWN", opsiDropdown: "Siap Saji, Frozen, Supermarket" },
      { namaKolom: "Pelanggan / Toko", tipeData: "TEKS", opsiDropdown: "" },
      { namaKolom: "Detail Kendala", tipeData: "TEKS", opsiDropdown: "" },
      { namaKolom: "Tindak Lanjut", tipeData: "DROPDOWN", opsiDropdown: "Return Sebagian, Free Produk, Selesai" },
    ],
  },
];

// TABEL BEBAS — pendataan generik, terpisah total dari Master Transaksi
export function TabelBebasTab() {
  const [tables, setTables] = useState<FreeTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<FreeTable | null>(null);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [namaTabel, setNamaTabel] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [newColumns, setNewColumns] = useState<ColumnDraft[]>([emptyColumn()]);
  const [createError, setCreateError] = useState("");
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const { confirm, dialog } = useConfirm();

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.freeTables.getAll();
      if (res.success) setTables(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const openCreate = (template?: QuickTemplate) => {
    if (template) {
      setNamaTabel(template.namaTabel);
      setDeskripsi(template.deskripsi);
      setNewColumns(template.columns.map((c) => ({ ...c })));
    } else {
      setNamaTabel("");
      setDeskripsi("");
      setNewColumns([emptyColumn()]);
    }
    setCreateError("");
    setCreateModalOpen(true);
  };

  const submitCreate = async () => {
    if (!namaTabel.trim()) {
      setCreateError("Nama tabel wajib diisi.");
      return;
    }
    const validCols = newColumns.filter((c) => c.namaKolom.trim());
    if (validCols.length === 0) {
      setCreateError("Tambahkan minimal 1 kolom untuk tabel pendataan.");
      return;
    }
    for (const c of validCols) {
      if (c.tipeData === "DROPDOWN" && !c.opsiDropdown.trim()) {
        setCreateError(`Kolom "${c.namaKolom}" bertipe Dropdown wajib punya opsi.`);
        return;
      }
    }
    setSaving(true);
    setCreateError("");
    try {
      await api.freeTables.create({
        nama_tabel: namaTabel,
        deskripsi,
        kolom: validCols.map((c) => ({
          nama_kolom: c.namaKolom,
          tipe_data: c.tipeData,
          opsi_dropdown: c.tipeData === "DROPDOWN" ? parseOpsi(c.opsiDropdown) : undefined,
        })),
      });
      setCreateModalOpen(false);
      load();
      toast.success("Tabel pendataan dibuat", { description: namaTabel });
    } catch (e) {
      setCreateError(errMsg(e, "Gagal membuat tabel."));
    } finally {
      setSaving(false);
    }
  };

  const deleteTable = async (t: FreeTable) => {
    const ok = await confirm({
      title: "Hapus tabel ini?",
      detail: t.namaTabel,
      description: "Seluruh isi tabel ikut terhapus. Tindakan ini tidak bisa dibatalkan.",
      confirmLabel: "Ya, hapus tabel",
    });
    if (!ok) return;
    try {
      await api.freeTables.delete(t.id);
      load();
      toast.info("Tabel dihapus", { tag: "DIHAPUS", icon: "trash", description: t.namaTabel });
    } catch (e) {
      toast.error("Tabel belum terhapus", { description: errMsg(e, "Gagal menghapus tabel.") });
    }
  };

  if (selectedTable) {
    return <TabelBebasDetail table={selectedTable} onBack={() => { setSelectedTable(null); load(); }} />;
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar + Template Cepat */}
      <Panel padding="md" className="flex flex-col gap-4 border border-line-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15.5px] font-bold text-ink">Buat Tabel Pendataan</h2>
            <p className="mt-0.5 text-[12.5px] text-body">
              Pilih template siap pakai untuk operasional SOJU atau buat tabel bebas dengan kolom sendiri.
            </p>
          </div>
          <Button icon="plus" onClick={() => openCreate()}>
            Buat Tabel Kosong
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {SOJU_TEMPLATES.map((tpl) => (
            <button
              key={tpl.title}
              type="button"
              onClick={() => openCreate(tpl)}
              className="flex items-start gap-3 rounded-2xl border border-line bg-field/60 p-3.5 text-left transition hover:border-brand/50 hover:bg-[#eef4ff]/60"
            >
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-white text-brand shadow-btn">
                <Icon name="clipboard" size={16} stroke={2} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold text-ink">{tpl.title}</p>
                <p className="mt-0.5 text-[11.5px] leading-snug text-faint">{tpl.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </Panel>

      {/* Daftar Tabel */}
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-bold text-ink">
          Daftar Tabel Anda{" "}
          <span className="ml-1 rounded-full bg-[#eef4ff] px-2.5 py-0.5 text-[12px] font-bold text-brand">
            {tables.length}
          </span>
        </h2>
        <span className="text-[12px] text-faint">Klik kartu tabel untuk isi data atau Export Excel</span>
      </div>

      {loading ? (
        <Panel className="flex items-center justify-center py-16"><div className="text-faint">Memuat daftar tabel...</div></Panel>
      ) : tables.length === 0 ? (
        <Panel>
          <InlineState
            kind="kosong"
            title="Belum ada Tabel Pendataan"
            description="Pilih salah satu template di atas atau klik Buat Tabel Kosong untuk mulai mencatat."
          />
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((t) => (
            <TabelBebasCard key={t.id} table={t} onOpen={() => setSelectedTable(t)} onDelete={() => deleteTable(t)} />
          ))}
        </div>
      )}

      <CreateTabelModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        namaTabel={namaTabel}
        onNamaTabel={setNamaTabel}
        deskripsi={deskripsi}
        onDeskripsi={setDeskripsi}
        columns={newColumns}
        onColumns={setNewColumns}
        error={createError}
        saving={saving}
        onSubmit={submitCreate}
      />
      {dialog}
    </div>
  );
}
