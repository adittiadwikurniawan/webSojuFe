export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function getErrorStatus(error: unknown): number | null {
  if (error instanceof ApiError) return error.status;
  if (typeof error === "object" && error !== null && "status" in error) {
    const s = Number((error as { status?: unknown }).status);
    return Number.isFinite(s) ? s : null;
  }
  return null;
}

export function isAuthOrRateLimitError(error: unknown): boolean {
  const status = getErrorStatus(error);
  return status === 401 || status === 403 || status === 429;
}

export function humanizeApiError(
  error: unknown,
  fallback = "Terjadi kendala saat memproses permintaan. Silakan coba lagi."
): string {
  const status = getErrorStatus(error);
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();

  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed") ||
    lower.includes("econnrefused") ||
    lower.includes("network request failed")
  ) {
    return "Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.";
  }

  if (status === 429 || lower.includes("terlalu banyak")) {
    return trimmed && !lower.startsWith("http ")
      ? trimmed
      : "Terlalu banyak percobaan. Silakan tunggu beberapa menit lalu coba lagi.";
  }

  if (status === 401 && (!trimmed || lower.startsWith("http "))) {
    return "Sesi Anda telah berakhir. Silakan masuk kembali.";
  }

  if (status === 403 && (!trimmed || lower.startsWith("http "))) {
    return "Anda tidak memiliki izin untuk melakukan tindakan ini.";
  }

  if (
    !trimmed ||
    lower.startsWith("http error") ||
    lower.startsWith("failed to ") ||
    lower === "an error occurred" ||
    lower.includes("prisma") ||
    lower.includes("unexpected token") ||
    lower.includes("syntaxerror") ||
    lower.includes("internal server error")
  ) {
    return fallback;
  }

  return trimmed;
}
