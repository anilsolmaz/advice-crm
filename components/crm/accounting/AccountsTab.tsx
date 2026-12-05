// components/crm/accounting/AccountsTab.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Landmark,
  Banknote,
  CreditCard,
  Plus,
  Sparkles,
  Power,
  X,
} from "lucide-react";
import type { Currency } from "@prisma/client";
import {
  bootstrapDefaultFinancialAccounts,
  toggleFinancialAccountActive,
} from "@/actions/crm/accounting";
import { createFinancialAccount } from "@/actions/crm/ledger";
import { useSubmitGuard } from "@/lib/hooks/useSubmitGuard";
import {
  formatCurrencyBreakdown,
  formatMoney,
  sumByCurrency,
} from "@/lib/accounting/currencySummary";
import type { AccountingEntryRow, FinancialAccountRow } from "./types";

interface Props {
  financialAccounts: FinancialAccountRow[];
  entries: AccountingEntryRow[];
}

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  BANK: "Banka Hesabı",
  CASH: "Nakit Kasa",
  CREDIT_CARD: "Kredi Kartı / POS",
  LOAN: "Kredi Hesabı",
  PERSONNEL_ADVANCE: "Personel Avans",
};

export function AccountsTab({ financialAccounts, entries }: Props) {
  const router = useRouter();
  const bootstrapGuard = useSubmitGuard();
  const createGuard = useSubmitGuard();
  const toggleGuard = useSubmitGuard();

  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<
    "BANK" | "CASH" | "CREDIT_CARD" | "LOAN" | "PERSONNEL_ADVANCE"
  >("BANK");
  const [currency, setCurrency] = useState<Currency>("TRY");
  const [bankName, setBankName] = useState("");
  const [iban, setIban] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const signedAmount = (e: AccountingEntryRow) =>
    e.type === "EXPENSE" ? -e.amount : e.amount;

  const bankNet = sumByCurrency(
    entries.filter(
      (e) => (e.paymentMethod || "BANK_TRANSFER") === "BANK_TRANSFER",
    ),
    (e) => e.currency,
    signedAmount,
  );
  const cashNet = sumByCurrency(
    entries.filter(
      (e) => e.paymentMethod === "CASH" || e.paymentMethod === "CASH_ELDEN",
    ),
    (e) => e.currency,
    signedAmount,
  );
  const cardNet = sumByCurrency(
    entries.filter((e) => e.paymentMethod === "CREDIT_CARD"),
    (e) => e.currency,
    signedAmount,
  );

  function handleBootstrap() {
    setFeedback(null);
    void bootstrapGuard.runGuarded(async () => {
      const res = await bootstrapDefaultFinancialAccounts();
      if (res.success) {
        setFeedback({
          type: "success",
          text: `${res.createdCount ?? 5} standart banka ve nakit kasa hesabı oluşturuldu.`,
        });
        router.refresh();
      } else {
        setFeedback({
          type: "error",
          text: res.error || "Hesaplar oluşturulamadı.",
        });
      }
    });
  }

  function handleCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    void createGuard.runGuarded(async () => {
      const res = await createFinancialAccount({
        name,
        type,
        currency,
        bankName: bankName || undefined,
        iban: iban || undefined,
      });
      if (res.success) {
        setName("");
        setBankName("");
        setIban("");
        setShowAddForm(false);
        setFeedback({
          type: "success",
          text: "Yeni banka / kasa hesabı başarıyla eklendi.",
        });
        router.refresh();
      } else {
        setFeedback({
          type: "error",
          text: res.error || "Hesap oluşturulamadı.",
        });
      }
    });
  }

  function handleToggleActive(acc: FinancialAccountRow) {
    setFeedback(null);
    void toggleGuard.runGuarded(async () => {
      const res = await toggleFinancialAccountActive(acc.id, !acc.isActive);
      if (res.success) {
        setFeedback({
          type: "success",
          text: `${acc.name} ${!acc.isActive ? "aktifleştirildi" : "pasife alındı"}.`,
        });
        router.refresh();
      } else {
        setFeedback({
          type: "error",
          text: res.error || "Hesap durumu güncellenemedi.",
        });
      }
    });
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-bold ${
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

      {/* Channel Net Summary (Always live from AccountingEntry) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-sky-900">
              Banka (Havale / EFT) Net Akış
            </span>
            <Landmark className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 space-y-0.5">
            {formatCurrencyBreakdown(bankNet, "₺0").map((item) => (
              <p
                key={item.currency}
                className="text-lg font-black text-brand-900 font-mono"
              >
                {item.formatted}
              </p>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-amber-900">
              Nakit Kasa Net Akış
            </span>
            <Banknote className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 space-y-0.5">
            {formatCurrencyBreakdown(cashNet, "₺0").map((item) => (
              <p
                key={item.currency}
                className="text-lg font-black text-brand-900 font-mono"
              >
                {item.formatted}
              </p>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-purple-200 bg-purple-50/50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-purple-900">
              Kredi Kartı / POS Net Akış
            </span>
            <CreditCard className="h-4 w-4 text-purple-600" />
          </div>
          <div className="mt-2 space-y-0.5">
            {formatCurrencyBreakdown(cardNet, "₺0").map((item) => (
              <p
                key={item.currency}
                className="text-lg font-black text-brand-900 font-mono"
              >
                {item.formatted}
              </p>
            ))}
          </div>
        </div>
      </div>

      {/* Header + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-brand-900">
            Tanımlı Banka &amp; Nakit Kasa Hesapları ({financialAccounts.length})
          </h3>
          <p className="text-xs text-slate-500">
            Taksit tahsilatı ve manuel gider/gelir girişlerinde seçilebilen gerçek banka ve kasa hesapları.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {financialAccounts.length === 0 && (
            <button
              type="button"
              disabled={bootstrapGuard.isSubmitting}
              onClick={handleBootstrap}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {bootstrapGuard.isSubmitting
                ? "Kuruluyor..."
                : "Standart 5 Hesabı Otomatik Kur"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-800"
          >
            {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showAddForm ? "Formu Kapat" : "Yeni Hesap Ekle"}
          </button>
        </div>
      </div>

      {/* Inline Add Account Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateAccount}
          className="rounded-2xl border border-brand-200 bg-brand-50/30 p-4 space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-2">
              <label className="mb-1 block font-bold text-slate-700">
                Hesap Adı *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn: Garanti BBVA USD Hesabı"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">Tür</label>
              <select
                value={type}
                onChange={(e) =>
                  setType(
                    e.target.value as
                      | "BANK"
                      | "CASH"
                      | "CREDIT_CARD"
                      | "LOAN"
                      | "PERSONNEL_ADVANCE",
                  )
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                <option value="BANK">Banka Hesabı</option>
                <option value="CASH">Nakit Kasa</option>
                <option value="CREDIT_CARD">Kredi Kartı / POS</option>
                <option value="LOAN">Kredi Hesabı</option>
                <option value="PERSONNEL_ADVANCE">Personel Avans</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Para Birimi
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as Currency)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                <option value="TRY">TRY (₺)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Banka Adı (Ops.)
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="Örn: Garanti BBVA"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="mb-1 block font-bold text-slate-700">
                IBAN (Opsiyonel)
              </label>
              <input
                type="text"
                value={iban}
                onChange={(e) => setIban(e.target.value)}
                placeholder="TR00 0000 0000 0000 0000 0000 00"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono"
              />
            </div>

            <div className="lg:col-span-2 flex items-end justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 font-bold text-slate-600"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={createGuard.isSubmitting}
                className="rounded-xl bg-brand-900 px-5 py-2 font-bold text-white hover:bg-brand-800 disabled:opacity-50"
              >
                {createGuard.isSubmitting ? "Kaydediliyor..." : "Hesabı Kaydet"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Empty State or Account Cards */}
      {financialAccounts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/50 p-8 text-center space-y-3">
          <Landmark className="h-8 w-8 text-amber-600 mx-auto" />
          <h4 className="text-sm font-bold text-slate-900">
            Henüz Banka veya Nakit Kasa Hesabı Tanımlanmadı
          </h4>
          <p className="text-xs text-slate-600 max-w-lg mx-auto">
            Banka ve nakit kasa hesaplarını tanımladığınızda, her taksit tahsilatı ve manuel hareket ilgili hesaba otomatik işlenir ve yevmiye defterinde hesap bazlı gerçek bakiye takip edilir.
          </p>
          <button
            type="button"
            disabled={bootstrapGuard.isSubmitting}
            onClick={handleBootstrap}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {bootstrapGuard.isSubmitting
              ? "Standart Hesaplar Kuruluyor..."
              : "Tek Tıkla 5 Standart Hesabı Kur (TL/USD/EUR Banka + TL/USD Kasa)"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {financialAccounts.map((acc) => {
            const Icon =
              acc.type === "CASH"
                ? Banknote
                : acc.type === "CREDIT_CARD"
                  ? CreditCard
                  : Landmark;
            const displayBalance =
              Math.abs(acc.ledgerBalance) > 0.001
                ? acc.ledgerBalance
                : acc.entryNet;

            return (
              <div
                key={acc.id}
                className={`rounded-2xl border p-4 shadow-xs transition-opacity ${
                  acc.isActive
                    ? "border-slate-200 bg-white"
                    : "border-slate-200 bg-slate-50 opacity-65"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        acc.type === "CASH"
                          ? "bg-amber-50 text-amber-700"
                          : acc.type === "CREDIT_CARD"
                            ? "bg-purple-50 text-purple-700"
                            : "bg-brand-50 text-brand-700"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {acc.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {ACCOUNT_TYPE_LABELS[acc.type] || acc.type}
                        {acc.bankName ? ` · ${acc.bankName}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-lg bg-brand-900 px-2 py-0.5 text-[10px] font-black text-white">
                    {acc.currency}
                  </span>
                </div>

                {acc.iban && (
                  <p className="mt-2 font-mono text-[10px] text-slate-500 truncate">
                    {acc.iban}
                  </p>
                )}

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-end justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      Defter Bakiyesi
                    </span>
                    <p
                      className={`text-lg font-black font-mono ${
                        displayBalance < 0 ? "text-rose-600" : "text-brand-900"
                      }`}
                    >
                      {formatMoney(displayBalance, acc.currency)}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={toggleGuard.isSubmitting}
                    onClick={() => handleToggleActive(acc)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-bold transition-colors ${
                      acc.isActive
                        ? "border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                        : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    <Power className="h-3 w-3" />
                    {acc.isActive ? "Pasife Al" : "Aktifleştir"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
