// app/(crm)/accounting/AccountingClient.tsx
"use client";

import { useMemo, useState } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Building2,
  Download,
  Clock,
  AlertTriangle,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import type { Currency } from "@prisma/client";
import { LocalTimezoneBadge } from "@/components/common/LocalDateTime";
import {
  CURRENCY_ORDER,
  formatCurrencyBreakdown,
  formatMoney,
  sumByCurrency,
} from "@/lib/accounting/currencySummary";
import {
  ReceivablesTab,
  type ReceivableFilterStatus,
} from "@/components/crm/accounting/ReceivablesTab";
import { CashflowTab } from "@/components/crm/accounting/CashflowTab";
import { AddAccountingEntryModal } from "@/components/crm/accounting/AddAccountingEntryModal";
import { FinancialAuditPanel } from "@/components/crm/accounting/FinancialAuditPanel";
import type { FinancialAuditRow } from "@/lib/accounting/financialAudit";
import type { FinancialAccountOption } from "@/components/crm/students/InstallmentCollectModal";
import type {
  AccountingEntryRow,
  AccountingInstallmentRow,
} from "@/components/crm/accounting/types";

type ActiveTab = "LEDGER" | "RECEIVABLES" | "SCHOOL_REPORT" | "AUDIT";

interface Props {
  serverNowIso: string;
  entries: AccountingEntryRow[];
  installments: AccountingInstallmentRow[];
  financialAccounts: FinancialAccountOption[];
  students: { id: string; fullName: string }[];
  schools: { id: string; name: string; country: string }[];
  advisors: { id: string; fullName: string }[];
  isAdmin?: boolean;
  auditEvents?: FinancialAuditRow[];
}

export default function AccountingClient({
  serverNowIso,
  entries,
  installments,
  financialAccounts,
  students,
  schools,
  advisors,
  isAdmin = false,
  auditEvents = [],
}: Props) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("LEDGER");
  const [receivablesSignal, setReceivablesSignal] = useState<{
    status: ReceivableFilterStatus;
    seq: number;
  } | null>(null);

  const [schoolFilter, setSchoolFilter] = useState("ALL");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [advisorFilter, setAdvisorFilter] = useState("ALL");
  const [isAddOpen, setIsAddOpen] = useState(false);

  const incomeByCurrency = useMemo(
    () =>
      sumByCurrency(
        entries.filter((e) => e.type === "INCOME"),
        (e) => e.currency,
        (e) => e.amount,
      ),
    [entries],
  );

  const expenseByCurrency = useMemo(
    () =>
      sumByCurrency(
        entries.filter((e) => e.type === "EXPENSE"),
        (e) => e.currency,
        (e) => e.amount,
      ),
    [entries],
  );

  const commissionByCurrency = useMemo(
    () =>
      sumByCurrency(
        entries.filter((e) => e.type === "COMMISSION"),
        (e) => e.currency,
        (e) => e.amount,
      ),
    [entries],
  );

  const hasCommission = Object.keys(commissionByCurrency).length > 0;

  const netByCurrency = useMemo(() => {
    const map: Partial<Record<Currency, number>> = {};
    for (const c of CURRENCY_ORDER) {
      const net =
        (incomeByCurrency[c] ?? 0) +
        (commissionByCurrency[c] ?? 0) -
        (expenseByCurrency[c] ?? 0);
      if (Math.abs(net) > 0.001) {
        map[c] = Math.round(net * 100) / 100;
      }
    }
    return map;
  }, [incomeByCurrency, commissionByCurrency, expenseByCurrency]);

  const openInstallments = useMemo(
    () => installments.filter((i) => !i.isPaid && i.remainingAmount > 0.01),
    [installments],
  );
  const overdueInstallments = useMemo(
    () => openInstallments.filter((i) => i.isOverdue),
    [openInstallments],
  );

  const pendingReceivablesByCurrency = useMemo(
    () =>
      sumByCurrency(
        openInstallments,
        (i) => i.currency,
        (i) => i.remainingAmount,
      ),
    [openInstallments],
  );

  const schoolReportRows = useMemo(
    () =>
      entries.filter((e) => {
        if (!e.partnerSchoolId && !e.weeksSold) return false;
        if (schoolFilter !== "ALL" && e.partnerSchoolId !== schoolFilter) {
          return false;
        }
        if (
          countryFilter !== "ALL" &&
          e.partnerSchoolCountry !== countryFilter
        ) {
          return false;
        }
        if (advisorFilter !== "ALL" && e.advisorId !== advisorFilter) {
          return false;
        }
        return true;
      }),
    [entries, schoolFilter, countryFilter, advisorFilter],
  );

  const totalWeeksSold = schoolReportRows.reduce(
    (s, r) => s + (r.weeksSold || 0),
    0,
  );
  const grossByCurrency = sumByCurrency(
    schoolReportRows,
    (r) => r.currency,
    (r) => r.grossAmount || r.amount || 0,
  );
  const netSalesByCurrency = sumByCurrency(
    schoolReportRows,
    (r) => r.currency,
    (r) => r.netAmount || 0,
  );
  const schoolCommByCurrency = sumByCurrency(
    schoolReportRows,
    (r) => r.currency,
    (r) => r.amount,
  );

  const countries = Array.from(
    new Set(schools.map((s) => s.country).filter(Boolean)),
  );

  function jumpToOverdueReceivables() {
    setActiveTab("RECEIVABLES");
    setReceivablesSignal((prev) => ({
      status: "OVERDUE",
      seq: (prev?.seq ?? 0) + 1,
    }));
  }

  return (
    <div className="space-y-5">
      {/* Clean Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-900 flex items-center gap-2">
            <Wallet className="h-6 w-6 text-emerald-600" />
            Muhasebe
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Kasa hareketleri, açık taksit alacakları ve okul komisyonları.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LocalTimezoneBadge />
          <a
            href="/api/accounting/export"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            Excel İndir
          </a>
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-brand-900 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-brand-800"
          >
            <Plus className="h-4 w-4 text-emerald-400" />
            Yeni Kayıt
          </button>
        </div>
      </div>

      {/* 4 Crisp KPI Cards (Strictly separated per currency) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase text-emerald-800">
              Alınan (Gelir)
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-600 shrink-0" />
          </div>
          <div className="mt-2 space-y-0.5">
            {formatCurrencyBreakdown(incomeByCurrency).map((item) => (
              <p
                key={item.currency}
                className="text-xl sm:text-2xl font-black text-emerald-950 leading-tight font-mono"
              >
                {item.formatted}
              </p>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase text-rose-800">
              Verilen (Gider)
            </span>
            <TrendingDown className="h-4 w-4 text-rose-600 shrink-0" />
          </div>
          <div className="mt-2 space-y-0.5">
            {formatCurrencyBreakdown(expenseByCurrency).map((item) => (
              <p
                key={item.currency}
                className="text-xl sm:text-2xl font-black text-rose-950 leading-tight font-mono"
              >
                {item.formatted}
              </p>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-brand-800 bg-brand-900 p-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase text-sky-300">
              Net Bakiye
            </span>
            <Wallet className="h-4 w-4 text-sky-400 shrink-0" />
          </div>
          <div className="mt-2 space-y-0.5">
            {formatCurrencyBreakdown(netByCurrency).map((item) => (
              <p
                key={item.currency}
                className="text-xl sm:text-2xl font-black text-white leading-tight font-mono"
              >
                {item.formatted}
              </p>
            ))}
          </div>
          {hasCommission && (
            <p className="mt-2 text-[10px] font-medium text-brand-200">
              Komisyon:{" "}
              {formatCurrencyBreakdown(commissionByCurrency)
                .map((x) => x.formatted)
                .join(" + ")}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase text-amber-900">
              Bekleyen Alacak ({openInstallments.length})
            </span>
            <Clock className="h-4 w-4 text-amber-600 shrink-0" />
          </div>
          <div className="mt-2 space-y-0.5">
            {formatCurrencyBreakdown(pendingReceivablesByCurrency, "$0").map(
              (item) => (
                <p
                  key={item.currency}
                  className="text-xl sm:text-2xl font-black text-amber-950 leading-tight font-mono"
                >
                  {item.formatted}
                </p>
              ),
            )}
          </div>
          {overdueInstallments.length > 0 && (
            <button
              type="button"
              onClick={jumpToOverdueReceivables}
              className="mt-2 inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-rose-700"
            >
              <AlertTriangle className="h-3 w-3" />
              {overdueInstallments.length} geciken →
            </button>
          )}
        </div>
      </div>

      {/* 3 Non-Overlapping Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("LEDGER")}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
            activeTab === "LEDGER"
              ? "border-brand-900 text-brand-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Wallet className="h-4 w-4" />
          Kasa &amp; Hareketler ({entries.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("RECEIVABLES")}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
            activeTab === "RECEIVABLES"
              ? "border-brand-900 text-brand-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Receipt className="h-4 w-4" />
          Alacaklar &amp; Taksitler ({openInstallments.length})
          {overdueInstallments.length > 0 && (
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-700">
              {overdueInstallments.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("SCHOOL_REPORT")}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
            activeTab === "SCHOOL_REPORT"
              ? "border-brand-700 text-brand-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Building2 className="h-4 w-4" />
          Okul &amp; Komisyon
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab("AUDIT")}
            className={`flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
              activeTab === "AUDIT"
                ? "border-brand-900 text-brand-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Finansal Denetim
            <span className="rounded-full bg-brand-900 px-2 py-0.5 text-[10px] font-bold text-white">
              Admin
            </span>
          </button>
        )}
      </div>

      {activeTab === "LEDGER" && (
        <CashflowTab entries={entries} serverNowIso={serverNowIso} />
      )}

      {activeTab === "RECEIVABLES" && (
        <ReceivablesTab
          installments={installments}
          financialAccounts={financialAccounts}
          externalStatusSignal={receivablesSignal}
        />
      )}

      {isAdmin && activeTab === "AUDIT" && (
        <FinancialAuditPanel events={auditEvents} />
      )}

      {activeTab === "SCHOOL_REPORT" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <select
              value={schoolFilter}
              onChange={(e) => setSchoolFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <option value="ALL">Tüm Partner Okullar</option>
              {schools.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>

            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <option value="ALL">Tüm Ülkeler</option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={advisorFilter}
              onChange={(e) => setAdvisorFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <option value="ALL">Tüm Danışmanlar</option>
              {advisors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.fullName}
                </option>
              ))}
            </select>

            <div className="ml-auto flex flex-wrap items-center gap-2.5 text-xs">
              <span className="rounded-xl bg-brand-50 px-3 py-1.5 font-black text-brand-900">
                {totalWeeksSold} Hafta
              </span>
              <span className="rounded-xl bg-emerald-50 px-3 py-1.5 font-black text-emerald-900">
                Gross:{" "}
                {formatCurrencyBreakdown(grossByCurrency, "€0")
                  .map((x) => x.formatted)
                  .join(" + ")}{" "}
                · Net:{" "}
                {formatCurrencyBreakdown(netSalesByCurrency, "€0")
                  .map((x) => x.formatted)
                  .join(" + ")}{" "}
                · Komisyon:{" "}
                {formatCurrencyBreakdown(schoolCommByCurrency, "€0")
                  .map((x) => x.formatted)
                  .join(" + ")}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {schoolReportRows.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Henüz partner okul komisyonu kaydı bulunmuyor.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-brand-900 text-white">
                      {[
                        "Partner Okul",
                        "Ülke",
                        "Öğrenci",
                        "Danışman",
                        "Hafta",
                        "Gross",
                        "Net",
                        "Komisyon",
                      ].map((c) => (
                        <th
                          key={c}
                          className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider"
                        >
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {schoolReportRows.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-bold text-slate-900">
                          {r.partnerSchoolName || r.description}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {r.partnerSchoolCountry || "—"}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">
                          {r.studentName || "—"}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {r.advisorName || "—"}
                        </td>
                        <td className="px-4 py-3 font-black text-brand-700">
                          {r.weeksSold ? `${r.weeksSold} Hafta` : "—"}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-800">
                          {r.grossAmount
                            ? formatMoney(r.grossAmount, r.currency)
                            : "—"}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-600">
                          {r.netAmount
                            ? formatMoney(r.netAmount, r.currency)
                            : "—"}
                        </td>
                        <td className="px-4 py-3 font-mono font-black text-emerald-700">
                          {formatMoney(r.amount, r.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {isAddOpen && (
        <AddAccountingEntryModal
          students={students}
          schools={schools}
          advisors={advisors}
          defaultDateIso={serverNowIso}
          onClose={() => setIsAddOpen(false)}
          onSuccess={() => {
            setIsAddOpen(false);
            setActiveTab("LEDGER");
          }}
        />
      )}
    </div>
  );
}
