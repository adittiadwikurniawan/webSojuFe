"use client";

import { useCallback, useEffect, useState } from "react";
import {
  api,
  type AdminCustomerItem,
  type ComplaintStatus,
  type CustomerComplaintItem,
} from "@/lib/api";
import { useToast } from "@/components/feedback/ToastProvider";

const STATUS_BADGE: Record<ComplaintStatus, { label: string; cls: string }> = {
  BARU: { label: "Baru", cls: "bg-red-50 text-red-700 border-red-200" },
  DIPROSES: { label: "Diproses", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  SELESAI: { label: "Selesai", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

interface ComplaintsTabProps {
  customers: AdminCustomerItem[];
  onCountChange?: () => void;
}

export function ComplaintsTab({ customers, onCountChange }: ComplaintsTabProps) {
  const toast = useToast();
  const [complaints, setComplaints] = useState<CustomerComplaintItem[]>([]);
  const [counts, setCounts] = useState({ baru: 0, diproses: 0, selesai: 0, total: 0 });
  const [statusFilter, setStatusFilter] = useState<"SEMUA" | ComplaintStatus>("SEMUA");
  const [loading, setLoading] = useState(true);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Modal tambah komplain manual
  const [createOpen, setCreateOpen] = useState(false);
  const [pelangganId, setPelangganId] = useState("");
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [creating, setCreating] = useState(false);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.complaints.getAll({ status: statusFilter });
      setComplaints(res.data?.complaints ?? []);
      if (res.data?.counts) setCounts(res.data.counts);
    } catch (err) {
      toast.error("Gagal memuat daftar komplain", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

  const handleUpdateComplaint = async (
    item: CustomerComplaintItem,
    nextStatus: ComplaintStatus
  ) => {
    setUpdatingId(item.id);
    try {
      const tanggapan = (replyDrafts[item.id] ?? item.tanggapanAdmin ?? "").trim();
      await api.complaints.update(item.id, {
        status: nextStatus,
        tanggapanAdmin: tanggapan || undefined,
      });
      toast.success(`Komplain ${item.kode} diperbarui menjadi ${STATUS_BADGE[nextStatus].label}`);
      await loadComplaints();
      onCountChange?.();
    } catch (err) {
      toast.error("Gagal memperbarui komplain", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pelangganId || !judul.trim() || !deskripsi.trim()) return;
    setCreating(true);
    try {
      await api.complaints.create({
        pelangganId: Number(pelangganId),
        judul: judul.trim(),
        deskripsi: deskripsi.trim(),
      });
      toast.success("Komplain pelanggan berhasil dicatat");
      setCreateOpen(false);
      setPelangganId("");
      setJudul("");
      setDeskripsi("");
      await loadComplaints();
      onCountChange?.();
    } catch (err) {
      toast.error("Gagal mencatat komplain", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "SEMUA", label: `Semua (${counts.total})` },
              { id: "BARU", label: `Baru (${counts.baru})` },
              { id: "DIPROSES", label: `Diproses (${counts.diproses})` },
              { id: "SELESAI", label: `Selesai (${counts.selesai})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`min-h-11 rounded-xl border px-4 text-[13.5px] font-bold transition ${
                statusFilter === f.id
                  ? "border-[#1E3A8A] bg-[#1E3A8A] text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="min-h-11 rounded-xl bg-[#1565F5] px-4 text-[14px] font-bold text-white transition hover:bg-[#0B57D0]"
        >
          + Catat Komplain Manual
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-[14px] text-slate-500">
          Memuat daftar komplain pelanggan…
        </div>
      ) : complaints.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-[16px] font-bold text-[#111827]">Belum ada komplain di kategori ini</p>
          <p className="mt-1 text-[14px] text-slate-500">
            Keluhan yang dikirim pelanggan atau dicatat staf dari WhatsApp akan tampil di sini.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {complaints.map((item) => {
            const badge = STATUS_BADGE[item.status] || STATUS_BADGE.BARU;
            const draftVal = replyDrafts[item.id] ?? item.tanggapanAdmin ?? "";
            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#1E3A8A]">
                        {item.kode}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      {item.pesanan?.kode && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                          Pesanan {item.pesanan.kode}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-[16px] font-bold text-[#111827]">{item.judul}</h3>
                    <p className="mt-0.5 text-[13px] text-slate-500">
                      Pelanggan: <strong className="text-slate-700">{item.pelanggan?.nama || "-"}</strong> ·{" "}
                      {item.pelanggan?.noTelepon || "-"} ·{" "}
                      {new Date(item.dibuatPada).toLocaleString("id-ID")}
                    </p>
                  </div>
                </div>

                <p className="mt-3 rounded-xl bg-[#F8FAFC] p-3.5 text-[14px] leading-relaxed text-slate-700">
                  {item.deskripsi}
                </p>

                <div className="mt-4 flex flex-col gap-3">
                  <label className="text-[13px] font-semibold text-slate-700">
                    Tanggapan / Solusi Tim SOJU (otomatis dikirim ke notifikasi pelanggan)
                    <textarea
                      rows={2}
                      value={draftVal}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Tulis tanggapan atau tindak lanjut untuk pelanggan..."
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-[14px] font-normal text-[#111827] outline-none focus:border-[#1E3A8A]"
                    />
                  </label>

                  <div className="flex flex-wrap gap-2">
                    {item.status !== "DIPROSES" && (
                      <button
                        type="button"
                        disabled={updatingId === item.id}
                        onClick={() => void handleUpdateComplaint(item, "DIPROSES")}
                        className="min-h-11 rounded-xl border border-amber-500 bg-amber-50 px-4 text-[13.5px] font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
                      >
                        Tandai Diproses
                      </button>
                    )}
                    {item.status !== "SELESAI" && (
                      <button
                        type="button"
                        disabled={updatingId === item.id}
                        onClick={() => void handleUpdateComplaint(item, "SELESAI")}
                        className="min-h-11 rounded-xl bg-emerald-600 px-4 text-[13.5px] font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Tandai Selesai &amp; Kirim Tanggapan
                      </button>
                    )}
                    {item.status === "SELESAI" && (
                      <button
                        type="button"
                        disabled={updatingId === item.id}
                        onClick={() => void handleUpdateComplaint(item, "SELESAI")}
                        className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-[13.5px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Perbarui Tanggapan
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Catat Komplain Manual */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-[480px] rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[19px] font-bold text-[#111827]">Catat Komplain Pelanggan</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleCreateManual} className="space-y-3.5">
              <label className="block text-[13px] font-semibold text-slate-700">
                Pilih Pelanggan
                <select
                  required
                  value={pelangganId}
                  onChange={(e) => setPelangganId(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-[14px]"
                >
                  <option value="">-- Pilih pelanggan --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nama} ({c.noTelepon || c.email})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-[13px] font-semibold text-slate-700">
                Judul Keluhan
                <input
                  required
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="Mis. Pengantaran terlambat / kemasan bocor"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-[14px]"
                />
              </label>
              <label className="block text-[13px] font-semibold text-slate-700">
                Rincian Keluhan
                <textarea
                  required
                  rows={3}
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Catat kronologi singkat dari WhatsApp atau telepon pelanggan..."
                  className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-[14px]"
                />
              </label>
              <button
                type="submit"
                disabled={creating}
                className="h-12 w-full rounded-xl bg-[#1565F5] text-[14.5px] font-bold text-white hover:bg-[#0B57D0] disabled:opacity-50"
              >
                {creating ? "Menyimpan…" : "Simpan Komplain"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
