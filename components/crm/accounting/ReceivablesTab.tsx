// components/crm/accounting/ReceivablesTab.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Receipt,
  RotateCcw,
  Coins,
} from "lucide-react";
import type { Program } from "@prisma/client";
import { toggleInstallmentPaid } from "@/actions/crm/students";
import { LocalDateTime } from "@/components/common/LocalDateTime";
import {
  InstallmentCollectModal,
  type FinancialAccountOption,
} from "@/components/crm/students/InstallmentCollectModal";
import { useSubmitGuard } from "@/lib/hooks/useSubmitGuard";
import {
  PROGRAM_LABELS,
  formatCurrencyBreakdown,
  formatMoney,
  sumByCurrency,
} from "@/lib/accounting/currencySummary";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/currency";
import { PROGRAM_STYLES } from "@/types/crm";
import type { AccountingInstallmentRow } from "./types";

export type ReceivableFilterStatus = "OPEN" | "OVERDUE" | "PAID" | "ALL";

interface Props {
  installments: AccountingInstallmentRow[];
  financialAccounts: FinancialAccountOption[];
  externalStatusSignal?: { status: ReceivableFilterStatus; seq: number } | null;
}

export function ReceivablesTab({
  installments,
  financialAccounts,
  externalStatusSignal,
}: Props) {
  const router = useRouter();
  const revertGuard = useSubmitGuard();
  const [statusFilter, setStatusFilter] =
    useState<ReceivableFilterStatus>("OPEN");
  const [search, setSearch] = useState("");
  const [programFilter, setProgramFilter] = useState("ALL");
  const [collectTarget, setCollectTarget] =
    useState<AccountingInstallmentRow | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (externalStatusSignal) {
      setStatusFilter(externalStatusSignal.status);
    }
  }, [externalStatusSignal]);

  const counts = useMemo(() => {
    let overdue = 0;
    let open = 0;
    let paid = 0;
    for (const r of installments) {
      if (r.isPaid) {
        paid += 1;
      } else {
        open += 1;
        if (r.isOverdue) overdue += 1;
      }
    }
    return { overdue, open, paid, all: installments.length };
  }, [installments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR");
    return installments.filter((r) => {
      if (statusFilter === "OPEN" && r.isPaid) return false;
      if (statusFilter === "OVERDUE" && !r.isOverdue) return false;
      if (statusFilter === "PAID" && !r.isPaid) return false;
      if (programFilter !== "ALL" && r.program !== programFilter) return false;
      if (q) {
        const hay =
          `${r.studentName} ${r.paymentDescription} ${r.advisorName || ""}`.toLocaleLowerCase(
            "tr-TR",
          );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [installments, statusFilter, search, programFilter]);

  const isFiltered = programFilter !== "ALL" || search.trim().length > 0;
  const filteredRemainingMap = useMemo(
    () =>
      sumByCurrency(
        filtered.filter((r) => !r.isPaid),
        (r) => r.currency,
        (r) => r.remainingAmount,
      ),
    [filtered],
  );

  function handleRevertPaid(row: AccountingInstallmentRow) {
    if (
      !confirm(
        `${row.studentName} (#${row.sequence} taksit) tahsilatını geri almak istediğinize emin misiniz?`,
      )
    ) {
      return;
    }
    setFeedback(null);
    void revertGuard.runGuarded(async () => {
      const res = await toggleInstallmentPaid(row.id, false);
      if (res.success) {
        setFeedback({
          type: "success",
          text: `${row.studentName} #${row.sequence} taksit tahsilatı geri alındı.`,
        });
        router.refresh();
      } else {
        setFeedback({
          type: "error",
          text: res.error || "Tahsilat geri alınamadı.",
        });
      }
    });
  }

  return (
    <div className="space-y-3">
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2 text-xs font-bold ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-3 underline text-[11px]"
          >
            Kapat
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  k: "OPEN" as const,
                  label: `Açık (${counts.open})`,
                  active: "bg-brand-900 text-white",
                  idle: "bg-slate-100 text-slate-700 hover:bg-slate-200",
                },
                {
                  k: "OVERDUE" as const,
                  label: `Gecikenler (${counts.overdue})`,
                  active: "bg-rose-600 text-white",
                  idle: "bg-rose-50 text-rose-700 hover:bg-rose-100",
                },
                {
                  k: "PAID" as const,
                  label: `Ödenenler (${counts.paid})`,
                  active: "bg-emerald-600 text-white",
                  idle: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
                },
                {
                  k: "ALL" as const,
                  label: `Tümü (${counts.all})`,
                  active: "bg-slate-800 text-white",
                  idle: "bg-slate-100 text-slate-700 hover:bg-slate-200",
                },
              ]
            ).map((pill) => (
              <button
                key={pill.k}
                type="button"
                onClick={() => setStatusFilter(pill.k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  statusFilter === pill.k ? pill.active : pill.idle
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Öğrenci veya plan ara..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400"
              />
            </div>

            <select
              value={programFilter}
              onChange={(e) => setProgramFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="ALL">Tüm Programlar</option>
              {(Object.keys(PROGRAM_LABELS) as Program[]).map((p) => (
                <option key={p} value={p}>
                  {PROGRAM_LABELS[p]}
                </option>
              ))}
            </select>

            {isFiltered && statusFilter !== "PAID" && (
              <span className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-700">
                Kalan:{" "}
                {formatCurrencyBreakdown(filteredRemainingMap, "0")
                  .map((x) => x.formatted)
                  .join(" + ")}
              </span>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Seçili filtrelere uyan taksit bulunamadı.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  {[
                    "Öğrenci",
                    "Program",
                    "Plan & Taksit",
                    "Vade",
                    "Tutar / Kalan",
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
                  const isPartial = !row.isPaid && row.paidAmount > 0.01;
                  const pmLabel = row.paymentMethod
                    ? PAYMENT_METHOD_LABELS[row.paymentMethod] ||
                      row.paymentMethod
                    : null;

                  return (
                    <tr
                      key={row.id}
                      className={`hover:bg-slate-50 ${
                        row.isOverdue ? "bg-rose-50/25" : ""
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
                          {row.studentPaidCount}/{row.studentTotalCount} taksit
                          {row.advisorName ? ` · ${row.advisorName}` : ""}
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[10px] font-bold ${progStyle.badge}`}
                        >
                          {PROGRAM_LABELS[row.program]}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          #{row.sequence} Taksit
                        </div>
                        <div className="text-[11px] text-slate-500 max-w-[200px] truncate">
                          {row.paymentDescription}
                        </div>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-700">
                          <LocalDateTime value={row.dueDate} variant="date" />
                        </div>
                        {!row.isPaid && row.isOverdue && (
                          <span className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                            <AlertTriangle className="h-3 w-3" />
                            {Math.max(1, row.daysDelta)} gün gecikti
                          </span>
                        )}
                        {!row.isPaid &&
                          !row.isOverdue &&
                          row.daysDelta >= -14 && (
                            <span className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              <Clock className="h-3 w-3" />
                              {row.daysDelta === 0
                                ? "Bugün"
                                : `${Math.abs(row.daysDelta)} gün`}
                            </span>
                          )}
                      </td>

                      <td className="px-4 py-3 font-mono whitespace-nowrap">
                        <div className="font-bold text-slate-900">
                          {formatMoney(row.amount, row.currency)}
                        </div>
                        {!row.isPaid && row.paidAmount > 0.01 ? (
                          <div className="text-[11px] font-bold text-rose-600">
                            Kalan: {formatMoney(row.remainingAmount, row.currency)}
                          </div>
                        ) : row.isPaid ? (
                          <div className="text-[11px] font-semibold text-emerald-700">
                            Tahsil edildi
                          </div>
                        ) : null}
                      </td>

                      <td className="px-4 py-3">
                        {row.isPaid ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Ödendi
                          </span>
                        ) : isPartial ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Kısmi Ödendi
                          </span>
                        ) : row.isOverdue ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                            Gecikmiş
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            Bekliyor
                          </span>
                        )}
                        {pmLabel && row.paidAmount > 0 && (
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            {pmLabel}
                            {row.paidCurrency &&
                            row.paidOriginalAmt &&
                            row.paidCurrency !== row.currency
                              ? ` · ${row.paidOriginalAmt.toLocaleString("tr-TR")} ${row.paidCurrency}`
                              : ""}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {!row.isPaid ? (
                            <button
                              type="button"
                              onClick={() => setCollectTarget(row)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-2xs hover:bg-emerald-700"
                            >
                              <Coins className="h-3.5 w-3.5" />
                              Tahsilat Gir
                            </button>
                          ) : (
                            <>
                              <Link
                                href={`/students/${row.studentId}/makbuz`}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                              >
                                <Receipt className="h-3.5 w-3.5 text-brand-700" />
                                Makbuz
                              </Link>
                              <button
                                type="button"
                                disabled={revertGuard.isSubmitting}
                                onClick={() => handleRevertPaid(row)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Geri Al
                              </button>
                            </>
                          )}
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

      {collectTarget && (
        <InstallmentCollectModal
          installment={{
            id: collectTarget.id,
            sequence: collectTarget.sequence,
            amount: collectTarget.amount,
            currency: collectTarget.currency,
            paidAmount: collectTarget.paidAmount,
            isPaid: collectTarget.isPaid,
            paymentMethod: collectTarget.paymentMethod,
            notes: collectTarget.notes,
          }}
          financialAccounts={financialAccounts}
          onClose={() => setCollectTarget(null)}
          onSuccess={() => {
            const name = collectTarget.studentName;
            const seq = collectTarget.sequence;
            setCollectTarget(null);
            setFeedback({
              type: "success",
              text: `${name} (#${seq} taksit) tahsilatı kaydedildi.`,
            });
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
