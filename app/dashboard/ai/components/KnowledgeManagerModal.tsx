"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  api,
  type AiDocumentListItem,
  type AiSystemStatus,
  type AiTonePreset,
} from "@/lib/api";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { useToast } from "@/components/feedback/ToastProvider";
import { Button } from "./Button";
import { Icon } from "./Icon";

type KnowledgeManagerModalProps = {
  aiStatus: AiSystemStatus | null;
  isReindexing: boolean;
  onClose: () => void;
  onReindex: () => Promise<void>;
  onOpenUploadModal: () => void;
  onChanged: () => Promise<void>;
};

const TONE_OPTIONS: { value: AiTonePreset; label: string; desc: string }[] = [
  {
    value: "ramah_profesional",
    label: "Ramah & Profesional",
    desc: "Hangat, informatif, cocok untuk pendampingan operasional harian SOJU.",
  },
  {
    value: "ringkas",
    label: "Ringkas (To-The-Point)",
    desc: "Jawaban super padat dengan poin dan angka utama tanpa basa-basi.",
  },
  {
    value: "formal",
    label: "Formal Manajerial",
    desc: "Gaya bahasa resmi seperti laporan evaluasi dan audit bisnis.",
  },
];

const SOURCE_BADGE: Record<string, string> = {
  SOP: "bg-[#eef4ff] text-brand",
  FAQ: "bg-[#ecfdf5] text-[#047857]",
  MANUAL: "bg-[#fffbeb] text-[#b45309]",
  PRODUK: "bg-[#f3e8ff] text-[#7e22ce]",
  CMS: "bg-[#f1f5f9] text-[#475569]",
};

export function KnowledgeManagerModal({
  aiStatus,
  isReindexing,
  onClose,
  onReindex,
  onOpenUploadModal,
  onChanged,
}: KnowledgeManagerModalProps) {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<"knowledge" | "persona">("knowledge");

  const [documents, setDocuments] = useState<AiDocumentListItem[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [docsError, setDocsError] = useState("");

  const [tone, setTone] = useState<AiTonePreset>("ramah_profesional");
  const [customInstructions, setCustomInstructions] = useState("");
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configError, setConfigError] = useState("");

  const loadDocuments = useCallback(async () => {
    setLoadingDocs(true);
    setDocsError("");
    try {
      const res = await api.ai.getDocuments();
      setDocuments(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setDocsError(
        err instanceof Error ? err.message : "Gagal memuat daftar dokumen pengetahuan AI."
      );
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  const loadConfig = useCallback(async () => {
    setLoadingConfig(true);
    setConfigError("");
    try {
      const res = await api.ai.getConfig();
      if (res.data) {
        setTone(res.data.tone);
        setCustomInstructions(res.data.customInstructions ?? "");
      }
    } catch (err) {
      setConfigError(
        err instanceof Error ? err.message : "Gagal memuat konfigurasi persona AI."
      );
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
    void loadConfig();
  }, [loadDocuments, loadConfig]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !savingConfig && deletingId === null) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose, savingConfig, deletingId]);

  const handleDeleteDoc = async (doc: AiDocumentListItem) => {
    if (deletingId !== null) return;
    setDeletingId(doc.id);
    setDocsError("");
    try {
      await api.ai.deleteDocument(doc.id);
      toast.success("Dokumen dihapus", {
        description: `"${doc.title}" telah dihapus dari basis pengetahuan SOJU AI.`,
      });
      await loadDocuments();
      await onChanged();
    } catch (err) {
      setDocsError(err instanceof Error ? err.message : "Gagal menghapus dokumen.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveConfig = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingConfig) return;
    setSavingConfig(true);
    setConfigError("");
    try {
      await api.ai.updateConfig({
        tone,
        customInstructions: customInstructions.trim(),
      });
      toast.success("Persona SOJU AI diperbarui", {
        description: "Gaya bahasa baru langsung aktif pada percakapan berikutnya.",
      });
      await onChanged();
    } catch (err) {
      setConfigError(
        err instanceof Error ? err.message : "Gagal menyimpan konfigurasi persona AI."
      );
    } finally {
      setSavingConfig(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-navy/35 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!savingConfig && deletingId === null) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-knowledge-manager-title"
        className="flex max-h-[88dvh] w-full max-w-[700px] flex-col overflow-hidden rounded-[24px] bg-white shadow-pop ring-1 ring-line-soft"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line-soft px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#eef4ff] text-brand">
              <Icon name="settings" size={19} stroke={2.1} />
            </span>
            <div>
              <h2
                id="ai-knowledge-manager-title"
                className="text-[18px] font-bold tracking-[-.02em] text-ink"
              >
                Kelola Pengetahuan &amp; Persona SOJU AI
              </h2>
              <p className="text-[12.5px] text-body">
                {aiStatus
                  ? `${aiStatus.documentsCount} dokumen panduan & katalog SOJU aktif terhubung`
                  : "Atur dokumen panduan operasional dan gaya bahasa Asisten SOJU."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal kelola AI"
            className="flex size-8 items-center justify-center rounded-xl text-faint transition hover:bg-app hover:text-ink"
          >
            <Icon name="close" size={16} stroke={2.2} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-line-soft bg-app/50 px-6 py-2.5">
          <div className="flex gap-1.5 rounded-xl bg-white p-1 ring-1 ring-line-soft">
            <button
              type="button"
              onClick={() => setActiveTab("knowledge")}
              className={`rounded-lg px-3 py-1.5 text-[12.5px] font-bold transition ${
                activeTab === "knowledge"
                  ? "bg-brand text-white"
                  : "text-body hover:text-ink"
              }`}
            >
              Basis Pengetahuan ({documents.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("persona")}
              className={`rounded-lg px-3 py-1.5 text-[12.5px] font-bold transition ${
                activeTab === "persona"
                  ? "bg-brand text-white"
                  : "text-body hover:text-ink"
              }`}
            >
              Persona &amp; Instruksi SOJU
            </button>
          </div>

          {activeTab === "knowledge" && (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                icon="refresh"
                disabled={isReindexing}
                onClick={() => void onReindex().then(loadDocuments)}
              >
                {isReindexing ? "Menyegarkan..." : "Segarkan Pengetahuan"}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon="upload"
                onClick={() => {
                  onClose();
                  onOpenUploadModal();
                }}
              >
                Tambah Dokumen
              </Button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {activeTab === "knowledge" ? (
            <div className="space-y-3.5">
              {aiStatus?.needsReindex && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[12.5px] text-[#92400e]">
                  <div>
                    <p className="font-bold">Pengetahuan Asisten Perlu Disegarkan</p>
                    <p>
                      Klik Segarkan Sekarang agar dokumen SOP dan katalog terbaru langsung terbaca oleh Asisten SOJU.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    icon="refresh"
                    disabled={isReindexing}
                    onClick={() => void onReindex().then(loadDocuments)}
                  >
                    {isReindexing ? "Menyegarkan..." : "Segarkan Sekarang"}
                  </Button>
                </div>
              )}

              {docsError && (
                <FormErrorCard
                  title="Gagal memuat dokumen"
                  message={docsError}
                  onDismiss={() => setDocsError("")}
                />
              )}

              {loadingDocs ? (
                <div className="space-y-2.5">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-20 animate-pulse rounded-2xl bg-app" />
                  ))}
                </div>
              ) : documents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line p-8 text-center text-[13px] text-body">
                  Belum ada dokumen panduan tersimpan. Klik <strong>Tambah Dokumen</strong> atau{" "}
                  <strong>Segarkan Pengetahuan</strong>.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {documents.map((doc) => {
                    const isAutoSynced = doc.sourceType === "PRODUK" || doc.sourceType === "CMS";
                    const badgeClass = SOURCE_BADGE[doc.sourceType] ?? "bg-app text-body";
                    return (
                      <div
                        key={doc.id}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-line-soft bg-white p-3.5 transition hover:border-line"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10.5px] font-extrabold ${badgeClass}`}
                            >
                              {doc.sourceType}
                            </span>
                            <span className="rounded-md bg-app px-2 py-0.5 text-[10.5px] font-bold text-body">
                              {doc.roleScope === "SUPER_ADMIN" ? "Super Admin" : "Semua Admin"}
                            </span>
                          </div>
                          <p className="truncate text-[14px] font-bold text-ink">{doc.title}</p>
                          <p className="line-clamp-2 text-[12px] leading-relaxed text-body">
                            {doc.contentPreview}
                          </p>
                        </div>

                        {!isAutoSynced && (
                          <button
                            type="button"
                            disabled={deletingId === doc.id}
                            onClick={() => void handleDeleteDoc(doc)}
                            title="Hapus dokumen manual"
                            className="flex size-8 shrink-0 items-center justify-center rounded-xl text-bad/80 transition hover:bg-[#fef2f2] hover:text-bad disabled:opacity-50"
                          >
                            <Icon name="trash" size={16} stroke={2} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveConfig} noValidate className="space-y-4">
              {configError && (
                <FormErrorCard
                  title="Konfigurasi belum tersimpan"
                  message={configError}
                  onDismiss={() => setConfigError("")}
                />
              )}

              {loadingConfig ? (
                <div className="space-y-3">
                  <div className="h-24 animate-pulse rounded-2xl bg-app" />
                  <div className="h-32 animate-pulse rounded-2xl bg-app" />
                </div>
              ) : (
                <>
                  <div>
                    <label className="mb-2 block text-[12.5px] font-bold text-label">
                      Gaya Komunikasi Asisten SOJU AI
                    </label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {TONE_OPTIONS.map((opt) => {
                        const selected = tone === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setTone(opt.value)}
                            className={`rounded-2xl border p-3 text-left transition ${
                              selected
                                ? "border-brand bg-[#eef4ff]/70 ring-2 ring-brand/15"
                                : "border-line-soft bg-white hover:border-line"
                            }`}
                          >
                            <p className="text-[13px] font-bold text-ink">{opt.label}</p>
                            <p className="mt-1 text-[11.5px] leading-snug text-body">{opt.desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="ai-custom-instructions"
                      className="mb-1.5 block text-[12.5px] font-bold text-label"
                    >
                      Instruksi Bisnis Tambahan Khusus SOJU
                    </label>
                    <textarea
                      id="ai-custom-instructions"
                      rows={5}
                      maxLength={1200}
                      value={customInstructions}
                      onChange={(e) => setCustomInstructions(e.target.value)}
                      disabled={savingConfig}
                      placeholder="Contoh: Selalu tampilkan format rupiah dengan pemisah titik, ingatkan batas jam operasional dapur pukul 21.00 WIB, dan prioritaskan saran pengecekan stok bahan baku."
                      className="w-full rounded-xl border border-line bg-field px-3.5 py-2.5 text-[14px] leading-relaxed text-ink outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/15"
                    />
                    <p className="mt-1 text-[11.5px] text-faint">
                      Keamanan data serta kepatuhan jawaban berbasis dokumen resmi SOJU tetap dijaga otomatis oleh sistem. ({customInstructions.length}/1200 karakter)
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="outline" size="sm" onClick={onClose}>
                      Tutup
                    </Button>
                    <Button type="submit" variant="primary" size="sm" disabled={savingConfig}>
                      {savingConfig ? "Menyimpan..." : "Simpan Persona AI"}
                    </Button>
                  </div>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
