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

const FIELD_LABELS: Record<string, string> = {
  nama_barang: "Nama Barang",
  namabarang: "Nama Barang",
  harga_default: "Harga Jual Default",
  hargadefault: "Harga Jual Default",
  kode: "Kode Produk",
  satuan: "Satuan",
  nominal: "Nominal",
  tanggal: "Tanggal",
  jenis_transaksi_id: "Jenis Transaksi",
  jenistransaksiid: "Jenis Transaksi",
  detail: "Keterangan",
  jenis_kas: "Metode / Kas",
  jeniskas: "Metode / Kas",
};

export function humanizeMissingField(field: string): string {
  const key = field.trim().toLowerCase();
  return FIELD_LABELS[key] || field.replace(/_/g, " ");
}

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

function formatThousandInput(rawDigits: string): string {
  const digits = rawDigits.replace(/\D/g, "");
  if (!digits) return "";
  const normalized = digits.replace(/^0+(?=\d)/, "");
  return Number(normalized).toLocaleString("id-ID");
}

function parseThousandInput(formatted: string): number {
  const digits = formatted.replace(/\D/g, "");
  if (!digits) return 0;
  const num = Number(digits);
  return Number.isFinite(num) ? num : 0;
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

const CHEVRON_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23737687' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`;

const BASE_FIELD =
  "w-full rounded-input border border-line/70 bg-field px-3.5 text-[14px] font-medium text-ink placeholder:font-normal placeholder:text-faint transition focus:border-brand focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand/15 disabled:cursor-not-allowed disabled:opacity-60";

const INPUT_CLASS = `${BASE_FIELD} h-11`;
const SELECT_CLASS = `${BASE_FIELD} h-11 appearance-none bg-[length:16px_16px] bg-[right_14px_center] bg-no-repeat pr-10 cursor-pointer`;
const TEXTAREA_CLASS = `${BASE_FIELD} min-h-[88px] resize-none py-3`;

const SATUAN_PRESETS = ["pcs", "pack", "box", "porsi", "botol", "kg", "gram"] as const;
const KAS_OPTIONS = [
  { value: "TUNAI", label: "Tunai (Kas)" },
  { value: "QRIS", label: "QRIS / Midtrans" },
  { value: "TRANSFER", label: "Transfer Bank" },
] as const;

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

  const initialSatuan = readString(payload, "satuan") || "pcs";
  const isPresetSatuan = (SATUAN_PRESETS as readonly string[]).includes(
    initialSatuan.toLowerCase()
  );

  // Product fields
  const [namaBarang, setNamaBarang] = useState(() =>
    readString(payload, "nama_barang", "namaBarang")
  );
  const [kodeProduk, setKodeProduk] = useState(
    () => readString(payload, "kode", "kode_produk") || `PRD${String(Date.now()).slice(-6)}`
  );
  const [hargaFormatted, setHargaFormatted] = useState(() => {
    const num = readNumber(payload, "harga_default", "hargaDefault");
    return num > 0 ? formatThousandInput(String(Math.round(num))) : "";
  });
  const [satuanSelect, setSatuanSelect] = useState<string>(
    isPresetSatuan ? initialSatuan.toLowerCase() : "__custom__"
  );
  const [customSatuan, setCustomSatuan] = useState<string>(
    isPresetSatuan ? "" : initialSatuan
  );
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
  const [nominalFormatted, setNominalFormatted] = useState(() => {
    const num = readNumber(payload, "nominal", "total");
    return num > 0 ? formatThousandInput(String(Math.round(num))) : "";
  });
  const [jenisKas, setJenisKas] = useState(() => {
    const kas = readString(payload, "jenisKas", "jenis_kas").toUpperCase();
    return KAS_OPTIONS.some((o) => o.value === kas) ? kas : "TUNAI";
  });
  const [debit, setDebit] = useState(() => readString(payload, "debit"));
  const [kredit, setKredit] = useState(() => readString(payload, "kredit"));

  const [jenisList, setJenisList] = useState<TransactionTypeOption[]>([]);
  const [loadingJenis, setLoadingJenis] = useState(!isProductDraft);
  const [formError, setFormError] = useState("");
  const [submittingNow, setSubmittingNow] = useState(false);

  const busy = saving || submittingNow;
  const parsedHarga = parseThousandInput(hargaFormatted);
  const parsedNominal = parseThousandInput(nominalFormatted);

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
      const finalSatuan =
        satuanSelect === "__custom__" ? customSatuan.trim() || "pcs" : satuanSelect;
      const cleanVarian = varian.trim() || null;
      const cleanDeskripsi = deskripsi.trim() || null;

      if (!cleanNama) {
        setFormError("Nama barang wajib diisi.");
        return null;
      }
      if (parsedHarga <= 0) {
        setFormError("Harga jual default wajib lebih dari Rp 0.");
        return null;
      }

      const summaryRows: AiActionDraftSummaryRow[] = [
        { label: "Nama Barang", value: cleanNama },
        { label: "Kode Produk", value: cleanKode },
        { label: "Harga Default", value: formatRupiah(parsedHarga) },
        { label: "Satuan", value: finalSatuan },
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
            satuan: finalSatuan,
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
          satuan: finalSatuan,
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
    if (parsedNominal <= 0) {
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
                {draft.missingFields.map(humanizeMissingField).join(", ")}
              </div>
            )}

            {isProductDraft ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[13px] font-bold text-ink">
                      Nama Barang <span className="text-bad">*</span>
                    </label>
                    {missingSet.has("nama_barang") && !namaBarang.trim() && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800">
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

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[13px] font-bold text-ink">
                        Harga Jual Default <span className="text-bad">*</span>
                      </label>
                      {missingSet.has("harga_default") && parsedHarga <= 0 && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                          Perlu diisi
                        </span>
                      )}
                    </div>
                    <div className="flex h-11 items-center gap-2 rounded-input border border-line/70 bg-field pl-1.5 pr-3.5 transition focus-within:border-brand focus-within:bg-white focus-within:ring-4 focus-within:ring-brand/15">
                      <span className="flex h-8 shrink-0 items-center rounded-lg bg-[#e8f0ff] px-2.5 text-[12px] font-extrabold text-navy">
                        Rp
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="25.000"
                        value={hargaFormatted}
                        onChange={(e) => setHargaFormatted(formatThousandInput(e.target.value))}
                        className="tabular w-full bg-transparent text-right text-[15px] font-bold text-ink outline-none placeholder:font-normal placeholder:text-faint"
                        disabled={busy}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[13px] font-bold text-ink">Satuan</label>
                    <select
                      value={satuanSelect}
                      onChange={(e) => setSatuanSelect(e.target.value)}
                      className={SELECT_CLASS}
                      style={{ backgroundImage: CHEVRON_BG }}
                      disabled={busy}
                    >
                      {SATUAN_PRESETS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                      <option value="__custom__">Lainnya (ketik sendiri)</option>
                    </select>
                  </div>
                </div>

                {satuanSelect === "__custom__" && (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[13px] font-bold text-ink">Nama Satuan Kustom</label>
                    <input
                      type="text"
                      placeholder="Contoh: loyang, cup, bungkus"
                      value={customSatuan}
                      onChange={(e) => setCustomSatuan(e.target.value)}
                      className={INPUT_CLASS}
                      disabled={busy}
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[13px] font-bold text-ink">Kode Produk</label>
                    <input
                      type="text"
                      placeholder="PRD766660"
                      value={kodeProduk}
                      onChange={(e) => setKodeProduk(e.target.value)}
                      className={INPUT_CLASS}
                      disabled={busy}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[13px] font-bold text-ink">
                      Varian <span className="font-normal text-faint">(opsional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Original, Pedas, Keju"
                      value={varian}
                      onChange={(e) => setVarian(e.target.value)}
                      className={INPUT_CLASS}
                      disabled={busy}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-bold text-ink">
                    Deskripsi <span className="font-normal text-faint">(opsional)</span>
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Keterangan singkat produk untuk katalog storefront..."
                    value={deskripsi}
                    onChange={(e) => setDeskripsi(e.target.value)}
                    className={TEXTAREA_CLASS}
                    disabled={busy}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[13px] font-bold text-ink">
                      Tanggal <span className="text-bad">*</span>
                    </label>
                    <input
                      type="date"
                      value={tanggal}
                      onChange={(e) => setTanggal(e.target.value)}
                      className={INPUT_CLASS}
                      disabled={busy}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[13px] font-bold text-ink">
                        Nominal <span className="text-bad">*</span>
                      </label>
                      {missingSet.has("nominal") && parsedNominal <= 0 && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                          Perlu diisi
                        </span>
                      )}
                    </div>
                    <div className="flex h-11 items-center gap-2 rounded-input border border-line/70 bg-field pl-1.5 pr-3.5 transition focus-within:border-brand focus-within:bg-white focus-within:ring-4 focus-within:ring-brand/15">
                      <span className="flex h-8 shrink-0 items-center rounded-lg bg-[#e8f0ff] px-2.5 text-[12px] font-extrabold text-navy">
                        Rp
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="150.000"
                        value={nominalFormatted}
                        onChange={(e) => setNominalFormatted(formatThousandInput(e.target.value))}
                        className="tabular w-full bg-transparent text-right text-[15px] font-bold text-ink outline-none placeholder:font-normal placeholder:text-faint"
                        disabled={busy}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[13px] font-bold text-ink">
                      Jenis Transaksi <span className="text-bad">*</span>
                    </label>
                    {missingSet.has("jenis_transaksi_id") && !jenisTransaksiId && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                        Perlu dipilih
                      </span>
                    )}
                  </div>
                  <select
                    value={jenisTransaksiId}
                    onChange={(e) => setJenisTransaksiId(e.target.value)}
                    className={SELECT_CLASS}
                    style={{ backgroundImage: CHEVRON_BG }}
                    disabled={busy || loadingJenis}
                  >
                    <option value="">
                      {loadingJenis ? "Memuat jenis transaksi..." : "Pilih jenis transaksi"}
                    </option>
                    {jenisList.map((j) => (
                      <option key={j.id} value={String(j.id)}>
                        {j.namaTransaksi}
                        {j.arah ? ` (${j.arah})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-bold text-ink">Keterangan / Detail</label>
                  <input
                    type="text"
                    placeholder="Contoh: Penjualan dimsum 5 pack via QRIS"
                    value={detail}
                    onChange={(e) => setDetail(e.target.value)}
                    className={INPUT_CLASS}
                    disabled={busy}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-bold text-ink">Metode / Jenis Kas</label>
                  <select
                    value={jenisKas}
                    onChange={(e) => setJenisKas(e.target.value)}
                    className={SELECT_CLASS}
                    style={{ backgroundImage: CHEVRON_BG }}
                    disabled={busy}
                  >
                    {KAS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[13px] font-bold text-ink">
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

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[13px] font-bold text-ink">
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
          <div className="flex flex-col gap-3 border-t border-line-soft bg-cream px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                onClose();
                onFallbackChat(draft);
              }}
              className="self-start text-[12px] font-semibold text-body underline-offset-2 transition-colors hover:text-brand hover:underline disabled:opacity-50 sm:self-center"
            >
              Koreksi lewat chat
            </button>

            <div className="flex flex-wrap items-center justify-end gap-2">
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
