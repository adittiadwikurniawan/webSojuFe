"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { Button } from "./Button";
import { DynamicColumnField } from "./DynamicColumnField";
import { Field } from "./Field";
import { errMsg, todayStr } from "./format";
import { Modal } from "./Modal";
import type { Entry, Kolom } from "./types";
import { useToast } from "@/components/feedback/ToastProvider";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { RupiahInput } from "@/components/ui/RupiahInput";

type EditEntryModalProps = { entry: Entry; columns: Kolom[]; onClose: () => void; onSaved: () => void };

/** Modal Edit Transaksi untuk satu entri. Dipasang dengan key=entry.id, jadi form selalu mulai dari data entri. */
export function EditEntryModal({ entry, columns, onClose, onSaved }: EditEntryModalProps) {
  const toast = useToast();
  const [form, setForm] = useState({
    tanggal: entry.tanggal ? new Date(entry.tanggal).toISOString().split("T")[0] : todayStr(),
    detail: entry.detail || "",
    nominal: String(Number(entry.nominal)),
    debit: entry.debit || "",
    kredit: entry.kredit || "",
  });
  const [custom, setCustom] = useState<Record<string, string>>(entry.customData ? { ...entry.customData } : {});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!form.nominal || Number(form.nominal) <= 0) {
      setError("Nominal wajib diisi dan > 0.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api.transactions.update(entry.id, {
        tanggal: form.tanggal,
        detail: form.detail,
        nominal: Number(form.nominal),
        debit: form.debit || undefined,
        kredit: form.kredit || undefined,
        custom_data: custom,
      });
      onSaved();
      toast.success("Perubahan tersimpan", { description: entry.detail || entry.kode });
    } catch (e) {
      setError(errMsg(e, "Gagal menyimpan perubahan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      eyebrow="Ubah catatan"
      title="Edit Transaksi"
      subtitle={`Kode: ${entry.kode}`}
      icon="pencil"
      width={480}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Batal</Button>
          <Button icon="check" onClick={submit} disabled={saving}>{saving ? "Menyimpan..." : error ? "Coba simpan lagi" : "Simpan"}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Tanggal" type="date" value={form.tanggal} onChange={(v) => setForm((f) => ({ ...f, tanggal: v }))} />
        <Field label="Keterangan" value={form.detail} onChange={(v) => setForm((f) => ({ ...f, detail: v }))} />
        <div>
          <label className="mb-1.5 block text-[13px] font-semibold text-ink">
            Nominal <span className="text-red-500">*</span>
          </label>
          <RupiahInput
            value={form.nominal}
            placeholder="20.000"
            onValueChange={(_, rawDigits) => {
              setForm((f) => ({ ...f, nominal: rawDigits }));
              if (error) setError("");
            }}
          />
        </div>
        {columns.map((c) => (
          <DynamicColumnField key={c.id} kolom={c} value={custom[String(c.id)] || ""} onChange={(v) => setCustom((prev) => ({ ...prev, [String(c.id)]: v }))} />
        ))}
        {error && <FormErrorCard title="Perubahan belum tersimpan" message={error} onDismiss={() => setError("")} />}
      </div>
    </Modal>
  );
}
