import { Icon } from "./Icon";
import { Panel } from "./Panel";
import type { FreeTable } from "./types";

type TabelBebasCardProps = { table: FreeTable; onOpen: () => void; onDelete: () => void };

export function TabelBebasCard({ table: t, onOpen, onDelete }: TabelBebasCardProps) {
  const cols: Array<{ id: number; namaKolom: string }> = t.kolom || [];
  const previewCols = cols.slice(0, 4);
  const extraCount = Math.max(0, cols.length - previewCols.length);
  const rowCount = t._count?.baris ?? 0;

  return (
    <div onClick={onOpen} className="hover-lift group cursor-pointer rounded-card">
      <Panel padding="md" className="flex h-full flex-col justify-between gap-4 border border-line-soft transition group-hover:border-brand/40">
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-brand">
                <Icon name="clipboard" size={17} stroke={2} />
              </span>
              <span className="text-[16px] font-bold leading-snug tracking-[-.02em] text-ink">
                {t.namaTabel}
              </span>
            </div>
            <button
              type="button"
              aria-label="Hapus tabel"
              className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-bad-tint text-bad transition hover:bg-bad/20"
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
            >
              <Icon name="trash" size={15} stroke={2} />
            </button>
          </div>

          {t.deskripsi ? (
            <p className="line-clamp-2 text-[12.5px] leading-relaxed text-body">{t.deskripsi}</p>
          ) : (
            <p className="text-[12px] italic text-faint">Tabel pendataan bebas SOJU</p>
          )}

          {previewCols.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {previewCols.map((c) => (
                <span
                  key={c.id}
                  className="rounded-lg bg-field px-2 py-0.5 text-[11px] font-semibold text-body"
                >
                  {c.namaKolom}
                </span>
              ))}
              {extraCount > 0 && (
                <span className="rounded-lg bg-[#eef4ff] px-2 py-0.5 text-[11px] font-bold text-brand">
                  +{extraCount} kolom
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line-soft pt-3 text-[12.5px]">
          <span className="font-semibold text-faint">
            {cols.length} kolom · {rowCount} baris
          </span>
          <span className="font-bold text-brand transition group-hover:translate-x-0.5">
            Buka &amp; Export →
          </span>
        </div>
      </Panel>
    </div>
  );
}
