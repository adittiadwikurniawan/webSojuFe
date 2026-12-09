"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { isDemoPreviewSession } from "@/lib/demo-preview";
import { humanizeApiError } from "@/lib/errorHumanizer";
import {
  ORDER_STATUS_KEYS,
  type AdminCustomerOrder,
  type OrderFilter,
} from "./types";

export function useAdminOrders() {
  const [orders, setOrders] = useState<AdminCustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [filterStatus, setFilterStatus] = useState<OrderFilter>("SEMUA");
  const [highlightedKode, setHighlightedKode] = useState<string | null>(null);

  const load = useCallback(async (opts?: { sync?: boolean; silent?: boolean }) => {
    if (opts?.sync && !opts?.silent) setSyncing(true);
    if (!opts?.silent) setLoadError("");
    try {
      const result = await api.customerOrders.getAll({ sync: opts?.sync });
      setOrders(Array.isArray(result.data) ? result.data : []);
    } catch (cause) {
      if (!opts?.silent) {
        setLoadError(humanizeApiError(cause, "Gagal memuat daftar pesanan masuk."));
      }
    } finally {
      setLoading(false);
      if (opts?.sync && !opts?.silent) setSyncing(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load({ sync: false }).then(() => load({ sync: true, silent: true }));
    if (typeof window !== "undefined") {
      const kode = new URLSearchParams(window.location.search).get("kode")?.trim();
      if (kode) setHighlightedKode(kode);
    }
  }, [load]);

  useEffect(() => {
    if (isDemoPreviewSession()) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void load({ sync: false, silent: true });
      }
    }, 6000);
    const onFocus = () => void load({ sync: true, silent: true });
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  useEffect(() => {
    if (isDemoPreviewSession()) return;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let attempts = 0;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      try {
        source = new EventSource(api.notifications.streamUrl, {
          withCredentials: true,
        });
        source.onopen = () => {
          attempts = 0;
        };
        source.addEventListener("notification", (evt) => {
          try {
            const payload = JSON.parse((evt as MessageEvent).data || "{}");
            if (
              payload?.tipe === "PEMBAYARAN_LUNAS" ||
              payload?.tipe === "PESANAN_BARU"
            ) {
              void load();
            }
          } catch {
            void load();
          }
        });
        source.onerror = () => {
          source?.close();
          source = null;
          if (disposed || attempts >= 5) return;
          const delay = Math.min(12000, 3000 * Math.pow(2, attempts));
          attempts += 1;
          reconnectTimer = window.setTimeout(connect, delay);
        };
      } catch {
        // Fallback polling 6 detik sudah aktif
      }
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      source?.close();
    };
  }, [load]);

  const changeStatus = useCallback(
    async (order: AdminCustomerOrder, status: string) => {
      const payKey = String(order.paymentStatus || "UNPAID").toUpperCase();
      const isPaid = payKey === "PAID" || payKey === "SETTLEMENT";
      if (status === "SELESAI" && !isPaid) {
        setActionError(
          `Pesanan ${order.kode} belum terkonfirmasi lunas. Klik "Muat Ulang & Cek Pembayaran" atau tunggu pembayaran lunas sebelum menandai Selesai.`
        );
        return;
      }

      setBusyId(order.id);
      setActionError("");
      try {
        const res = await api.customerOrders.updateStatus(order.id, status);
        if (res?.data && typeof res.data === "object") {
          setOrders((prev) =>
            prev.map((item) =>
              item.id === order.id ? { ...item, ...res.data } : item
            )
          );
        } else {
          setOrders((prev) =>
            prev.map((item) =>
              item.id === order.id ? { ...item, status } : item
            )
          );
        }
        void load({ sync: false, silent: true });
      } catch (cause) {
        setActionError(
          humanizeApiError(cause, "Status pesanan belum dapat diperbarui.")
        );
      } finally {
        setBusyId(null);
      }
    },
    [load]
  );

  const counts = useMemo(() => {
    const map: Record<string, number> = { SEMUA: orders.length };
    for (const s of ORDER_STATUS_KEYS) {
      map[s] = orders.filter((o) => o.status === s).length;
    }
    return map;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (filterStatus === "SEMUA") return orders;
    return orders.filter((o) => o.status === filterStatus);
  }, [orders, filterStatus]);

  return {
    orders,
    filteredOrders,
    counts,
    loading,
    syncing,
    loadError,
    actionError,
    setActionError,
    busyId,
    filterStatus,
    setFilterStatus,
    highlightedKode,
    load,
    changeStatus,
  };
}
