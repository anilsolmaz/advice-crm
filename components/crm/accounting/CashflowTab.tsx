// components/crm/accounting/CashflowTab.tsx
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Trash2, Calendar } from "lucide-react";
import type { Currency } from "@prisma/client";
import { deleteAccountingEntry } from "@/actions/crm/accounting";
import { LocalDateTime } from "@/components/common/LocalDateTime";
import { useSubmitGuard } from "@/lib/hooks/useSubmitGuard";
import {
  CATEGORY_LABELS,
  CURRENCY_ORDER,
  formatMoney,
} from "@/lib/accounting/currencySummary";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/currency";
import type { AccountingEntryRow } from "./types";

type DatePreset = "ALL" | "THIS_MONTH" | "LAST_MONTH" | "LAST_30_DAYS";

interface Props {
  entries: AccountingEntryRow[];
  serverNowIso: string;
}

export function CashflowTab({ entries, serverNowIso }: Props) {
  const router = useRouter();
  const deleteGuard = useSubmitGuard();

  const [typeFilter, setTypeFilter] = useState("ALL");
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [currencyFilter, setCurrencyFilter] = useState("ALL");
  const [datePreset, setDatePreset] = useState<DatePreset>("ALL");
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const serverNow = useMemo(() => new Date(serverNowIso), [serverNowIso]);

  const dateRangeBounds = useMemo(() => {
    const year = serverNow.getUTCFullYear();
    const month = serverNow.getUTCMonth();
    if (datePreset === "THIS_MONTH") {
      return {
        fromMs: Date.UTC(year, month, 1),
        toMs: Date.UTC(year, month + 1, 0, 23, 59, 59, 999),
      };
    }
    if (datePreset === "LAST_MONTH") {
      return {
        fromMs: Date.UTC(year, month - 1, 1),
        toMs: Date.UTC(year, month, 0, 23, 59, 59, 999),
      };
    }
    if (datePreset === "LAST_30_DAYS") {
      return {
        fromMs: serverNow.getTime() - 30 * 86_400_000,
        toMs: serverNow.getTime() + 86_400_000,
      };
    }
    return { fromMs: null, toMs: null };
  }, [datePreset, serverNow]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR");
    return entries.filter((e) => {
      const pm = e.paymentMethod || "BANK_TRANSFER";
      if (channelFilter === "CASH" && pm !== "CASH" && pm !== "CASH_ELDEN") {
        return false;
      }
      if (
        channelFilter !== "ALL" &&
        channelFilter !== "CASH" &&
        pm !== channelFilter
      ) {
        return false;
      }
      if (typeFilter !== "ALL" && e.type !== typeFilter) return false;
      if (currencyFilter !== "ALL" && e.currency !== currencyFilter) return false;

      if (dateRangeBounds.fromMs !== null || dateRangeBounds.toMs !== null) {
        const txMs = new Date(e.transactionDate).getTime();
        if (dateRangeBounds.fromMs !== null && txMs < dateRangeBounds.fromMs) {
          return false;
        }
        if (dateRangeBounds.toMs !== null && txMs > dateRangeBounds.toMs) {
          return false;
        }
      }

      if (q) {
        const hay = `${e.description} ${e.studentName || ""} ${
          e.partnerSchoolName || ""
        } ${e.advisorName || ""} ${e.notes || ""}`.toLocaleLowerCase("tr-TR");
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, channelFilter, typeFilter, currencyFilter, dateRangeBounds, search]);

  const isFiltered =
    typeFilter !== "ALL" ||
    channelFilter !== "ALL" ||
    currencyFilter !== "ALL" ||
    datePreset !== "ALL" ||
    search.trim().length > 0;

  function handleDelete(id: string) {
    if (!confirm("Bu muhasebe kaydını silmek istediğinize emin misiniz?")) {
      return;
    }
    setFeedback(null);
    void deleteGuard.runGuarded(async () => {
      const res = await deleteAccountingEntry(id);
      if (res.success) {
        setFeedback({ type: "success", text: "Muhasebe kaydı silindi." });
        router.refresh();
      } else {
        setFeedback({ type: "error", text: res.error || "Kayıt silinemedi." });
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
        <div className="p-3.5 border-b border-slate-100 space-y-2.5">
          {/* Row 1: Type & Channel Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { k: "ALL", label: "Tümü" },
                { k: "INCOME", label: "Alınan" },
                { k: "EXPENSE", label: "Verilen" },
                { k: "COMMISSION", label: "Komisyon" },
              ].map((t) => (
                <button
                  key={t.k}
                  type="button"
                  onClick={() => setTypeFilter(t.k)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    typeFilter === t.k
                      ? "bg-brand-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-50 border border-slate-200 p-1">
              {[
                { k: "ALL", label: "Tüm Kanallar" },
                { k: "BANK_TRANSFER", label: "Banka" },
                { k: "CASH", label: "Nakit" },
                { k: "CREDIT_CARD", label: "Kart" },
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

          {/* Row 2: Search, Date Preset, Currency */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Öğrenci, okul veya açıklama ara..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <select
                value={datePreset}
                onChange={(e) => setDatePreset(e.target.value as DatePreset)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">Tüm Tarihler</option>
                <option value="THIS_MONTH">Bu Ay</option>
                <option value="LAST_MONTH">Geçen Ay</option>
                <option value="LAST_30_DAYS">Son 30 Gün</option>
              </select>
            </div>

            <select
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="ALL">Para Birimi: Tümü</option>
              {CURRENCY_ORDER.map((c: Currency) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {isFiltered && (
              <span className="text-[11px] font-bold text-slate-500 ml-auto">
                {filtered.length} kayıt
              </span>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Seçili filtrelere uygun hareket bulunamadı.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  {[
                    "Tarih",
                    "Tür & Kategori",
                    "Kanal",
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
                {filtered.map((e) => {
                  const pm = e.paymentMethod || "BANK_TRANSFER";
                  const pmLabel = PAYMENT_METHOD_LABELS[pm] || pm;
                  const catLabel = CATEGORY_LABELS[e.category] || e.category;
                  return (
                    <tr key={e.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap font-mono text-xs">
                        <LocalDateTime
                          value={e.transactionDate}
                          variant="datetime-short"
                        />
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
                            ? "ALINAN"
                            : e.type === "EXPENSE"
                              ? "VERİLEN"
                              : "KOMİSYON"}
                        </span>
                        <span className="ml-1.5 text-[10px] text-slate-500 font-semibold">
                          {catLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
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
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {e.description}
                        </div>
                        {e.notes && (
                          <div className="text-[11px] text-slate-500 mt-0.5 max-w-[260px] truncate">
                            {e.notes}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {e.studentId && e.studentName ? (
                          <Link
                            href={`/students/${e.studentId}`}
                            className="font-bold text-brand-800 hover:underline"
                          >
                            {e.studentName}
                          </Link>
                        ) : (
                          e.partnerSchoolName || "Genel"
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {e.advisorName || "—"}
                      </td>
                      <td className="px-4 py-3 font-mono font-black text-sm whitespace-nowrap">
                        <span
                          className={
                            e.type === "EXPENSE"
                              ? "text-rose-600"
                              : "text-emerald-700"
                          }
                        >
                          {e.type === "EXPENSE" ? "-" : "+"}
                          {formatMoney(e.amount, e.currency)}
                        </span>
                        {e.originalAmount &&
                          e.originalCurrency &&
                          e.originalCurrency !== e.currency && (
                            <p className="font-sans text-[10px] font-semibold text-slate-500 mt-0.5">
                              {e.originalAmount.toLocaleString("tr-TR")}{" "}
                              {e.originalCurrency} · Kur: {e.exchangeRate || 1}
                            </p>
                          )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={deleteGuard.isSubmitting}
                          onClick={() => handleDelete(e.id)}
                          title="Kaydı Sil"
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
        )}
      </div>
    </div>
  );
}
