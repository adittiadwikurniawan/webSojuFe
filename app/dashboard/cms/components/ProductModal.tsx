import { Button } from "./Button";
import { Field } from "./Field";
import { ImageUpload } from "./ImageUpload";
import { Modal } from "./Modal";
import { VarianEditor } from "./VarianEditor";
import { MAX_HARGA } from "./constants";
import type { ProductEditor } from "./useProductEditor";
import { FormErrorCard } from "@/components/ui/FormErrorCard";
import { RupiahInput } from "@/components/ui/RupiahInput";

export function ProductModal({
  editor: p,
  canEditPrice = true,
}: {
  editor: ProductEditor;
  canEditPrice?: boolean;
}) {
  const failed = !!p.productError;
  const errNama =
    failed && !p.productForm.namaBarang.trim() ? "Nama menu wajib diisi." : undefined;
  const price = Number(p.productForm.hargaDefault);
  const errHarga = p.priceTooHigh
    ? `Harga melebihi batas. Maksimal Rp ${MAX_HARGA.toLocaleString("id-ID")}.`
    : failed && (!p.productForm.hargaDefault.trim() || !Number.isFinite(price) || price <= 0)
      ? "Harga harus berupa angka lebih dari Rp 0."
      : undefined;
  const hasFieldError = !!(errNama || errHarga);

  return (
    <Modal
      open={p.productModalOpen}
      onClose={() => p.setProductModalOpen(false)}
      eyebrow="Menu makanan"
      title={p.editingProduct ? "Edit Menu Makanan" : "Tambah Menu Makanan"}
      icon={p.editingProduct ? "pencil" : "plus"}
      width={500}
      footer={
        <>
          <Button variant="secondary" onClick={() => p.setProductModalOpen(false)}>
            Batal
          </Button>
          <Button icon="check" onClick={p.saveProduct} disabled={p.savingProduct}>
            {p.savingProduct ? "Menyimpan..." : failed ? "Coba simpan lagi" : "Simpan"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {p.productError && !hasFieldError && (
          <FormErrorCard
            title="Menu belum bisa disimpan"
            message={p.productError}
            onDismiss={() => p.setProductError("")}
          />
        )}
        <Field
          label="Nama Makanan"
          placeholder="Contoh: Dimsum Ayam Original"
          value={p.productForm.namaBarang}
          error={errNama}
          onChange={(v) => {
            p.setProductError("");
            p.setProductForm((f) => ({ ...f, namaBarang: v }));
          }}
          required
        />
        <div>
          <label className="mb-1.5 block text-[13px] font-semibold text-ink">
            Harga <span className="text-red-500">*</span>
          </label>
          <RupiahInput
            value={p.productForm.hargaDefault}
            disabled={!canEditPrice}
            placeholder="25.000"
            max={MAX_HARGA}
            error={errHarga}
            onValueChange={(_, rawDigits) => {
              if (!canEditPrice) return;
              p.setProductError("");
              p.setProductForm((f) => ({ ...f, hargaDefault: rawDigits }));
            }}
          />
          {!canEditPrice && (
            <p className="mt-1 text-xs text-slate-500">
              Hanya Super Admin yang dapat mengubah harga menu.
            </p>
          )}
        </div>
        <ImageUpload
          gambar={p.productForm.gambar}
          uploading={p.uploadingImage}
          onFile={p.handleImageUpload}
          onRemove={() => p.setProductForm((f) => ({ ...f, gambar: "" }))}
        />
        <VarianEditor
          varian={p.productForm.varian}
          draft={p.varianDraft}
          onDraft={p.setVarianDraft}
          onAdd={p.addVarian}
          onRemove={p.removeVarian}
        />
        <Field
          label="Deskripsi"
          type="textarea"
          placeholder="Deskripsi singkat hidangan..."
          value={p.productForm.deskripsi}
          onChange={(v) => p.setProductForm((f) => ({ ...f, deskripsi: v }))}
        />
      </div>
    </Modal>
  );
}
