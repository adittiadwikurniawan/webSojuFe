import { Button } from "./Button";
import { Field } from "./Field";
import { Modal } from "./Modal";
import type { TextForm } from "./types";
import { StateBanner } from "@/components/feedback/StateBanner";

type HeadlineModalProps = {
  open: boolean;
  onClose: () => void;
  form: TextForm;
  onForm: (updater: (f: TextForm) => TextForm) => void;
  saving: boolean;
  error?: string;
  onClearError?: () => void;
  onSave: () => void;
};

export function HeadlineModal({ open, onClose, form, onForm, saving, error, onClearError, onSave }: HeadlineModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Tampilan toko"
      title="Edit Headline Beranda"
      icon="home"
      width={500}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Batal</Button>
          <Button icon="check" onClick={onSave} disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <StateBanner title="Headline belum bisa disimpan">{error}</StateBanner>}
        <Field
          label="Judul"
          placeholder="Contoh: Selamat Datang di SOJU Frozen Food"
          value={form.judul}
          onChange={(v) => {
            onClearError?.();
            onForm((f) => ({ ...f, judul: v }));
          }}
          required
        />
        <Field
          label="Sub Judul"
          placeholder="Contoh: Frozen Food Homemade Higienis & Praktis"
          value={form.subJudul}
          onChange={(v) => {
            onClearError?.();
            onForm((f) => ({ ...f, subJudul: v }));
          }}
        />
        <Field
          label="Deskripsi"
          type="textarea"
          placeholder="Deskripsi singkat untuk halaman beranda toko..."
          value={form.deskripsi}
          onChange={(v) => {
            onClearError?.();
            onForm((f) => ({ ...f, deskripsi: v }));
          }}
        />
      </div>
    </Modal>
  );
}
