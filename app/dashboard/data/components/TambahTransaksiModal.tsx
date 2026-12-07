"use client";

import { ArahPicker } from "./ArahPicker";
import { Button } from "./Button";
import { ColumnBuilder } from "./ColumnBuilder";
import { DynamicColumnField } from "./DynamicColumnField";
import { Field } from "./Field";
import { Modal } from "./Modal";
import type { TambahTransaksiCtrl } from "./useTambahTransaksi";
import type { Jenis } from "./types";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { RupiahInput } from "@/components/ui/RupiahInput";

type TambahTransaksiModalProps = { ctrl: TambahTransaksiCtrl; jenisList: Jenis[] };

export function TambahTransaksiModal({ ctrl: c, jenisList }: TambahTransaksiModalProps) {
  // Error per kolom hanya tampil setelah ada upaya simpan yang gagal (txError terisi).
  const failed = !!c.txError;
  const errTanggal = failed && !c.txForm.tanggal ? "Tanggal belum diisi." : undefined;
  const errJenis = failed && !c.txForm.jenisTransaksiId ? "Jenis transaksi wajib dipilih." : undefined;
  const errNominal = failed && (!c.txForm.nominal || Number(c.txForm.nominal) <= 0) ? "Nominal belum diisi (harus lebih dari 0)." : undefined;
  const hasFieldError = !!(errTanggal || errJenis || errNominal);
  return (
    <Modal
      open={c.txModalOpen}
      onClose={() => c.setTxModalOpen(false)}
      eyebrow={c.creatingNewJenis ? "Tabel baru" : "Catatan baru"}
      title={c.creatingNewJenis ? "Buat Jenis / Tabel Baru" : "Tambah Transaksi Baru"}
      subtitle={c.creatingNewJenis ? undefined : "Isi tanggal, lalu tentukan jenisnya - kalau belum ada, bikin baru sekalian."}
      icon={c.creatingNewJenis ? "clipboard" : "swap"}
      width={480}
      footer={
        c.creatingNewJenis ? (
          <>
            <Button variant="secondary" onClick={() => c.setCreatingNewJenis(false)}>Batal</Button>
            <Button onClick={c.submitNewJenis} disabled={c.savingNewJenis}>
              {c.savingNewJenis
                ? "Menyimpan..."
                : c.newJenisError
                  ? "Coba Lagi"
                  : c.newJenisForm.arah === "PENDATAAN"
                    ? "Buat Tabel Pendataan"
                    : "Tambahkan"}
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={() => c.setTxModalOpen(false)}>Batal</Button>
            <Button icon="check" onClick={c.submitTransaksi} disabled={c.savingTx || !c.txForm.jenisTransaksiId}>
              {c.savingTx ? "Menyimpan..." : c.txError && !hasFieldError ? "Coba simpan lagi" : "Simpan"}
            </Button>
          </>
        )
      }
    >
      {c.creatingNewJenis ? (
        <div className="flex flex-col gap-4">
          <ArahPicker value={c.newJenisForm.arah} onChange={(v) => c.setNewJenisForm((f) => ({ ...f, arah: v }))} />
          <Field
            label={c.newJenisForm.arah === "PENDATAAN" ? "Nama Tabel Pendataan" : "Nama Jenis Transaksi"}
            placeholder={
              c.newJenisForm.arah === "PENDATAAN"
                ? "Contoh: Stok Supermarket, Stock Opname Bulanan"
                : "Contoh: Belanja Bahan Baku, Biaya Kemasan"
            }
            value={c.newJenisForm.namaTabel}
            onChange={(v) => c.setNewJenisForm((f) => ({ ...f, namaTabel: v }))}
            required
          />
          {c.newJenisForm.arah !== "PENDATAAN" && (
            <Field
              label="Jenis Akun (Opsional)"
              placeholder="Contoh: Kas Utama (boleh ketik bebas)"
              value={c.newJenisForm.jenisAkun}
              onChange={(v) => c.setNewJenisForm((f) => ({ ...f, jenisAkun: v }))}
            />
          )}
          <div className="h-px w-full bg-line-soft" />
          <ColumnBuilder columns={c.newJenisColumns} onChange={c.setNewJenisColumns} />
          {c.newJenisError && <FormErrorCard title="Jenis / tabel belum bisa dibuat" message={c.newJenisError} />}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <Field label="Tanggal" type="date" required error={errTanggal} value={c.txForm.tanggal} onChange={(v) => c.setTxForm((f) => ({ ...f, tanggal: v }))} />
          <Field label="Keterangan" placeholder="Contoh: Beli bahan ayam 5kg - Supplier Jaya" value={c.txForm.detail} onChange={(v) => c.setTxForm((f) => ({ ...f, detail: v }))} />
          <Field
            label="Jenis Transaksi"
            type="select"
            required
            error={errJenis}
            value={c.txForm.jenisTransaksiId}
            onChange={c.onJenisPicked}
            options={[
              ...jenisList.map((j) => ({ value: String(j.id), label: j.namaTransaksi })),
              { value: "__new__", label: "+ Tambahkan Jenis Transaksi Baru" },
            ]}
          />
          <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-ink">
              Nominal <span className="text-red-500">*</span>
            </label>
            <RupiahInput
              value={c.txForm.nominal}
              placeholder="20.000"
              error={errNominal}
              onValueChange={(_, rawDigits) => c.setTxForm((f) => ({ ...f, nominal: rawDigits }))}
            />
          </div>
          {c.txColumns.map((col) => (
            <DynamicColumnField key={col.id} kolom={col} value={c.txCustomValues[String(col.id)] || ""} onChange={(v) => c.setTxCustomValues((prev) => ({ ...prev, [String(col.id)]: v }))} />
          ))}
          {c.txError && !hasFieldError && <FormErrorCard title="Transaksi belum tersimpan" message={`${c.txError} Data Anda masih aman di layar.`} />}
        </div>
      )}
    </Modal>
  );
}
