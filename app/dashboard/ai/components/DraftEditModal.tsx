"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { api, type AiActionDraft, type AiActionDraftSummaryRow } from "@/lib/api";
import { StateBanner } from "@/components/feedback/StateBanner";
import { Button } from "./Button";
import { Icon } from "./Icon";

type TransactionTypeOption = {
  id: number;
  kode?: string;
  namaTransaksi: string;
  arah?: string;
};

type DraftEditModalProps = {
  draft: AiActionDraft;
  saving?: boolean;
  onClose: () => void;
  onApply: (updatedDraft: AiActionDraft) => void;
  onApplyAndConfirm: (updatedDraft: AiActionDraft) => Promise<void>;
  onFallbackChat: (draft: AiActionDraft) => void;
};

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function readString(payload: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const val = payload[key];
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return "";
}

function readNumber(payload: Record<string, unknown>, ...keys: string[]): number {
  for (const key of keys) {
    const val = payload[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim() !== "") {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return 0;
}

const INPUT_CLASS =
  "w-full rounded-xl border border-line bg-field px-3.5 py-2.5 text-[13.5px] font-medium text-ink outline-none transition-all placeholder:text-faint focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15";

const SATUAN_PRESETS = ["pcs", "pack", "box", "porsi", "botol", "kg", "gram"];
const KAS_OPTIONS = ["TUNAI", "QRIS", "TRANSFER"];

export function DraftEditModal({
  draft,
  saving = false,
  onClose,
  onApply,
  onApplyAndConfirm,
  onFallbackChat,
}: DraftEditModalProps) {
  const isProductDraft =
    draft.type === "CREATE_PRODUCT" || draft.endpoint === "/api/v1/products";
  const payload = (draft.payload ?? {}) as Record<string, unknown>;
  const missingSet = new Set(draft.missingFields.map((f) => f.toLowerCase()));

  // Product fields
  const [namaBarang, setNamaBarang] = useState(() =>
    readString(payload, "nama_barang", "namaBarang")
  );
  const [kodeProduk, setKodeProduk] = useState(
    () => readString(payload, "kode", "kode_produk") || `PRD${String(Date.now()).slice(-6)}`
  );
  const [hargaDefault, setHargaDefault] = useState(() => {
    const num = readNumber(payload, "harga_default", "hargaDefault");
    return num > 0 ? String(num) : "";
  });
  const [satuan, setSatuan] = useState(() => readString(payload, "satuan") || "pcs");
  const [varian, setVarian] = useState(() => readString(payload, "varian"));
  const [deskripsi, setDeskripsi] = useState(() => readString(payload, "deskripsi"));

  // Transaction / Order fields
  const [tanggal, setTanggal] = useState(() => {
    const raw = readString(payload, "tanggal");
    return raw ? raw.slice(0, 10) : todayIso();
  });
  const [jenisTransaksiId, setJenisTransaksiId] = useState(() => {
    const id = readNumber(payload, "jenis_transaksi_id", "jenisTransaksiId");
    return id > 0 ? String(id) : "";
  });
  const [detail, setDetail] = useState(() => readString(payload, "detail"));
  const [nominal, setNominal] = useState(() => {
    const num = readNumber(payload, "nominal", "total");
    return num > 0 ? String(num) : "";
  });
  const [jenisKas, setJenisKas] = useState(() => {
    const kas = readString(payload, "jenisKas", "jenis_kas").toUpperCase();
    return KAS_OPTIONS.includes(kas) ? kas : "TUNAI";
  });
  const [debit, setDebit] = useState(() => readString(payload, "debit"));
  const [kredit, setKredit] = useState(() => readString(payload, "kredit"));

  const [jenisList, setJenisList] = useState<TransactionTypeOption[]>([]);
  const [loadingJenis, setLoadingJenis] = useState(!isProductDraft);
  const [formError, setFormError] = useState("");
  const [submittingNow, setSubmittingNow] = useState(false);

  const busy = saving || submittingNow;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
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
  }, [busy, onClose]);

  useEffect(() => {
    if (isProductDraft) return;
    let active = true;
    setLoadingJenis(true);
    api.transactionTypes
      .getAll()
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res.data) ? (res.data as TransactionTypeOption[]) : [];
        setJenisList(rows);
      })
      .catch(() => {
        if (!active) return;
        setJenisList([]);
      })
      .finally(() => {
        if (active) setLoadingJenis(false);
      });
    return () => {
      active = false;
    };
  }, [isProductDraft]);

  function buildUpdatedDraft(): AiActionDraft | null {
    setFormError("");

    if (isProductDraft) {
      const cleanNama = namaBarang.trim();
      const cleanKode = kodeProduk.trim() || `PRD${String(Date.now()).slice(-6)}`;
      const parsedHarga = Number(hargaDefault);
      const cleanSatuan = satuan.trim() || "pcs";
      const cleanVarian = varian.trim() || null;
      const cleanDeskripsi = deskripsi.trim() || null;

      if (!cleanNama) {
        setFormError("Nama barang wajib diisi.");
        return null;
      }
      if (!Number.isFinite(parsedHarga) || parsedHarga <= 0) {
        setFormError("Harga default wajib lebih dari Rp 0.");
        return null;
      }

      const summaryRows: AiActionDraftSummaryRow[] = [
        { label: "Nama Barang", value: cleanNama },
        { label: "Kode Produk", value: cleanKode },
        { label: "Harga Default", value: formatRupiah(parsedHarga) },
        { label: "Satuan", value: cleanSatuan },
      ];
      if (cleanVarian) {
        summaryRows.push({ label: "Varian", value: cleanVarian });
      }
      if (cleanDeskripsi) {
        summaryRows.push({ label: "Deskripsi", value: cleanDeskripsi });
      }

      return {
        ...draft,
        title: `Draft Produk: ${cleanNama}`,
        summaryRows,
        total: formatRupiah(parsedHarga),
        totalAmount: parsedHarga,
        items: [
          {
            produkId: null,
            nama: cleanNama,
            jumlah: 1,
            satuan: cleanSatuan,
            hargaSatuan: parsedHarga,
            subtotal: parsedHarga,
            metode: "CASH",
          },
        ],
        payload: {
          ...payload,
          kode: cleanKode,
          nama_barang: cleanNama,
          namaBarang: cleanNama,
          harga_default: parsedHarga,
          hargaDefault: parsedHarga,
          satuan: cleanSatuan,
          varian: cleanVarian,
          deskripsi: cleanDeskripsi,
        },
        isReadyToConfirm: true,
        missingFields: [],
      };
    }

    // Transaction / Order draft
    const cleanTanggal = tanggal.trim();
    const parsedJenisId = Number(jenisTransaksiId);
    const parsedNominal = Number(nominal);
    const cleanDetail = detail.trim();
    const cleanKas = jenisKas.trim().toUpperCase() || "TUNAI";
    const cleanDebit = debit.trim() || null;
    const cleanKredit = kredit.trim() || null;

    if (!cleanTanggal) {
      setFormError("Tanggal transaksi wajib diisi.");
      return null;
    }
    if (!Number.isInteger(parsedJenisId) || parsedJenisId <= 0) {
      setFormError("Jenis transaksi wajib dipilih.");
      return null;
    }
    if (!Number.isFinite(parsedNominal) || parsedNominal <= 0) {
      setFormError("Nominal transaksi wajib lebih dari Rp 0.");
      return null;
    }

    const pickedJenis = jenisList.find((j) => j.id === parsedJenisId);
    const namaTransaksi =
      pickedJenis?.namaTransaksi || readString(payload, "nama_transaksi") || "Transaksi";
    const arah = pickedJenis?.arah || readString(payload, "arah") || "PEMASUKAN";

    const summaryRows: AiActionDraftSummaryRow[] = [
      { label: "Tanggal", value: cleanTanggal },
      { label: "Jenis Transaksi", value: `${namaTransaksi} (${arah})` },
      { label: "Keterangan", value: cleanDetail || namaTransaksi },
      { label: "Metode / Kas", value: cleanKas },
    ];
    if (cleanDebit) summaryRows.push({ label: "Debit", value: cleanDebit });
    if (cleanKredit) summaryRows.push({ label: "Kredit", value: cleanKredit });

    return {
      ...draft,
      title: `Draft ${namaTransaksi}`,
      summaryRows,
      total: formatRupiah(parsedNominal),
      totalAmount: parsedNominal,
      payload: {
        ...payload,
        tanggal: cleanTanggal,
        jenis_transaksi_id: parsedJenisId,
        jenisTransaksiId: parsedJenisId,
        nama_transaksi: namaTransaksi,
        arah,
        detail: cleanDetail || namaTransaksi,
        jenisKas: cleanKas,
        jenis_kas: cleanKas,
        nominal: parsedNominal,
        debit: cleanDebit,
        kredit: cleanKredit,
        sumber_input: "AI",
        sumberInput: "AI",
      },
      isReadyToConfirm: true,
      missingFields: [],
    };
  }

  function handleApplyOnly(event: React.FormEvent) {
    event.preventDefault();
    const updated = buildUpdatedDraft();
    if (!updated) return;
    onApply(updated);
    onClose();
  }

  async function handleSaveNow() {
    const updated = buildUpdatedDraft();
    if (!updated) return;
    setSubmittingNow(true);
    try {
      await onApplyAndConfirm(updated);
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan draf. Periksa kembali isian Anda."
      );
    } finally {
      setSubmittingNow(false);
    }
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-navy/35 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-draft-edit-title"
        className="flex max-h-[90vh] w-full max-w-[540px] flex-col overflow-hidden rounded-[24px] bg-white shadow-pop ring-1 ring-line-soft"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line-soft px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-brand">
              <Icon name="doc" size={19} stroke={2.1} />
            </span>
            <div>
              <h2
                id="ai-draft-edit-title"
                className="text-[17px] font-bold tracking-[-.02em] text-ink"
              >
                {isProductDraft ? "Lengkapi Draf Produk" : "Lengkapi Draf Transaksi"}
              </h2>
              <p className="text-[12.5px] text-body">
                Isi atau koreksi data langsung di sini tanpa perlu mengetik ulang di chat.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!busy) onClose();
            }}
            aria-label="Tutup modal"
            className="flex size-8 items-center justify-center rounded-lg text-faint transition-colors hover:bg-field hover:text-ink"
          >
            <Icon name="close" size={18} stroke={2.1} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleApplyOnly} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            {draft.missingFields.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-[12.5px] text-amber-900">
                <span className="font-bold">Belum terisi dari chat:</span>{" "}
                {draft.missingFields.join(", ")}
              </div>
            )}

            {isProductDraft ? (
              <>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[12.5px] font-bold text-ink">
                      Nama Barang <span className="text-red-500">*</span>
                    </label>
                    {missingSet.has("nama_barang") && !namaBarang.trim() && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                        Perlu diisi
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    autoFocus
                    placeholder="Contoh: Dimsum Ayam Original 10 pcs"
                    value={namaBarang}
                    onChange={(e) => setNamaBarang(e.target.value)}
                    className={INPUT_CLASS}
                    disabled={busy}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[12.5px] font-bold text-ink">
                        Harga Jual Default (Rp) <span className="text-red-500">*</span>
                      </label>
                      {missingSet.has("harga_default") && Number(hargaDefault) <= 0 && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                          Perlu diisi
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      min={1}
                      step="100"
                      placeholder="Contoh: 25000"
                      value={hargaDefault}
                      onChange={(e) => setHargaDefault(e.target.value)}
                      className={INPUT_CLASS}
                      disabled={busy}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[12.5px] font-bold text-ink">Satuan</label>
                    <input
                      type="text"
                      list="soju-satuan-presets"
                      placeholder="pcs / pack / box"
                      value={satuan}
                      onChange={(e) => setSatuan(e.target.value)}
                      className={INPUT_CLASS}
                      disabled={busy}
                    />
                    <datalist id="soju-satuan-presets">
                      {SATUAN_PRESETS.map((opt) => (
                        <option key={opt} value={opt} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[12.5px] font-bold text-ink">Kode Produk</label>
                    <input
                      type="text"
                      placeholder="PRD766660"
                      value={kodeProduk}
                      onChange={(e) => setKodeProduk(e.target.value)}
                      className={INPUT_CLASS}
                      disabled={busy}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[12.5px] font-bold text-ink">
                      Varian <span className="font-normal text-faint">(opsional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Original, Pedas, Keju"
                      value={varian}
                      onChange={(e) => setVarian(e.target.value)}
                      className={INPUT_CLASS}
                      disabled={busy}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[12.5px] font-bold text-ink">
                    Deskripsi <span className="font-normal text-faint">(opsional)</span>
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Keterangan singkat produk untuk katalog storefront..."
                    value={deskripsi}
                    onChange={(e) => setDeskripsi(e.target.value)}
                    className={INPUT_CLASS + " resize-none"}
                    disabled={busy}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[12.5px] font-bold text-ink">
                      Tanggal <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={tanggal}
                      onChange={(e) => setTanggal(e.target.value)}
                      className={INPUT_CLASS}
                      disabled={busy}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[12.5px] font-bold text-ink">
                        Nominal (Rp) <span className="text-red-500">*</span>
                      </label>
                      {missingSet.has("nominal") && Number(nominal) <= 0 && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                          Perlu diisi
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      min={1}
                      step="100"
                      placeholder="Contoh: 150000"
                      value={nominal}
                      onChange={(e) => setNominal(e.target.value)}
                      className={INPUT_CLASS}
                      disabled={busy}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[12.5px] font-bold text-ink">
                      Jenis Transaksi <span className="text-red-500">*</span>
                    </label>
                    {missingSet.has("jenis_transaksi_id") && !jenisTransaksiId && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                        Perlu dipilih
                      </span>
                    )}
                  </div>
                  <select
                    value={jenisTransaksiId}
                    onChange={(e) => setJenisTransaksiId(e.target.value)}
                    className={INPUT_CLASS}
                    disabled={busy || loadingJenis}
                  >
                    <option value="">
                      {loadingJenis ? "Memuat jenis transaksi..." : "— Pilih Jenis Transaksi —"}
                    </option>
                    {jenisList.map((j) => (
                      <option key={j.id} value={String(j.id)}>
                        {j.namaTransaksi}
                        {j.arah ? ` (${j.arah})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[12.5px] font-bold text-ink">Keterangan / Detail</label>
                  <input
                    type="text"
                    placeholder="Contoh: Penjualan dimsum 5 pack via QRIS"
                    value={detail}
                    onChange={(e) => setDetail(e.target.value)}
                    className={INPUT_CLASS}
                    disabled={busy}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[12.5px] font-bold text-ink">Metode / Jenis Kas</label>
                  <select
                    value={jenisKas}
                    onChange={(e) => setJenisKas(e.target.value)}
                    className={INPUT_CLASS}
                    disabled={busy}
                  >
                    {KAS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[12.5px] font-bold text-ink">
                      Debit <span className="font-normal text-faint">(opsional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Kas Tunai"
                      value={debit}
                      onChange={(e) => setDebit(e.target.value)}
                      className={INPUT_CLASS}
                      disabled={busy}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[12.5px] font-bold text-ink">
                      Kredit <span className="font-normal text-faint">(opsional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Pendapatan"
                      value={kredit}
                      onChange={(e) => setKredit(e.target.value)}
                      className={INPUT_CLASS}
                      disabled={busy}
                    />
                  </div>
                </div>
              </>
            )}

            {formError && (
              <StateBanner title="Periksa isian draf" code="ERR-A204">
                {formError}
              </StateBanner>
            )}
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft bg-cream px-6 py-3.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                onClose();
                onFallbackChat(draft);
              }}
              className="text-[12px] font-semibold text-body underline-offset-2 transition-colors hover:text-brand hover:underline disabled:opacity-50"
            >
              Koreksi lewat chat
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" disabled={busy} onClick={onClose}>
                Batal
              </Button>
              <Button variant="secondary" size="sm" type="submit" disabled={busy}>
                Terapkan ke Draf
              </Button>
              <Button
                size="sm"
                icon="check"
                disabled={busy}
                onClick={() => void handleSaveNow()}
              >
                {busy
                  ? "Menyimpan..."
                  : isProductDraft
                    ? "Simpan Produk"
                    : "Simpan Transaksi"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
