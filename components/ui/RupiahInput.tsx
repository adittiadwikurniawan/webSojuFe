"use client";

import { FieldErrorCard } from "./FieldErrorCard";

export const MAX_RUPIAH_VALUE = 999_999_999;

export function formatRibuanId(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const digits = String(value).replace(/\D/g, "");
  if (!digits) return "";
  const num = Number(digits);
  if (!Number.isFinite(num)) return "";
  return num.toLocaleString("id-ID");
}

export function parseRibuanId(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  const num = Number(digits);
  return Number.isFinite(num) ? num : 0;
}

interface RupiahInputProps {
  id?: string;
  name?: string;
  value: number | string;
  onValueChange: (numericValue: number, rawDigits: string) => void;
  placeholder?: string;
  disabled?: boolean;
  max?: number;
  allowEmpty?: boolean;
  prefix?: string;
  error?: string | null;
  className?: string;
  inputClassName?: string;
}

export function RupiahInput({
  id,
  name,
  value,
  onValueChange,
  placeholder = "20.000",
  disabled = false,
  max = MAX_RUPIAH_VALUE,
  allowEmpty = false,
  prefix = "Rp",
  error,
  className = "",
  inputClassName = "",
}: RupiahInputProps) {
  const displayValue =
    value === "" || value === null || value === undefined
      ? ""
      : Number(value) === 0 && allowEmpty
        ? ""
        : formatRibuanId(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, "");
    if (!digitsOnly) {
      onValueChange(0, "");
      return;
    }
    const parsed = Number(digitsOnly);
    const clamped = Math.min(parsed, max);
    onValueChange(clamped, String(clamped));
  };

  return (
    <div className={className}>
      <div
        className={`flex items-center overflow-hidden rounded-xl border bg-white transition focus-within:ring-2 ${
          error
            ? "border-red-300 focus-within:border-red-400 focus-within:ring-red-100"
            : "border-slate-200 focus-within:border-[#3b82f6] focus-within:ring-blue-100"
        } ${disabled ? "bg-slate-50 opacity-75" : ""}`}
      >
        {prefix && (
          <span className="select-none border-r border-slate-100 bg-slate-50/80 px-3 py-2.5 text-xs font-semibold text-slate-500">
            {prefix}
          </span>
        )}
        <input
          id={id}
          name={name}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          disabled={disabled}
          value={displayValue}
          onChange={handleChange}
          placeholder={placeholder}
          className={`w-full bg-transparent px-3 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none ${inputClassName}`}
        />
      </div>
      <FieldErrorCard message={error} />
    </div>
  );
}
