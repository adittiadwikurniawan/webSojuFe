"use client";

import { useState } from "react";
import {
  api,
  type CrmCampaignChannel,
  type CrmCampaignItem,
  type CrmCampaignLogItem,
  type CrmCampaignSegment,
} from "@/lib/api";
import { useToast } from "@/components/feedback/ToastProvider";

const SEGMENT_LABELS: Record<CrmCampaignSegment, string> = {
  SEMUA_BERIZIN: "Semua Pelanggan Berizin Promo",
  PELANGGAN_SETIA: "Pelanggan Setia (Gold & Silver)",
  LANGGANAN_RUTIN: "Langganan Rutin",
  TIDAK_MEMESAN_LAGI: "Lama Tidak Memesan",
  BELUM_PERNAH_MEMESAN: "Belum Pernah Memesan",
  BY_TAG: "Berdasarkan Tag Khusus",
};

const CHANNEL_LABELS: Record<CrmCampaignChannel, string> = {
  EMAIL: "Email Brevo",
  PUSH: "Push Notifikasi",
  EMAIL_DAN_PUSH: "Email Brevo + Push",
};

interface BroadcastTabProps {
  campaigns: CrmCampaignItem[];
  onRefresh: () => Promise<void>;
}

export function BroadcastTab({ campaigns, onRefresh }: BroadcastTabProps) {
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmCampaignItem | null>(null);
  const [judul, setJudul] = useState("");
  const [subjek, setSubjek] = useState("");
  const [isi, setIsi] = useState("");
  const [segmen, setSegmen] = useState<CrmCampaignSegment>("SEMUA_BERIZIN");
  const [channel, setChannel] = useState<CrmCampaignChannel>("EMAIL_DAN_PUSH");
  const [hariTidakMemesan, setHariTidakMemesan] = useState("45");
  const [filterTag, setFilterTag] = useState("");
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [logsModal, setLogsModal] = useState<{
    campaign: CrmCampaignItem;
    logs: CrmCampaignLogItem[];
  } | null>(null);

  const openModal = (existing?: CrmCampaignItem) => {
    setEditing(existing ?? null);
    setJudul(existing?.judul ?? "");
    setSubjek(existing?.subjek ?? "");
    setIsi(existing?.isi ?? "");
    setSegmen(existing?.segmen ?? "SEMUA_BERIZIN");
    setChannel(existing?.channel ?? "EMAIL_DAN_PUSH");
    setHariTidakMemesan(String(existing?.hariTidakMemesan ?? 45));
    setFilterTag(existing?.filterTag ?? "");
    setPreviewCount(null);
    setModalOpen(true);
  };

  const handlePreview = async () => {
    setPreviewLoading(true);
    try {
      const res = await api.customerCampaigns.preview(
        segmen,
        segmen === "TIDAK_MEMESAN_LAGI" ? Number(hariTidakMemesan) : undefined,
        segmen === "BY_TAG" ? filterTag : undefined
      );
      setPreviewCount(res.data?.total ?? 0);
    } catch (err) {
      toast.error("Gagal menghitung target penerima", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!judul.trim() || !subjek.trim() || !isi.trim()) return;
    setSaving(true);
    try {
      const payload = {
        judul: judul.trim(),
        subjek: subjek.trim(),
        isi: isi.trim(),
        segmen,
        channel,
        hariTidakMemesan: segmen === "TIDAK_MEMESAN_LAGI" ? Number(hariTidakMemesan) : null,
        filterTag: segmen === "BY_TAG" ? filterTag.trim() : null,
      };
      if (editing) {
        await api.customerCampaigns.update(editing.id, payload);
        toast.success("Draf kampanye diperbarui");
      } else {
        await api.customerCampaigns.create(payload);
        toast.success("Draf kampanye broadcast berhasil dibuat");
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      toast.error("Gagal menyimpan kampanye", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestSend = async (c: CrmCampaignItem) => {
    setBusyId(c.id);
    try {
      const res = await api.customerCampaigns.testSend(c.id);
      toast.success("Email uji coba terkirim", {
        description: res.message || `Terkirim ke ${res.data?.to}`,
      });
    } catch (err) {
      toast.error("Gagal mengirim email uji coba", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleBroadcastSend = async (c: CrmCampaignItem) => {
    if (
      !window.confirm(
        `Kirim broadcast "${c.judul}" sekarang ke seluruh pelanggan aktif yang sesuai segmen? Tindakan ini tidak dapat dibatalkan.`
      )
    ) {
      return;
    }
    setBusyId(c.id);
    try {
      const res = await api.customerCampaigns.send(c.id);
      toast.success("Broadcast selesai dikirim", {
        description: res.message,
      });
      await onRefresh();
    } catch (err) {
      toast.error("Broadcast gagal dijalankan", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenLogs = async (c: CrmCampaignItem) => {
    setBusyId(c.id);
    try {
      const res = await api.customerCampaigns.getLogs(c.id);
      setLogsModal(res.data);
    } catch (err) {
      toast.error("Gagal memuat log pengiriman", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (c: CrmCampaignItem) => {
    if (!window.confirm(`Hapus kampanye "${c.judul}"?`)) return;
    setBusyId(c.id);
    try {
      await api.customerCampaigns.delete(c.id);
      toast.success("Kampanye dihapus");
      await onRefresh();
    } catch (err) {
      toast.error("Gagal menghapus kampanye", {
        description: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D8E2FF] bg-[#F5F8FF] p-4">
        <div>
          <p className="text-[14px] font-bold text-[#1E3A8A]">
            Broadcast Promo Nyata (Brevo Email &amp; Push Notification)
          </p>
          <p className="mt-0.5 text-[13px] text-slate-600">
            Hanya mengirim ke pelanggan yang mengaktifkan izin promo, otomatis menyertakan tautan 1-klik <strong>Berhenti Berlangganan</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="min-h-11 rounded-xl bg-[#1565F5] px-5 text-[14px] font-bold text-white transition hover:bg-[#0B57D0]"
        >
          + Buat Broadcast Baru
        </button>
      </div>

      {campaigns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-[16px] font-bold text-[#111827]">Belum ada kampanye broadcast</p>
          <p className="mt-1 text-[14px] text-slate-500">
            Buat kampanye promo baru, uji coba ke email Anda, lalu kirim ke segmen pelanggan.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {campaigns.map((c) => {
            const status = c.status || "DRAF";
            const isDraft = status === "DRAF";
            const ch = c.channel || "EMAIL";
            return (
              <article
                key={c.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-xs font-bold text-[#1E3A8A]">
                      {CHANNEL_LABELS[ch]}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        status === "TERKIRIM"
                          ? "bg-emerald-50 text-emerald-700"
                          : status === "SEBAGIAN_GAGAL"
                            ? "bg-amber-50 text-amber-800"
                            : status === "GAGAL"
                              ? "bg-red-50 text-red-700"
                              : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {status === "DRAF"
                        ? "Draf"
                        : `${status} (${c.totalTerkirim ?? 0}/${c.totalTarget ?? 0})`}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-[16px] font-bold text-[#111827]">{c.judul}</h3>
                  <p className="mt-0.5 text-[13px] font-semibold text-slate-600">
                    Subjek: {c.subjek}
                  </p>
                  <p className="mt-1.5 line-clamp-3 text-[13.5px] leading-relaxed text-slate-600">
                    {c.isi}
                  </p>
                  <p className="mt-2.5 text-xs text-slate-500">
                    Target: <strong>{SEGMENT_LABELS[c.segmen] || c.segmen}</strong>
                    {c.segmen === "TIDAK_MEMESAN_LAGI" && c.hariTidakMemesan
                      ? ` (> ${c.hariTidakMemesan} hari)`
                      : ""}
                    {c.segmen === "BY_TAG" && c.filterTag ? ` (#${c.filterTag})` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => void handleTestSend(c)}
                    className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-[12.5px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Kirim Uji Coba
                  </button>
                  {isDraft ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => void handleBroadcastSend(c)}
                        className="min-h-10 rounded-xl bg-[#1E3A8A] px-3.5 text-[12.5px] font-bold text-white hover:bg-[#1565F5] disabled:opacity-50"
                      >
                        {busyId === c.id ? "Mengirim…" : "Kirim Broadcast"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openModal(c)}
                        className="min-h-10 rounded-xl border border-slate-200 px-3 text-[12.5px] font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Ubah
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => void handleOpenLogs(c)}
                      className="min-h-10 rounded-xl border border-[#1565F5] bg-[#EEF4FF] px-3.5 text-[12.5px] font-bold text-[#1E3A8A]"
                    >
                      Lihat Laporan Kirim
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => void handleDelete(c)}
                    className="ml-auto min-h-10 px-2 text-[12.5px] font-semibold text-red-600 hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Composer Broadcast */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="max-h-[92vh] w-full max-w-[540px] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[19px] font-bold text-[#111827]">
                {editing ? "Ubah Draf Broadcast" : "Buat Broadcast Promo Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5">
              <label className="block text-[13px] font-semibold text-slate-700">
                Judul Kampanye (Internal)
                <input
                  required
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="Mis. Promo Gajian Dimsum Desember"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-[14px]"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-[13px] font-semibold text-slate-700">
                  Saluran Pengiriman
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as CrmCampaignChannel)}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-[14px]"
                  >
                    <option value="EMAIL_DAN_PUSH">Email Brevo + Push</option>
                    <option value="EMAIL">Email Brevo Saja</option>
                    <option value="PUSH">Push Notifikasi Saja</option>
                  </select>
                </label>

                <label className="block text-[13px] font-semibold text-slate-700">
                  Segmen Pelanggan
                  <select
                    value={segmen}
                    onChange={(e) => {
                      setSegmen(e.target.value as CrmCampaignSegment);
                      setPreviewCount(null);
                    }}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-[14px]"
                  >
                    {(Object.keys(SEGMENT_LABELS) as CrmCampaignSegment[]).map((key) => (
                      <option key={key} value={key}>
                        {SEGMENT_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {segmen === "TIDAK_MEMESAN_LAGI" && (
                <label className="block text-[13px] font-semibold text-slate-700">
                  Lama Tidak Memesan (Hari)
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={hariTidakMemesan}
                    onChange={(e) => setHariTidakMemesan(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-[14px]"
                  />
                </label>
              )}

              {segmen === "BY_TAG" && (
                <label className="block text-[13px] font-semibold text-slate-700">
                  Nama Tag Pelanggan
                  <input
                    required
                    value={filterTag}
                    onChange={(e) => setFilterTag(e.target.value)}
                    placeholder="Mis. Reseller atau VIP"
                    className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-[14px]"
                  />
                </label>
              )}

              <label className="block text-[13px] font-semibold text-slate-700">
                Subjek Email / Judul Notifikasi
                <input
                  required
                  value={subjek}
                  onChange={(e) => setSubjek(e.target.value)}
                  placeholder="Halo {{nama}}, promo spesial {{menu_favorit}} menantimu!"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-[14px]"
                />
              </label>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-slate-700">Isi Pesan Promo</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsi((prev) => `${prev}{{nama}}`)}
                      className="rounded-lg bg-[#EEF4FF] px-2.5 py-1 text-xs font-bold text-[#1E3A8A]"
                    >
                      + {"{{nama}}"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsi((prev) => `${prev}{{menu_favorit}}`)}
                      className="rounded-lg bg-[#EEF4FF] px-2.5 py-1 text-xs font-bold text-[#1E3A8A]"
                    >
                      + {"{{menu_favorit}}"}
                    </button>
                  </div>
                </div>
                <textarea
                  required
                  rows={4}
                  value={isi}
                  onChange={(e) => setIsi(e.target.value)}
                  placeholder="Hai {{nama}}, yuk pesan lagi {{menu_favorit}} pakai kode SOJUHEMAT!"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-[14px]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5">
                <button
                  type="button"
                  disabled={previewLoading}
                  onClick={() => void handlePreview()}
                  className="min-h-10 rounded-lg border border-[#1E3A8A] bg-white px-3.5 text-[13px] font-bold text-[#1E3A8A]"
                >
                  {previewLoading ? "Menghitung…" : "Hitung Estimasi Penerima"}
                </button>
                {previewCount !== null && (
                  <span className="text-[13.5px] font-bold text-[#111827]">
                    {previewCount} pelanggan cocok
                    {previewCount > 250 && (
                      <span className="ml-1 text-amber-700">(mendekati batas 300/hari Brevo)</span>
                    )}
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="h-12 w-full rounded-xl bg-[#1565F5] text-[15px] font-bold text-white hover:bg-[#0B57D0] disabled:opacity-50"
              >
                {saving ? "Menyimpan…" : "Simpan Draf Broadcast"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Log Pengiriman */}
      {logsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="max-h-[85vh] w-full max-w-[600px] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-[18px] font-bold text-[#111827]">
                  Laporan Kirim: {logsModal.campaign.judul}
                </h2>
                <p className="text-xs text-slate-500">
                  Terkirim {logsModal.campaign.totalTerkirim ?? 0} · Gagal{" "}
                  {logsModal.campaign.totalGagal ?? 0} dari {logsModal.campaign.totalTarget ?? 0} target
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLogsModal(null)}
                className="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
            {logsModal.logs.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada log pengiriman.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {logsModal.logs.map((log) => (
                  <div key={log.id} className="flex items-start justify-between gap-3 py-2.5 text-[13.5px]">
                    <div>
                      <p className="font-semibold text-[#111827]">{log.pelanggan.nama}</p>
                      <p className="text-xs text-slate-500">{log.pelanggan.email}</p>
                      {log.errorPesan && (
                        <p className="mt-0.5 text-xs text-red-600">{log.errorPesan}</p>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        log.status === "TERKIRIM"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
