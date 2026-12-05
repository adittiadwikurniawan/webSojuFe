"use client";

export interface MidtransPaymentConfig {
  clientKey: string;
  isProduction: boolean;
  mockMode: boolean;
  snapScriptUrl: string;
  simulatorUrl: string | null;
}

interface MidtransSnapCallbacks {
  onSuccess?: (result?: unknown) => void;
  onPending?: (result?: unknown) => void;
  onError?: (result?: unknown) => void;
  onClose?: () => void;
}

interface MidtransSnapGlobal {
  pay: (snapToken: string, callbacks?: MidtransSnapCallbacks) => void;
}

declare global {
  interface Window {
    snap?: MidtransSnapGlobal;
  }
}

let snapScriptLoader: Promise<MidtransSnapGlobal | null> | null = null;

export async function loadMidtransSnapScript(
  config: MidtransPaymentConfig | null
): Promise<MidtransSnapGlobal | null> {
  if (typeof window === "undefined") return null;
  if (window.snap && typeof window.snap.pay === "function") {
    return window.snap;
  }
  if (!config?.clientKey || !config.snapScriptUrl || config.mockMode) {
    return null;
  }

  if (snapScriptLoader) return snapScriptLoader;

  snapScriptLoader = new Promise<MidtransSnapGlobal | null>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-soju-midtrans-snap="1"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(window.snap ?? null), { once: true });
      existing.addEventListener("error", () => resolve(null), { once: true });
      if (window.snap) resolve(window.snap);
      return;
    }

    const script = document.createElement("script");
    script.src = config.snapScriptUrl;
    script.async = true;
    script.setAttribute("data-client-key", config.clientKey);
    script.setAttribute("data-soju-midtrans-snap", "1");
    script.onload = () => resolve(window.snap ?? null);
    script.onerror = () => {
      snapScriptLoader = null;
      resolve(null);
    };
    document.head.appendChild(script);
  });

  return snapScriptLoader;
}

/**
 * Membuka popup Midtrans Snap langsung di atas halaman SOJU (agar halaman user tidak hilang
 * dan tetap melakukan auto-polling status pembayaran). Jika Snap.js gagal dimuat,
 * membuka snapRedirectUrl di tab baru sebagai fallback.
 */
export async function openMidtransSnapPayment(params: {
  snapToken?: string | null;
  snapRedirectUrl?: string | null;
  config: MidtransPaymentConfig | null;
  callbacks?: MidtransSnapCallbacks;
}): Promise<"popup" | "new-tab" | "unavailable"> {
  const token = (params.snapToken || "").trim();
  const redirectUrl = (params.snapRedirectUrl || "").trim();

  if (token && params.config?.clientKey && !params.config.mockMode) {
    const snap = await loadMidtransSnapScript(params.config);
    if (snap && typeof snap.pay === "function") {
      try {
        snap.pay(token, params.callbacks);
        return "popup";
      } catch {
        // Fallback ke tab baru jika popup diblokir atau token tidak cocok.
      }
    }
  }

  if (redirectUrl && /^https?:\/\//i.test(redirectUrl)) {
    window.open(redirectUrl, "_blank", "noopener,noreferrer");
    return "new-tab";
  }

  return "unavailable";
}
