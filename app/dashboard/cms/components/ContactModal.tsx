import { Button } from "./Button";
import { Field } from "./Field";
import { Modal } from "./Modal";
import type { ContactForm } from "./types";
import { StateBanner } from "@/components/feedback/StateBanner";

type ContactModalProps = {
  open: boolean;
  onClose: () => void;
  form: ContactForm;
  onForm: (updater: (f: ContactForm) => ContactForm) => void;
  saving: boolean;
  error?: string;
  onClearError?: () => void;
  onSave: () => void;
};

export function ContactModal({ open, onClose, form, onForm, saving, error, onClearError, onSave }: ContactModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Tampilan toko"
      title="Edit Informasi Kontak & Alamat"
      icon="phone"
      width={500}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Batal</Button>
          <Button icon="check" onClick={onSave} disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <StateBanner title="Informasi kontak belum bisa disimpan">{error}</StateBanner>}
        <Field
          label="No. Telepon / WhatsApp"
          placeholder="Contoh: +62 812 3456 7890 atau 081234567890"
          value={form.telepon}
          onChange={(v) => {
            onClearError?.();
            onForm((f) => ({ ...f, telepon: v }));
          }}
        />
        <Field
          label="Email"
          type="email"
          placeholder="Contoh: halo@soju.my.id"
          value={form.email}
          onChange={(v) => {
            onClearError?.();
            onForm((f) => ({ ...f, email: v }));
          }}
        />
        <Field
          label="Alamat Lengkap"
          type="textarea"
          placeholder="Contoh: Jl. Contoh No. 123, Kota, Provinsi"
          value={form.alamat}
          onChange={(v) => {
            onClearError?.();
            onForm((f) => ({ ...f, alamat: v }));
          }}
        />
      </div>
    </Modal>
  );
}
