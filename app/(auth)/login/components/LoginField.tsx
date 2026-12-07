import type { ReactNode } from "react";
import { FieldErrorCard } from "@/components/ui/FieldErrorCard";

type LoginFieldProps = {
  id: string;
  label: string;
  type: "email" | "password" | "text";
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoComplete: string;
  invalid?: boolean;
  error?: string | null;
  inputMode?: "email" | "tel";
  minLength?: number;
  disabled?: boolean;
  trailing?: ReactNode;
};

export function LoginField({
  id,
  label,
  type,
  value,
  onChange,
  placeholder,
  autoComplete,
  invalid = false,
  error,
  inputMode,
  minLength,
  disabled,
  trailing,
}: LoginFieldProps) {
  const hasError = invalid || Boolean(error);

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-label"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={type}
          autoComplete={autoComplete}
          inputMode={inputMode}
          minLength={minLength}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={hasError}
          placeholder={placeholder}
          className={
            "h-12 w-full rounded-input border bg-white px-4 text-base text-ink placeholder:text-faint transition focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 sm:text-[14px] " +
            (hasError
              ? "border-red-300 focus:border-red-500 focus:ring-red-100 "
              : "border-line focus:border-[#0244FF] focus:ring-[#0244FF]/15 ") +
            (trailing ? "pr-12" : "")
          }
        />
        {trailing && (
          <div className="absolute inset-y-0 right-2 flex items-center">{trailing}</div>
        )}
      </div>
      <FieldErrorCard message={error} />
    </div>
  );
}
