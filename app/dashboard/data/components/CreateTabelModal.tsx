import { Button } from "./Button";
import { ColumnBuilder } from "./ColumnBuilder";
import { Field } from "./Field";
import { Modal } from "./Modal";
import type { ColumnDraft } from "./types";
import { StateBanner } from "@/components/feedback/StateBanner";

type CreateTabelModalProps = {
  open: boolean;
  onClose: () => void;
  namaTabel: string;
  onNamaTabel: (v: string) => void;
  deskripsi: string;
  onDeskripsi: (v: string) => void;
  columns: ColumnDraft[];
  onColumns: (cols: ColumnDraft[]) => void;
  error: string;
  saving: boolean;
  onSubmit: () => void;
};

export function CreateTabelModal(p: CreateTabelModalProps) {
  return (
    <Modal
      open={p.open}
      onClose={p.onClose}
      eyebrow="Tabel Pendataan Bebas"
      title="Buat Tabel Pendataan Baru"
      subtitle="Atur nama tabel dan kolom bebas sesuai kebutuhan (tidak memengaruhi saldo kas)."
      icon="clipboard"
      width={540}
      footer={
        <>
          <Button variant="secondary" onClick={p.onClose}>Batal</Button>
          <Button icon="check" onClick={p.onSubmit} disabled={p.saving}>
            {p.saving ? "Menyimpan..." : p.error ? "Coba Lagi" : "Buat Tabel"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field
          label="Nama Tabel"
          placeholder="Contoh: Stok Supermarket 2 Mingguan"
          value={p.namaTabel}
          onChange={p.onNamaTabel}
          required
        />
        <Field
          label="Deskripsi (Opsional)"
          type="textarea"
          placeholder="Jelaskan kegunaan tabel ini (misal: pantau sisa stok frozen di swalayan tiap 2 minggu)..."
          value={p.deskripsi}
          onChange={p.onDeskripsi}
        />
        <div className="h-px w-full bg-line-soft" />
        <ColumnBuilder columns={p.columns} onChange={p.onColumns} />
        {p.error && <StateBanner title="Tabel belum bisa dibuat" code="ERR-S222">{p.error}</StateBanner>}
      </div>
    </Modal>
  );
}
