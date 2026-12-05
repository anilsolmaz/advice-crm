"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSubmitGuard } from "@/lib/hooks/useSubmitGuard";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Percent,
  Plus,
  Trash2,
  Building2,
  X,
} from "lucide-react";
import {
  createAccountingEntry,
  deleteAccountingEntry,
  type AccountingEntryInput,
} from "@/actions/crm/accounting";
import { LocalDateTime } from "@/components/common/LocalDateTime";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/currency";
import type { Currency } from "@/types/crm";
import { CURRENCY_SYMBOLS } from "@/types/crm";

export interface AccountingEntryRow {
  id: string;
  type: string;
  category: string;
  studentId: string | null;
  studentName: string | null;
  partnerSchoolId: string | null;
  partnerSchoolName: string | null;
  partnerSchoolCountry: string | null;
  advisorId: string | null;
  advisorName: string | null;
  description: string;
  amount: number;
  currency: Currency;
  paymentMethod: string | null;
  originalCurrency?: string | null;
  originalAmount?: number | null;
  exchangeRate?: number | null;
  weeksSold: number | null;
  grossAmount: number | null;
  netAmount: number | null;
  transactionDate: string;
  isPaid: boolean;
  notes: string | null;
}

interface Props {
  entries: AccountingEntryRow[];
  students: { id: string; fullName: string }[];
  schools: { id: string; name: string; country: string }[];
  advisors: { id: string; fullName: string }[];
}

export default function AccountingClient({
  entries,
  students,
  schools,
  advisors,
}: Props) {
  const [activeTab, setActiveTab] = useState<"LEDGER" | "SCHOOL_REPORT">(
    "LEDGER",
  );
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [schoolFilter, setSchoolFilter] = useState("ALL");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [advisorFilter, setAdvisorFilter] = useState("ALL");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const createGuard = useSubmitGuard();
  const deleteGuard = useSubmitGuard();

  const [form, setForm] = useState<AccountingEntryInput>({
    type: "INCOME",
    category: "TUITION",
    studentId: "",
    partnerSchoolId: "",
    advisorId: "",
    description: "",
    amount: 1000,
    currency: "USD",
    paymentMethod: "BANK_TRANSFER",
    weeksSold: null,
    grossAmount: null,
    netAmount: null,
    isPaid: true,
  });

  const CURRENCY_ORDER: Currency[] = ["USD", "EUR", "GBP", "TRY"];

  function channelMatches(e: AccountingEntryRow): boolean {
    if (channelFilter === "ALL") return true;
    const pm = e.paymentMethod || "BANK_TRANSFER";
    if (channelFilter === "CASH") {
      return pm === "CASH" || pm === "CASH_ELDEN";
    }
    return pm === channelFilter;
  }

  function sumByCurrency(
    rows: AccountingEntryRow[],
    getAmt: (r: AccountingEntryRow) => number,
  ): Partial<Record<Currency, number>> {
    const map: Partial<Record<Currency, number>> = {};
    for (const r of rows) {
      const val = Number(getAmt(r)) || 0;
      if (!Number.isFinite(val) || val === 0) continue;
      map[r.currency] = Math.round(((map[r.currency] ?? 0) + val) * 100) / 100;
    }
    return map;
  }

  function formatCurrencyEntries(
    map: Partial<Record<Currency, number>>,
    emptyLabel = "$0",
  ): { currency: Currency; formatted: string; raw: number }[] {
    const list = CURRENCY_ORDER.filter(
      (c) => Math.abs(map[c] ?? 0) > 0.001,
    ).map((c) => {
      const val = map[c] ?? 0;
      const sign = val < 0 ? "-" : "";
      const absStr = Math.abs(val).toLocaleString("tr-TR", {
        minimumFractionDigits: Math.abs(val) % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
      });
      return { currency: c, formatted: `${sign}${CURRENCY_SYMBOLS[c]}${absStr}`, raw: val };
    });
    if (list.length === 0) {
      return [{ currency: "USD", formatted: emptyLabel, raw: 0 }];
    }
    return list;
  }

  const channelEntries = entries.filter(channelMatches);

  const incomeByCurrency = sumByCurrency(
    channelEntries.filter((e) => e.type === "INCOME"),
    (e) => e.amount,
  );
  const expenseByCurrency = sumByCurrency(
    channelEntries.filter((e) => e.type === "EXPENSE"),
    (e) => e.amount,
  );
  const commissionByCurrency = sumByCurrency(
    channelEntries.filter((e) => e.type === "COMMISSION"),
    (e) => e.amount,
  );

  const netByCurrency: Partial<Record<Currency, number>> = {};
  for (const c of CURRENCY_ORDER) {
    const net =
      (incomeByCurrency[c] ?? 0) +
      (commissionByCurrency[c] ?? 0) -
      (expenseByCurrency[c] ?? 0);
    if (Math.abs(net) > 0.001) {
      netByCurrency[c] = Math.round(net * 100) / 100;
    }
  }

  const filteredLedger = channelEntries.filter((e) => {
    if (typeFilter !== "ALL" && e.type !== typeFilter) return false;
    return true;
  });

  const bankCount = entries.filter(
    (e) => (e.paymentMethod || "BANK_TRANSFER") === "BANK_TRANSFER",
  ).length;
  const cashCount = entries.filter(
    (e) => e.paymentMethod === "CASH" || e.paymentMethod === "CASH_ELDEN",
  ).length;
  const cardCount = entries.filter(
    (e) => e.paymentMethod === "CREDIT_CARD",
  ).length;

  // School-Week Sales Report Filtering (§8)
  const schoolReportRows = entries.filter((e) => {
    if (!e.partnerSchoolId && !e.weeksSold) return false;
    if (schoolFilter !== "ALL" && e.partnerSchoolId !== schoolFilter)
      return false;
    if (countryFilter !== "ALL" && e.partnerSchoolCountry !== countryFilter)
      return false;
    if (advisorFilter !== "ALL" && e.advisorId !== advisorFilter) return false;
    return true;
  });

  const totalWeeksSold = schoolReportRows.reduce(
    (s, r) => s + (r.weeksSold || 0),
    0,
  );
  const grossByCurrency = sumByCurrency(
    schoolReportRows,
    (r) => r.grossAmount || r.amount || 0,
  );
  const netSalesByCurrency = sumByCurrency(
    schoolReportRows,
    (r) => r.netAmount || 0,
  );
  const schoolCommByCurrency = sumByCurrency(schoolReportRows, (r) => r.amount);

  const countries = Array.from(
    new Set(schools.map((s) => s.country).filter(Boolean)),
  );

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    void createGuard.runGuarded(async () => {
      const res = await createAccountingEntry(form);
      if (res.success) {
        setIsAddOpen(false);
        setForm({ ...form, description: "", amount: 1000 });
        router.refresh();
      } else {
        alert(res.error);
      }
    });
  }

  function handleDelete(id: string) {
    if (!confirm("Bu muhasebe kaydını silmek istediğinize emin misiniz?"))
      return;
    void deleteGuard.runGuarded(async () => {
      const res = await deleteAccountingEntry(id);
      if (res.success) {
        router.refresh();
      } else {
        alert(res.error);
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
              ● Taksit tahsilatları iki ekrana otomatik işlenir
            </span>
          </div>
          <h1 className="text-2xl font-bold text-brand-900 flex items-center gap-2">
            <Wallet className="h-6 w-6 text-emerald-600" />
            Muhasebe, Komisyon &amp; Okul-Hafta Satış Raporu
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Öğrenci tahsilatları (Alınan), kurum/sponsor ödemeleri (Verilen), WAT konaklama komisyonları ve Dil Okulu Gross/Net hafta raporları.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/accounting/ledger"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Çift Taraflı Defter v2 →
          </Link>
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-brand-900 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-brand-800"
          >
            <Plus className="h-4 w-4 text-emerald-400" />
            Yeni Gelir / Gider / Komisyon Ekle
          </button>
        </div>
      </div>

      {/* 4 Summary Metric Cards (strictly separated per currency) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase text-emerald-800">
              Alınan (Tahsilat / Gelir)
              {channelFilter !== "ALL" && (
                <span className="ml-1 text-[10px] font-semibold text-emerald-700">
                  · {channelFilter === "BANK_TRANSFER" ? "Banka" : channelFilter === "CASH" ? "Nakit" : "Kart"}
                </span>
              )}
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-600 shrink-0" />
          </div>
          <div className="mt-2 space-y-0.5">
            {formatCurrencyEntries(incomeByCurrency).map((item) => (
              <p key={item.currency} className="text-xl sm:text-2xl font-black text-emerald-950 leading-tight">
                {item.formatted}
              </p>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase text-rose-800">
              Verilen (Gider / Ödeme)
            </span>
            <TrendingDown className="h-4 w-4 text-rose-600 shrink-0" />
          </div>
          <div className="mt-2 space-y-0.5">
            {formatCurrencyEntries(expenseByCurrency).map((item) => (
              <p key={item.currency} className="text-xl sm:text-2xl font-black text-rose-950 leading-tight">
                {item.formatted}
              </p>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase text-brand-800">
              Komisyon Gelirleri (Okul + WAT)
            </span>
            <Percent className="h-4 w-4 text-brand-600 shrink-0" />
          </div>
          <div className="mt-2 space-y-0.5">
            {formatCurrencyEntries(commissionByCurrency).map((item) => (
              <p key={item.currency} className="text-xl sm:text-2xl font-black text-brand-950 leading-tight">
                {item.formatted}
              </p>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-brand-900 p-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase text-sky-300">
              Net Kasa / Bakiye
            </span>
            <Wallet className="h-4 w-4 text-sky-400 shrink-0" />
          </div>
          <div className="mt-2 space-y-0.5">
            {formatCurrencyEntries(netByCurrency).map((item) => (
              <p key={item.currency} className="text-xl sm:text-2xl font-black text-white leading-tight">
                {item.formatted}
              </p>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs: Ledger vs School-Week Sales Report */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("LEDGER")}
          className={`border-b-2 px-4 py-3 text-xs sm:text-sm font-bold transition-colors ${
            activeTab === "LEDGER"
              ? "border-brand-900 text-brand-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Alınan / Verilen / Komisyon Hareketleri ({entries.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("SCHOOL_REPORT")}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-3 text-xs sm:text-sm font-bold transition-colors ${
            activeTab === "SCHOOL_REPORT"
              ? "border-brand-700 text-brand-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Building2 className="h-4 w-4" />
          Okul-Hafta Satış Raporu (Gross / Net / Hafta)
        </button>
      </div>

      {/* TAB 1: LEDGER */}
      {activeTab === "LEDGER" && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { k: "ALL", label: "Tüm Hareketler" },
                { k: "INCOME", label: "Alınan (Gelir)" },
                { k: "EXPENSE", label: "Verilen (Gider)" },
                { k: "COMMISSION", label: "Komisyonlar (WAT Konaklama & Okul)" },
              ].map((t) => (
                <button
                  key={t.k}
                  type="button"
                  onClick={() => setTypeFilter(t.k)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    typeFilter === t.k
                      ? "bg-brand-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-50 border border-slate-200 p-1">
              {[
                { k: "ALL", label: `Tüm Kanallar (${entries.length})` },
                { k: "BANK_TRANSFER", label: `Banka (${bankCount})` },
                { k: "CASH", label: `Nakit (${cashCount})` },
                { k: "CREDIT_CARD", label: `Kart (${cardCount})` },
              ].map((ch) => (
                <button
                  key={ch.k}
                  type="button"
                  onClick={() => setChannelFilter(ch.k)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    channelFilter === ch.k
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-600 hover:bg-white"
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  {[
                    "Tarih",
                    "Tür & Kategori",
                    "Ödeme Kanalı",
                    "Açıklama",
                    "Öğrenci / Okul",
                    "Danışman",
                    "Tutar",
                    "",
                  ].map((c) => (
                    <th
                      key={c}
                      className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500"
                    >
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLedger.map((e) => {
                  const pm = e.paymentMethod || "BANK_TRANSFER";
                  const pmLabel = PAYMENT_METHOD_LABELS[pm] || pm;
                  return (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap font-mono text-xs">
                      <LocalDateTime value={e.transactionDate} variant="datetime-short" />
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          e.type === "INCOME"
                            ? "bg-emerald-100 text-emerald-800"
                            : e.type === "EXPENSE"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-brand-100 text-brand-800"
                        }`}
                      >
                        {e.type === "INCOME"
                          ? "ALINAN (GELİR)"
                          : e.type === "EXPENSE"
                          ? "VERİLEN (GİDER)"
                          : "KOMİSYON"}
                      </span>
                      <span className="ml-1.5 text-[10px] text-slate-500 font-semibold">
                        {e.category}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          pm === "CASH" || pm === "CASH_ELDEN"
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : pm === "CREDIT_CARD"
                            ? "bg-purple-50 text-purple-800 border border-purple-200"
                            : "bg-sky-50 text-sky-800 border border-sky-200"
                        }`}
                      >
                        {pmLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {e.description}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {e.studentName || e.partnerSchoolName || "Genel"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {e.advisorName || "—"}
                    </td>
                    <td className="px-4 py-3 font-mono font-black text-sm">
                      <span
                        className={
                          e.type === "EXPENSE"
                            ? "text-rose-600"
                            : "text-emerald-700"
                        }
                      >
                        {e.type === "EXPENSE" ? "-" : "+"}
                        {CURRENCY_SYMBOLS[e.currency]}
                        {e.amount.toLocaleString()}
                      </span>
                      {e.originalAmount &&
                        e.originalCurrency &&
                        e.originalCurrency !== e.currency && (
                          <p className="font-sans text-[10px] font-semibold text-slate-500 mt-0.5">
                            {e.originalAmount.toLocaleString("tr-TR")} {e.originalCurrency} · Kur:{" "}
                            {e.exchangeRate || 1}
                          </p>
                        )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={deleteGuard.isSubmitting}
                        onClick={() => handleDelete(e.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: SCHOOL-WEEK SALES REPORT (§8) */}
      {activeTab === "SCHOOL_REPORT" && (
        <div className="space-y-4">
          {/* Filters */}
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

            <div className="ml-auto flex items-center gap-4 text-xs">
              <span className="rounded-xl bg-brand-50 px-3 py-1.5 font-black text-brand-900">
                Toplam Satılan Hafta: {totalWeeksSold} Hafta
              </span>
              <span className="rounded-xl bg-emerald-50 px-3 py-1.5 font-black text-emerald-900">
                Toplam Gross: {formatCurrencyEntries(grossByCurrency, "€0").map((x) => x.formatted).join(" + ")} · Net:{" "}
                {formatCurrencyEntries(netSalesByCurrency, "€0").map((x) => x.formatted).join(" + ")} · Komisyon:{" "}
                {formatCurrencyEntries(schoolCommByCurrency, "€0").map((x) => x.formatted).join(" + ")}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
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
                        ? `${CURRENCY_SYMBOLS[r.currency]}${r.grossAmount.toLocaleString()}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-slate-600">
                      {r.netAmount
                        ? `${CURRENCY_SYMBOLS[r.currency]}${r.netAmount.toLocaleString()}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 font-mono font-black text-emerald-700">
                      {CURRENCY_SYMBOLS[r.currency]}
                      {r.amount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Accounting Entry Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between bg-brand-900 px-6 py-4 text-white">
              <h3 className="text-sm font-bold">
                Yeni Muhasebe &amp; Komisyon Kaydı Ekle
              </h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Hareket Türü
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        type: e.target.value as
                          | "INCOME"
                          | "EXPENSE"
                          | "COMMISSION",
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="INCOME">Alınan (Gelir / Tahsilat)</option>
                    <option value="EXPENSE">Verilen (Gider / Ödeme)</option>
                    <option value="COMMISSION">Komisyon Geliri</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Kategori
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="TUITION">Program / Eğitim Ücreti</option>
                    <option value="SCHOOL_COMMISSION">
                      Partner Okul Komisyonu
                    </option>
                    <option value="ACCOMMODATION_COMMISSION">
                      WAT Konaklama Komisyonu
                    </option>
                    <option value="VISA_FEE">Vize / SEVIS / Harç</option>
                    <option value="SPONSOR_PAYMENT">Sponsor Ödemesi</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold text-slate-700">
                    Açıklama *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="Örn: WAT 2. Taksit Tahsilatı / EC Dublin 12 Hafta Komisyonu"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Tutar *
                  </label>
                  <input
                    type="number"
                    required
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Para Birimi
                  </label>
                  <select
                    value={form.currency}
                    onChange={(e) =>
                      setForm({ ...form, currency: e.target.value as Currency })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="TRY">TRY (₺)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold text-slate-700">
                    Ödeme Kanalı (Banka / Nakit)
                  </label>
                  <select
                    value={form.paymentMethod || "BANK_TRANSFER"}
                    onChange={(e) =>
                      setForm({ ...form, paymentMethod: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="BANK_TRANSFER">Banka (Havale / EFT)</option>
                    <option value="CASH">Nakit (Kasa)</option>
                    <option value="CREDIT_CARD">Kredi Kartı / POS</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Öğrenci (Opsiyonel)
                  </label>
                  <select
                    value={form.studentId || ""}
                    onChange={(e) =>
                      setForm({ ...form, studentId: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="">Seçilmedi</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Partner Okul (Opsiyonel)
                  </label>
                  <select
                    value={form.partnerSchoolId || ""}
                    onChange={(e) =>
                      setForm({ ...form, partnerSchoolId: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="">Seçilmedi</option>
                    {schools.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.name} ({sc.country})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Satılan Hafta Sayısı (Okul Raporu İçin)
                  </label>
                  <input
                    type="number"
                    value={form.weeksSold ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, weeksSold: e.target.value })
                    }
                    placeholder="Örn: 12"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Danışman
                  </label>
                  <select
                    value={form.advisorId || ""}
                    onChange={(e) =>
                      setForm({ ...form, advisorId: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="">Seçilmedi</option>
                    {advisors.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={isPending || createGuard.isSubmitting}
                  className="rounded-xl bg-brand-900 px-5 py-2 font-bold text-white disabled:opacity-50"
                >
                  {isPending || createGuard.isSubmitting ? "Kaydediliyor…" : "Kaydı Ekle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
