"use client";

import { AlertTriangle, X } from "@/components/ui/Icons";

interface FormErrorCardProps {
  title?: string;
  message?: string | null;
  onDismiss?: () => void;
  className?: string;
}

export function FormErrorCard({
  title = "Periksa kembali isian Anda",
  message,
  onDismiss,
  className = "",
}: FormErrorCardProps) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-red-800 shadow-xs ${className}`}
    >
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
        <AlertTriangle className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-red-900">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-red-700">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup pesan kesalahan"
          className="rounded-lg p-1 text-red-400 transition hover:bg-red-100 hover:text-red-700"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
