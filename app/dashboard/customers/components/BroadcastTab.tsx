"use client";

import { useEffect, useState } from "react";
import { Check, MessageCircle, Sparkles } from "@/components/ui/Icons";
import {
  api,
  type CrmCampaignChannel,
  type CrmCampaignItem,
  type CrmCampaignLogItem,
  type CrmCampaignSegment,
  type WhatsappQueueItem,
} from "@/lib/api";
import { humanizeApiError } from "@/lib/errorHumanizer";
import { useToast } from "@/components/feedback/ToastProvider";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { FieldErrorCard } from "@/components/ui/FieldErrorCard";

const SEGMENT_LABELS: Record<CrmCampaignSegment, string> = {
  SEMUA_BERIZIN: "Semua Pelanggan Berizin Promo",
  PELANGGAN_AKTIF: "Pelanggan Aktif (≤ 30 Hari)",
  PERLU_FOLLOW_UP: "Perlu Follow-Up (> 30 Hari / Belum Order)",
};

const CHANNEL_LABELS: Record<CrmCampaignChannel, string> = {
  EMAIL: "Email",
  PUSH: "Push Notifikasi",
  EMAIL_DAN_PUSH: "Email + Push Notifikasi",
  WHATSAPP: "Antrean WhatsApp 1-Klik",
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
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [logsModal, setLogsModal] = useState<{
    campaign: CrmCampaignItem;
    logs: CrmCampaignLogItem[];
  } | null>(null);
  const [waQueueModal, setWaQueueModal] = useState<{
    campaignTitle: string;
    items: WhatsappQueueItem[];
    sentIds: number[];
  } | null>(null);

  const openModal = (existing?: CrmCampaignItem, preset?: {
    judul: string;
    subjek: string;
    isi: string;
    segmen: CrmCampaignSegment;
    channel: CrmCampaignChannel;
  }) => {
    setEditing(existing ?? null);
    setJudul(existing?.judul ?? preset?.judul ?? "");
    setSubjek(existing?.subjek ?? preset?.subjek ?? "");
    setIsi(existing?.isi ?? preset?.isi ?? "");
    setSegmen(existing?.segmen ?? preset?.segmen ?? "SEMUA_BERIZIN");
    setChannel(existing?.channel ?? preset?.channel ?? "EMAIL_DAN_PUSH");
    setModalError("");
    setFieldErrors({});
    setPreviewCount(null);
    setModalOpen(true);
  };

  // Hitung estimasi target penerima otomatis saat modal terbuka atau segmen berubah
  useEffect(() => {
    if (!modalOpen) return;
    let active = true;
    setPreviewLoading(true);
    void api.customerCampaigns
      .preview(segmen)
      .then((res) => {
        if (active) setPreviewCount(res.data?.total ?? 0);
      })
      .catch(() => {
        if (active) setPreviewCount(null);
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [modalOpen, segmen]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (judul.trim().length < 2) errs.judul = "Judul kampanye wajib diisi.";
    if (subjek.trim().length < 2) errs.subjek = "Subjek/judul pesan wajib diisi.";
    if (isi.trim().length < 5) errs.isi = "Isi pesan minimal 5 karakter.";
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setModalError("");
      return;
    }

    setSaving(true);
    setModalError("");
    setFieldErrors({});
    try {
      const payload = {
        judul: judul.trim(),
        subjek: subjek.trim(),
        isi: isi.trim(),
        segmen,
        channel,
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
      setModalError(humanizeApiError(err, "Gagal menyimpan kampanye."));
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
        description: humanizeApiError(err),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleBroadcastSend = async (c: CrmCampaignItem) => {
    if (
      !window.confirm(
        `Kirim broadcast "${c.judul}" sekarang ke seluruh pelanggan yang cocok? Tindakan ini tidak dapat dibatalkan.`
      )
    ) {
      return;
    }
    setBusyId(c.id);
    try {
      const res = await api.customerCampaigns.send(c.id);
      toast.success("Broadcast selesai diproses", {
        description: res.message,
      });
      await onRefresh();
    } catch (err) {
      toast.error("Broadcast gagal dijalankan", {
        description: humanizeApiError(err),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenWaQueue = async (c: CrmCampaignItem) => {
    setBusyId(c.id);
    try {
      const res = await api.customerCampaigns.getWhatsappQueue(c.id);
      setWaQueueModal({
        campaignTitle: c.judul,
        items: res.data?.queue || [],
        sentIds: [],
      });
    } catch (err) {
      toast.error("Gagal menyiapkan antrean WhatsApp", {
        description: humanizeApiError(err),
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
      toast.error("Gagal memuat laporan kirim", {
        description: humanizeApiError(err),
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
        description: humanizeApiError(err),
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
            Broadcast Promo (Email, Push Notifikasi &amp; Antrean WhatsApp)
          </p>
          <p className="mt-0.5 text-[13px] text-slate-600">
            Hanya menjangkau pelanggan yang mengizinkan promo serta menyertakan opsi 1-klik <strong>Berhenti Berlangganan</strong>.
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

      {/* Template Cepat 1-Klik */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1565F5]">
          <Sparkles className="h-3.5 w-3.5" />
          Template Cepat:
        </span>
        <button
          type="button"
          onClick={() =>
            openModal(undefined, {
              judul: "Promo Akhir Pekan SOJU",
              subjek: "Halo {{nama}}, ada promo spesial akhir pekan dari SOJU!",
              isi: "Hai {{nama}}! Akhir pekan ini menu favorit {{menu_favorit}} sedang ada penawaran menarik di SOJU FnB. Yuk pesan langsung lewat katalog kami!",
              segmen: "SEMUA_BERIZIN",
              channel: "EMAIL_DAN_PUSH",
            })
          }
          className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-blue-100"
        >
          Promo Akhir Pekan
        </button>
        <button
          type="button"
          onClick={() =>
            openModal(undefined, {
              judul: "Sapa Pelanggan Follow-Up via WA",
              subjek: "Kangen pesanan {{menu_favorit}} dari SOJU?",
              isi: "Halo Kak {{nama}}, salam hangat dari SOJU FnB! Sudah beberapa waktu belum pesan {{menu_favorit}} lagi nih. Hari ini kami siap antar gratis ke rumah kakak!",
              segmen: "PERLU_FOLLOW_UP",
              channel: "WHATSAPP",
            })
          }
          className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
        >
          Antrean WA Follow-Up
        </button>
      </div>

      {campaigns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-[16px] font-bold text-[#111827]">Belum ada kampanye broadcast</p>
          <p className="mt-1 text-[14px] text-slate-500">
            Buat kampanye promo baru atau gunakan template cepat di atas.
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
                      {CHANNEL_LABELS[ch] || ch}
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
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => void handleOpenWaQueue(c)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-[12.5px] font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Antrean WA
                  </button>

                  {ch !== "WHATSAPP" && (
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => void handleTestSend(c)}
                      className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-[12.5px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Uji Coba Email
                    </button>
                  )}

                  {isDraft ? (
                    <>
                      {ch !== "WHATSAPP" && (
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() => void handleBroadcastSend(c)}
                          className="min-h-10 rounded-xl bg-[#1565F5] px-3.5 text-[12.5px] font-bold text-white hover:bg-[#0B57D0] disabled:opacity-50"
                        >
                          {busyId === c.id ? "Mengirim…" : "Kirim Broadcast"}
                        </button>
                      )}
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
                      Laporan Kirim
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

            <FormErrorCard
              title="Broadcast belum dapat disimpan"
              message={modalError}
              onDismiss={() => setModalError("")}
              className="mb-4"
            />

            <form onSubmit={handleSave} noValidate className="space-y-3.5">
              <div>
                <label className="block text-[13px] font-semibold text-slate-700">
                  Judul Kampanye (Internal)
                </label>
                <input
                  value={judul}
                  onChange={(e) => {
                    setJudul(e.target.value);
                    setFieldErrors((p) => ({ ...p, judul: "" }));
                  }}
                  placeholder="Mis. Promo Gajian Dimsum Desember"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-[14px]"
                />
                <FieldErrorCard message={fieldErrors.judul} />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-[13px] font-semibold text-slate-700">
                  Saluran Pengiriman
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as CrmCampaignChannel)}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-[14px]"
                  >
                    <option value="EMAIL_DAN_PUSH">Email + Push Notifikasi</option>
                    <option value="EMAIL">Email Saja</option>
                    <option value="PUSH">Push Notifikasi Saja</option>
                    <option value="WHATSAPP">Antrean WhatsApp 1-Klik</option>
                  </select>
                </label>

                <label className="block text-[13px] font-semibold text-slate-700">
                  Target Pelanggan
                  <select
                    value={segmen}
                    onChange={(e) => setSegmen(e.target.value as CrmCampaignSegment)}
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

              {/* Estimasi Otomatis */}
              <div className="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs font-semibold text-[#1E3A8A]">
                <span>Estimasi target penerima otomatis:</span>
                <span className="text-sm font-extrabold tabular-nums">
                  {previewLoading
                    ? "Menghitung…"
                    : previewCount !== null
                      ? `${previewCount} pelanggan`
                      : "—"}
                </span>
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-slate-700">
                  Subjek / Judul Pesan
                </label>
                <input
                  value={subjek}
                  onChange={(e) => {
                    setSubjek(e.target.value);
                    setFieldErrors((p) => ({ ...p, subjek: "" }));
                  }}
                  placeholder="Halo {{nama}}, promo spesial {{menu_favorit}} menantimu!"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-[14px]"
                />
                <FieldErrorCard message={fieldErrors.subjek} />
              </div>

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
                  rows={4}
                  value={isi}
                  onChange={(e) => {
                    setIsi(e.target.value);
                    setFieldErrors((p) => ({ ...p, isi: "" }));
                  }}
                  placeholder="Hai {{nama}}, yuk pesan lagi {{menu_favorit}} di SOJU!"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-[14px]"
                />
                <FieldErrorCard message={fieldErrors.isi} />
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

      {/* Modal Antrean Kirim WhatsApp 1-Klik */}
      {waQueueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="max-h-[85vh] w-full max-w-[620px] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-[18px] font-bold text-[#111827]">
                  Antrean WhatsApp: {waQueueModal.campaignTitle}
                </h2>
                <p className="text-xs text-slate-500">
                  {waQueueModal.sentIds.length} dari {waQueueModal.items.length} pelanggan sudah dibuka di WhatsApp
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWaQueueModal(null)}
                className="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
            {waQueueModal.items.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Belum ada pelanggan pada segmen ini yang memiliki nomor WhatsApp aktif.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {waQueueModal.items.map((item) => {
                  const done = waQueueModal.sentIds.includes(item.pelangganId);
                  return (
                    <div
                      key={item.pelangganId}
                      className="flex items-start justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#111827]">{item.nama}</p>
                        <p className="text-xs text-slate-500">{item.noTelepon}</p>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">{item.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          window.open(item.waUrl, "_blank", "noopener,noreferrer");
                          setWaQueueModal((prev) =>
                            prev && !prev.sentIds.includes(item.pelangganId)
                              ? { ...prev, sentIds: [...prev.sentIds, item.pelangganId] }
                              : prev
                          );
                        }}
                        className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition ${
                          done
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "bg-emerald-600 text-white hover:bg-emerald-700"
                        }`}
                      >
                        {done ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Terkirim
                          </>
                        ) : (
                          <>
                            <MessageCircle className="h-3.5 w-3.5" />
                            Kirim WA
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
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
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-3 py-2.5 text-[13.5px]"
                  >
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
