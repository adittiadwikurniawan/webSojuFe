"use client";

import { AlertCircle } from "@/components/ui/Icons";

interface FieldErrorCardProps {
  message?: string | null;
  className?: string;
}

export function FieldErrorCard({ message, className = "" }: FieldErrorCardProps) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`mt-1.5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50/90 px-3 py-2 text-xs font-medium text-red-700 leading-relaxed ${className}`}
    >
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
      <span>{message}</span>
    </div>
  );
}
