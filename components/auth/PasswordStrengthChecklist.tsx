"use client";

import { Check, Circle } from "@/components/ui/Icons";

export interface PasswordRuleResult {
  minLength: boolean;
  hasUpper: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
  isValid: boolean;
}

export function evaluatePasswordStrength(password: string): PasswordRuleResult {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  return {
    minLength,
    hasUpper,
    hasNumber,
    hasSymbol,
    isValid: minLength && hasUpper && hasNumber && hasSymbol,
  };
}

interface PasswordStrengthChecklistProps {
  password: string;
  className?: string;
}

export function PasswordStrengthChecklist({
  password,
  className = "",
}: PasswordStrengthChecklistProps) {
  const rules = evaluatePasswordStrength(password);
  const items = [
    { ok: rules.minLength, label: "Minimal 8 karakter" },
    { ok: rules.hasUpper, label: "Minimal 1 huruf besar (A-Z)" },
    { ok: rules.hasNumber, label: "Minimal 1 angka (0-9)" },
    { ok: rules.hasSymbol, label: "Minimal 1 simbol (!@#$%^&*)" },
  ];

  return (
    <div
      className={`mt-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 ${className}`}
    >
      <p className="text-[11px] font-semibold text-slate-600">
        Syarat keamanan kata sandi:
      </p>
      <ul className="mt-1.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
        {items.map((item) => (
          <li
            key={item.label}
            className={`flex items-center gap-1.5 text-[11px] font-medium transition-colors ${
              item.ok ? "text-emerald-700" : "text-slate-500"
            }`}
          >
            {item.ok ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <Circle className="h-3 w-3 shrink-0 text-slate-300" />
            )}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
