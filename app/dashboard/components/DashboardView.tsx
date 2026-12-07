"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { AiCommandBox } from "./AiCommandBox";
import { DashboardError } from "./DashboardError";
import { DashboardSkeleton } from "./DashboardSkeleton";
import { longDate, shortDate } from "./format";
import { KpiGrid } from "./KpiGrid";
import { CashflowChart } from "./CashflowChart";
import { SourceRatioCard } from "./SourceRatioCard";
import { WelcomeHeader, type SummaryRangeKey } from "./WelcomeHeader";
import type { CashflowPoint, InputSourceStats, PemasukanPengeluaran, PeriodeKey } from "./types";

export function DashboardView() {
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [summaryData, setSummaryData] = useState<any>(null);
  const [cashflow, setCashflow] = useState<CashflowPoint[]>([]);
  const [inputSources, setInputSources] = useState<InputSourceStats | null>(null);
  const [summaryRange, setSummaryRange] = useState<SummaryRangeKey>("7d");
  const [periode, setPeriode] = useState<PeriodeKey>("mingguan");
  const [ppData, setPpData] = useState<PemasukanPengeluaran | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [incidentId, setIncidentId] = useState("INC-00000000-0000");

  useEffect(() => {
    let active = true;
    async function fetchInitial() {
      try {
        const [summaryRes, trendRes, sourcesRes, ppRes] = await Promise.all([
          api.dashboard.getSummary("7d"),
          api.dashboard.getCashflowTrend("mingguan"),
          api.dashboard.getInputSources("30d"),
          api.dashboard.getPemasukanPengeluaran("7d").catch(() => null),
        ]);

        if (!active) return;
        if (summaryRes.success) setSummaryData(summaryRes.data);
        if (trendRes.success) setCashflow(trendRes.data);
        if (sourcesRes.success) setInputSources(sourcesRes.data);
        if (ppRes?.success) setPpData(ppRes.data);
      } catch (error) {
        if (!active) return;
        console.error("Error fetching dashboard data:", error);
        const d = new Date().toISOString().slice(0, 10).replaceAll("-", "");
        setIncidentId(`INC-${d}-${Math.floor(1000 + Math.random() * 9000)}`);
        setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchInitial();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    let active = true;
    const rangeParam = summaryRange === "month" ? "30d" : summaryRange;
    void Promise.all([
      api.dashboard.getSummary(rangeParam).catch(() => null),
      api.dashboard.getPemasukanPengeluaran(rangeParam).catch(() => null),
    ]).then(([sRes, pRes]) => {
      if (!active) return;
      if (sRes?.success) setSummaryData(sRes.data);
      if (pRes?.success) setPpData(pRes.data);
    });
    return () => {
      active = false;
    };
  }, [summaryRange, loading]);

  useEffect(() => {
    if (!loading) {
      api.dashboard.getCashflowTrend(periode).then((res) => {
        if (res.success) setCashflow(res.data);
      });
    }
  }, [periode, loading]);

  if (loading) return <DashboardSkeleton />;

  if (loadError) {
    return <DashboardError incidentId={incidentId} onRetry={() => window.location.reload()} />;
  }

  const period =
    cashflow.length > 0
      ? `${shortDate(cashflow[0].tanggal)} - ${longDate(cashflow[cashflow.length - 1].tanggal)}`
      : null;

  return (
    <div className="flex flex-col gap-6">
      <WelcomeHeader
        period={period}
        summaryRange={summaryRange}
        onSummaryRangeChange={setSummaryRange}
      />
      <KpiGrid saldoKas={summaryData ? Number(summaryData.saldo_kas || 0) : null} pp={ppData} />
      <AiCommandBox />
      <div className="flex min-w-0 flex-col gap-5">
        <CashflowChart data={cashflow} periode={periode} onPeriode={setPeriode} />
        <SourceRatioCard data={inputSources} />
      </div>
    </div>
  );
}
