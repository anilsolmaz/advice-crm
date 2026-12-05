// components/crm/accounting/StudentCariTab.tsx
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  AlertTriangle,
  CheckCircle2,
  Receipt,
  ChevronRight,
} from "lucide-react";
import type { Currency, Program } from "@prisma/client";
import { LocalDateTime } from "@/components/common/LocalDateTime";
import {
  PROGRAM_LABELS,
  formatCurrencyBreakdown,
  formatMoney,
} from "@/lib/accounting/currencySummary";
import { PROGRAM_STYLES } from "@/types/crm";
import type { StudentCariRow, StudentCariStatus } from "./types";

interface Props {
  studentSummaries: StudentCariRow[];
  advisors: { id: string; fullName: string }[];
}

export function StudentCariTab({ studentSummaries, advisors }: Props) {
  const [statusFilter, setStatusFilter] = useState<"ALL" | StudentCariStatus>("ALL");
  const [programFilter, setProgramFilter] = useState("ALL");
  const [advisorFilter, setAdvisorFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const counts = useMemo(() => {
    const c = { ALL: studentSummaries.length, OVERDUE: 0, DEBTOR: 0, COMPLETED: 0, NO_PLAN: 0 };
    for (const s of studentSummaries) {
      c[s.status] += 1;
    }
    return c;
  }, [studentSummaries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR");
    return studentSummaries.filter((s) => {
      if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
      if (programFilter !== "ALL" && s.program !== programFilter) return false;
      if (advisorFilter !== "ALL" && s.advisorId !== advisorFilter) return false;
      if (q) {
        const hay = `${s.studentName} ${s.advisorName || ""}`.toLocaleLowerCase("tr-TR");
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [studentSummaries, statusFilter, programFilter, advisorFilter, search]);

  const totals = useMemo(() => {
    const contracted: Partial<Record<Currency, number>> = {};
    const paid: Partial<Record<Currency, number>> = {};
    const remaining: Partial<Record<Currency, number>> = {};
    for (const row of filtered) {
      for (const cs of row.currencyStats) {
        contracted[cs.currency] =
          Math.round(((contracted[cs.currency] ?? 0) + cs.contracted) * 100) / 100;
        paid[cs.currency] =
          Math.round(((paid[cs.currency] ?? 0) + cs.paid) * 100) / 100;
        remaining[cs.currency] =
          Math.round(((remaining[cs.currency] ?? 0) + cs.remaining) * 100) / 100;
      }
    }
    return { contracted, paid, remaining };
  }, [filtered]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              {
                k: "ALL" as const,
                label: `Tümü (${counts.ALL})`,
                active: "bg-brand-900 text-white",
                idle: "bg-slate-100 text-slate-700 hover:bg-slate-200",
              },
              {
                k: "OVERDUE" as const,
                label: `Gecikmiş (${counts.OVERDUE})`,
                active: "bg-rose-600 text-white",
                idle: "bg-rose-50 text-rose-700 hover:bg-rose-100",
              },
              {
                k: "DEBTOR" as const,
                label: `Açık Bakiyeli (${counts.DEBTOR})`,
                active: "bg-amber-600 text-white",
                idle: "bg-amber-50 text-amber-800 hover:bg-amber-100",
              },
              {
                k: "COMPLETED" as const,
                label: `Tamamlandı (${counts.COMPLETED})`,
                active: "bg-emerald-600 text-white",
                idle: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
              },
              {
                k: "NO_PLAN" as const,
                label: `Plan Yok (${counts.NO_PLAN})`,
                active: "bg-slate-700 text-white",
                idle: "bg-slate-100 text-slate-600 hover:bg-slate-200",
              },
            ]
          ).map((pill) => (
            <button
              key={pill.k}
              type="button"
              onClick={() => setStatusFilter(pill.k)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                statusFilter === pill.k ? pill.active : pill.idle
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Öğrenci veya danışman ara..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <select
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">Tüm Programlar</option>
            {(Object.keys(PROGRAM_LABELS) as Program[]).map((p) => (
              <option key={p} value={p}>
                {PROGRAM_LABELS[p]}
              </option>
            ))}
          </select>

          <select
            value={advisorFilter}
            onChange={(e) => setAdvisorFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">Tüm Danışmanlar</option>
            {advisors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.fullName}
              </option>
            ))}
          </select>
        </div>

        {/* Summary Strip */}
        <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2 text-[11px]">
          <span className="font-bold text-slate-600">
            Cari Özeti ({filtered.length} öğrenci):
          </span>
          <span className="font-semibold text-slate-700">
            Toplam Anlaşma:{" "}
            <strong className="text-slate-900">
              {formatCurrencyBreakdown(totals.contracted, "0")
                .map((x) => x.formatted)
                .join(" + ")}
            </strong>
          </span>
          <span className="font-semibold text-emerald-700">
            Tahsil Edilen:{" "}
            <strong>
              {formatCurrencyBreakdown(totals.paid, "0")
                .map((x) => x.formatted)
                .join(" + ")}
            </strong>
          </span>
          <span className="font-semibold text-rose-700">
            Kalan Alacak:{" "}
            <strong>
              {formatCurrencyBreakdown(totals.remaining, "0")
                .map((x) => x.formatted)
                .join(" + ")}
            </strong>
          </span>
        </div>
      </div>

      {/* Student Cari Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Seçili filtrelere uyan öğrenci cari kaydı bulunamadı.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  {[
                    "Öğrenci",
                    "Program",
                    "Anlaşma Tutarı",
                    "Tahsil Edilen",
                    "Kalan Borç",
                    "Tahsilat İlerlemesi",
                    "Durum",
                    "İşlemler",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((row) => {
                  const progStyle = PROGRAM_STYLES[row.program];
                  const progressPct =
                    row.totalInstallments > 0
                      ? Math.round(
                          (row.paidInstallments / row.totalInstallments) * 100,
                        )
                      : row.status === "COMPLETED"
                        ? 100
                        : 0;

                  return (
                    <tr
                      key={row.studentId}
                      className={`hover:bg-slate-50 ${
                        row.status === "OVERDUE" ? "bg-rose-50/25" : ""
                      }`}
                    >
                      <td className="px-4 py-3">
                        <Link
                          href={`/students/${row.studentId}`}
                          className="font-bold text-brand-900 hover:underline block"
                        >
                          {row.studentName}
                        </Link>
                        <span className="text-[11px] text-slate-500">
                          {row.advisorName || "Danışman atanmamış"}
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[10px] font-bold ${progStyle.badge}`}
                        >
                          {PROGRAM_LABELS[row.program]}
                        </span>
                      </td>

                      <td className="px-4 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                        {row.currencyStats.length === 0 ? (
                          <span className="text-slate-400 font-sans font-normal">
                            Plan yok
                          </span>
                        ) : (
                          row.currencyStats.map((cs) => (
                            <div key={cs.currency}>
                              {formatMoney(cs.contracted, cs.currency)}
                            </div>
                          ))
                        )}
                      </td>

                      <td className="px-4 py-3 font-mono font-bold text-emerald-700 whitespace-nowrap">
                        {row.currencyStats.length === 0 ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          row.currencyStats.map((cs) => (
                            <div key={cs.currency}>
                              {formatMoney(cs.paid, cs.currency)}
                            </div>
                          ))
                        )}
                      </td>

                      <td className="px-4 py-3 font-mono font-black whitespace-nowrap">
                        {row.currencyStats.length === 0 ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          row.currencyStats.map((cs) => (
                            <div
                              key={cs.currency}
                              className={
                                cs.remaining > 0.01
                                  ? "text-rose-600"
                                  : "text-slate-400"
                              }
                            >
                              {formatMoney(cs.remaining, cs.currency)}
                            </div>
                          ))
                        )}
                      </td>

                      <td className="px-4 py-3 min-w-[140px]">
                        {row.totalInstallments > 0 ? (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-bold text-slate-600">
                              <span>
                                {row.paidInstallments}/{row.totalInstallments} taksit
                              </span>
                              <span>%{progressPct}</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  row.status === "COMPLETED"
                                    ? "bg-emerald-500"
                                    : row.status === "OVERDUE"
                                      ? "bg-rose-500"
                                      : "bg-brand-700"
                                }`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                            {row.nextDueDate && row.status !== "COMPLETED" && (
                              <div className="text-[10px] text-slate-500">
                                Sonraki vade:{" "}
                                <LocalDateTime
                                  value={row.nextDueDate}
                                  variant="date"
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.status === "COMPLETED" ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Tamamlandı
                          </span>
                        ) : row.status === "OVERDUE" ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                            <AlertTriangle className="h-3 w-3" />
                            {row.overdueCount} Geciken
                          </span>
                        ) : row.status === "DEBTOR" ? (
                          <span className="inline-flex items-center rounded-lg bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Açık Bakiye
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                            Plan Oluşturulmadı
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {row.currencyStats.length > 0 && (
                            <Link
                              href={`/students/${row.studentId}/makbuz`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                            >
                              <Receipt className="h-3.5 w-3.5 text-brand-700" />
                              Makbuz
                            </Link>
                          )}
                          <Link
                            href={`/students/${row.studentId}`}
                            className="inline-flex items-center gap-0.5 rounded-lg bg-brand-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-brand-800"
                          >
                            Detay
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
