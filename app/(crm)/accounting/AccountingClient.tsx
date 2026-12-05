// app/(crm)/accounting/AccountingClient.tsx
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Building2,
  Download,
  Clock,
  Users,
  Landmark,
  ArrowRight,
  AlertTriangle,
  Receipt,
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
import { StudentCariTab } from "@/components/crm/accounting/StudentCariTab";
import { AccountsTab } from "@/components/crm/accounting/AccountsTab";
import { AddAccountingEntryModal } from "@/components/crm/accounting/AddAccountingEntryModal";
import type {
  AccountingEntryRow,
  AccountingInstallmentRow,
  FinancialAccountRow,
  StudentCariRow,
} from "@/components/crm/accounting/types";

type ActiveTab =
  | "RECEIVABLES"
  | "LEDGER"
  | "STUDENT_CARI"
  | "ACCOUNTS"
  | "SCHOOL_REPORT";

interface Props {
  serverNowIso: string;
  entries: AccountingEntryRow[];
  installments: AccountingInstallmentRow[];
  studentSummaries: StudentCariRow[];
  financialAccounts: FinancialAccountRow[];
  students: { id: string; fullName: string }[];
  schools: { id: string; name: string; country: string }[];
  advisors: { id: string; fullName: string }[];
}

export default function AccountingClient({
  serverNowIso,
  entries,
  installments,
  studentSummaries,
  financialAccounts,
  students,
  schools,
  advisors,
}: Props) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("RECEIVABLES");
  const [receivablesSignal, setReceivablesSignal] = useState<{
    status: ReceivableFilterStatus;
    seq: number;
  } | null>(null);

  const [schoolFilter, setSchoolFilter] = useState("ALL");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [advisorFilter, setAdvisorFilter] = useState("ALL");
  const [isAddOpen, setIsAddOpen] = useState(false);

  // ── KPI Calculations (Strictly separated by Currency — zero cross-currency mixing)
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

  // All Student Installment Receivables & Paid Plan Totals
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

  const planPaidByCurrency = useMemo(
    () =>
      sumByCurrency(
        installments.filter((i) => i.paidAmount > 0.01),
        (i) => i.currency,
        (i) => i.paidAmount,
      ),
    [installments],
  );

  const debtorCount = useMemo(
    () =>
      studentSummaries.filter(
        (s) => s.status === "OVERDUE" || s.status === "DEBTOR",
      ).length,
    [studentSummaries],
  );

  const activeAccountCount = useMemo(
    () => financialAccounts.filter((a) => a.isActive).length,
    [financialAccounts],
  );

  // School-Week Sales Report Filtering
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
              ● Taksit &amp; Kasa hareketleri çift taraflı defterle tam senkron
            </span>
            <LocalTimezoneBadge />
          </div>
          <h1 className="text-2xl font-bold text-brand-900 flex items-center gap-2">
            <Wallet className="h-6 w-6 text-emerald-600" />
            Finans &amp; Muhasebe Yönetim Merkezi
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Açık taksit alacakları, öğrenci cari özetleri, kasa/banka hareketleri ve okul-hafta komisyon raporları tek ekranda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/accounting/export"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            Excel İndir (.xlsx)
          </a>
          <Link
            href="/accounting/ledger"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Yevmiye &amp; Dönem Kilidi
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-brand-900 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-brand-800"
          >
            <Plus className="h-4 w-4 text-emerald-400" />
            Yeni Hareket Ekle
          </button>
        </div>
      </div>

      {/* 4 Executive KPI Cards (strictly separated per currency) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Kasa/Banka Alınan + Öğrenci Planlarından Toplam Tahsilat şeffaflığı */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase text-emerald-800">
                Kasa &amp; Banka Tahsilat (Alınan)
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
          <p className="mt-2.5 pt-2 border-t border-emerald-200/70 text-[10px] font-semibold text-emerald-800">
            Tüm öğrenci planlarında toplam ödenen:{" "}
            <strong className="font-bold">
              {formatCurrencyBreakdown(planPaidByCurrency, "0")
                .map((x) => x.formatted)
                .join(" + ")}
            </strong>
          </p>
        </div>

        {/* Card 2: Giderler & Komisyonlar */}
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase text-rose-800">
                Verilen (Gider / Ödeme)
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
          <p className="mt-2.5 pt-2 border-t border-rose-200/70 text-[10px] font-semibold text-brand-800">
            Komisyon gelirleri:{" "}
            <strong className="font-bold">
              {formatCurrencyBreakdown(commissionByCurrency)
                .map((x) => x.formatted)
                .join(" + ")}
            </strong>
          </p>
        </div>

        {/* Card 3: Net Kasa */}
        <div className="rounded-2xl border border-brand-800 bg-brand-900 p-4 text-white flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase text-sky-300">
                Net Kasa / Bakiye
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
          </div>
          <p className="mt-2.5 pt-2 border-t border-brand-800 text-[10px] font-medium text-brand-200">
            {entries.length} muhasebe hareketi · {activeAccountCount} aktif hesap
          </p>
        </div>

        {/* Card 4: Bekleyen Alacaklar (Açık Taksitler) */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase text-amber-900">
                Bekleyen Alacaklar ({openInstallments.length} Taksit)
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
          </div>
          <div className="mt-2.5 pt-2 border-t border-amber-200/70">
            {overdueInstallments.length > 0 ? (
              <button
                type="button"
                onClick={jumpToOverdueReceivables}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-700"
              >
                <AlertTriangle className="h-3 w-3" />
                {overdueInstallments.length} Geciken Taksit →
              </button>
            ) : (
              <span className="text-[10px] font-semibold text-emerald-700">
                ✓ Vadesi geçmiş taksit bulunmuyor
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 5-Tab Command Center Navigation */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("RECEIVABLES")}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-3 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
            activeTab === "RECEIVABLES"
              ? "border-brand-900 text-brand-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Receipt className="h-4 w-4" />
          Tahsilat &amp; Alacaklar ({openInstallments.length})
          {overdueInstallments.length > 0 && (
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-700">
              {overdueInstallments.length} gecikmiş
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("LEDGER")}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-3 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
            activeTab === "LEDGER"
              ? "border-brand-900 text-brand-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Wallet className="h-4 w-4" />
          Kasa &amp; Banka Hareketleri ({entries.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("STUDENT_CARI")}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-3 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
            activeTab === "STUDENT_CARI"
              ? "border-brand-900 text-brand-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="h-4 w-4" />
          Öğrenci Cari Hesapları ({debtorCount} borçlu / {studentSummaries.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("ACCOUNTS")}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-3 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
            activeTab === "ACCOUNTS"
              ? "border-brand-900 text-brand-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Landmark className="h-4 w-4" />
          Kasa &amp; Banka Hesapları
          {financialAccounts.length === 0 ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
              Kurulum
            </span>
          ) : (
            <span className="text-[11px] font-semibold text-slate-400">
              ({activeAccountCount})
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("SCHOOL_REPORT")}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-3 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
            activeTab === "SCHOOL_REPORT"
              ? "border-brand-700 text-brand-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Building2 className="h-4 w-4" />
          Okul-Hafta &amp; Komisyon
        </button>
      </div>

      {/* TAB 1: RECEIVABLES & INSTALLMENT COLLECTION */}
      {activeTab === "RECEIVABLES" && (
        <ReceivablesTab
          installments={installments}
          financialAccounts={financialAccounts}
          advisors={advisors}
          serverNowIso={serverNowIso}
          externalStatusSignal={receivablesSignal}
        />
      )}

      {/* TAB 2: CASHFLOW & BANK LEDGER */}
      {activeTab === "LEDGER" && (
        <CashflowTab entries={entries} serverNowIso={serverNowIso} />
      )}

      {/* TAB 3: STUDENT CARI SUMMARIES */}
      {activeTab === "STUDENT_CARI" && (
        <StudentCariTab
          studentSummaries={studentSummaries}
          advisors={advisors}
        />
      )}

      {/* TAB 4: BANK & CASH ACCOUNTS */}
      {activeTab === "ACCOUNTS" && (
        <AccountsTab
          financialAccounts={financialAccounts}
          entries={entries}
        />
      )}

      {/* TAB 5: SCHOOL-WEEK SALES REPORT */}
      {activeTab === "SCHOOL_REPORT" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <select
              value={schoolFilter}
              onChange={(e) => setSchoolFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800"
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
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800"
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
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800"
            >
              <option value="ALL">Tüm Danışmanlar</option>
              {advisors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.fullName}
                </option>
              ))}
            </select>

            <div className="ml-auto flex flex-wrap items-center gap-3 text-xs">
              <span className="rounded-xl bg-brand-50 px-3 py-1.5 font-black text-brand-900">
                Toplam Satılan Hafta: {totalWeeksSold} Hafta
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
                Henüz partner okul komisyonu / satılan hafta kaydı bulunmuyor.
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
                        "Satılan Hafta",
                        "Gross Invoice",
                        "Net Invoice",
                        "Kazanılan Komisyon",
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

      {/* Add Manual Accounting Entry Modal */}
      {isAddOpen && (
        <AddAccountingEntryModal
          students={students}
          schools={schools}
          advisors={advisors}
          financialAccounts={financialAccounts}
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
