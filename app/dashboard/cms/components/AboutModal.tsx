import { Button } from "./Button";
import { Field } from "./Field";
import { Modal } from "./Modal";
import type { TextForm } from "./types";
import { StateBanner } from "@/components/feedback/StateBanner";

type AboutModalProps = {
  open: boolean;
  onClose: () => void;
  form: TextForm;
  onForm: (updater: (f: TextForm) => TextForm) => void;
  saving: boolean;
  error?: string;
  onClearError?: () => void;
  onSave: () => void;
};

export function AboutModal({ open, onClose, form, onForm, saving, error, onClearError, onSave }: AboutModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Tampilan toko"
      title="Edit Tentang Kami"
      icon="users"
      width={550}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Batal</Button>
          <Button icon="check" onClick={onSave} disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <StateBanner title="Konten belum bisa disimpan">{error}</StateBanner>}
        <Field
          label="Judul"
          placeholder="Contoh: Tentang SOJU"
          value={form.judul}
          onChange={(v) => {
            onClearError?.();
            onForm((f) => ({ ...f, judul: v }));
          }}
          required
        />
        <Field
          label="Sub Judul / Tagline"
          placeholder="Contoh: Kualitas dan Kepercayaan"
          value={form.subJudul}
          onChange={(v) => {
            onClearError?.();
            onForm((f) => ({ ...f, subJudul: v }));
          }}
        />
        <Field
          label="Konten / Cerita Profil"
          type="textarea"
          placeholder="Tuliskan cerita, visi, dan kualitas produk SOJU..."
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
