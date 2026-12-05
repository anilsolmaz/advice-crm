// components/crm/students/InstallmentCollectModal.tsx
"use client";

import { useState } from "react";
import { X, Landmark, Banknote, CreditCard, Calculator, AlertCircle } from "lucide-react";
import type { Currency } from "@prisma/client";
import { recordInstallmentCollection } from "@/actions/crm/students";
import { useSubmitGuard } from "@/lib/hooks/useSubmitGuard";
import {
  getInstallmentPaidAmount,
  getInstallmentRemainingAmount,
} from "@/lib/utils/currency";
import { cn } from "@/lib/utils/cn";

export interface FinancialAccountOption {
  id: string;
  name: string;
  type: string;
  currency: string;
  bankName?: string | null;
}

export interface CollectInstallmentTarget {
  id: string;
  sequence: number;
  amount: string | number;
  currency: Currency;
  paidAmount?: string | number | null;
  isPaid: boolean;
  paymentMethod?: string | null;
  notes?: string | null;
}

interface Props {
  installment: CollectInstallmentTarget;
  financialAccounts?: FinancialAccountOption[];
  onClose: () => void;
  onSuccess: () => void;
}

export function InstallmentCollectModal({
  installment,
  financialAccounts = [],
  onClose,
  onSuccess,
}: Props) {
  const planCurrency = installment.currency;
  const totalAmt = Number(installment.amount || 0);
  const alreadyPaid = getInstallmentPaidAmount(installment);
  const remainingAmt = getInstallmentRemainingAmount(installment);

  const [paymentMethod, setPaymentMethod] = useState<
    "BANK_TRANSFER" | "CASH" | "CREDIT_CARD"
  >(
    installment.paymentMethod === "CASH" || installment.paymentMethod === "CASH_ELDEN"
      ? "CASH"
      : installment.paymentMethod === "CREDIT_CARD"
      ? "CREDIT_CARD"
      : "BANK_TRANSFER",
  );
  const [accountId, setAccountId] = useState("");
  const [collectedCurrency, setCollectedCurrency] = useState<Currency>(planCurrency);
  const [collectedAmount, setCollectedAmount] = useState(
    remainingAmt > 0 ? String(remainingAmt) : String(totalAmt),
  );
  const [exchangeRate, setExchangeRate] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { isSubmitting, runGuarded } = useSubmitGuard();

  const isCrossCurrency = collectedCurrency !== planCurrency;
  const parsedAmount = Number(collectedAmount);
  const parsedRate = Number(exchangeRate);

  let equivalentInPlanCurrency: number | null = null;
  if (Number.isFinite(parsedAmount) && parsedAmount > 0) {
    if (!isCrossCurrency) {
      equivalentInPlanCurrency = Math.round(parsedAmount * 100) / 100;
    } else if (Number.isFinite(parsedRate) && parsedRate > 0) {
      equivalentInPlanCurrency =
        planCurrency === "TRY" && collectedCurrency !== "TRY"
          ? Math.round(parsedAmount * parsedRate * 100) / 100
          : Math.round((parsedAmount / parsedRate) * 100) / 100;
    }
  }

  const remainingAfter =
    equivalentInPlanCurrency !== null
      ? Math.max(0, Math.round((remainingAmt - equivalentInPlanCurrency) * 100) / 100)
      : null;

  const filteredAccounts = financialAccounts.filter((acc) => {
    if (paymentMethod === "CASH") return acc.type === "CASH";
    return acc.type === "BANK";
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Lütfen 0'dan büyük geçerli bir tahsilat tutarı girin.");
      return;
    }
    if (isCrossCurrency && (!Number.isFinite(parsedRate) || parsedRate <= 0)) {
      setError("Farklı para birimi seçildiğinde manuel döviz kuru zorunludur.");
      return;
    }

    void runGuarded(async () => {
      const res = await recordInstallmentCollection({
        installmentId: installment.id,
        paymentMethod,
        accountId: accountId || null,
        collectedCurrency,
        collectedAmount: parsedAmount,
        exchangeRate: isCrossCurrency ? parsedRate : 1,
        notes: notes.trim() || null,
      });

      if (res.success) {
        onSuccess();
      } else {
        setError(res.error || "Tahsilat kaydedilemedi.");
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              #{installment.sequence} Taksit Tahsilat Girişi
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Taksit: <strong>{totalAmt.toLocaleString("tr-TR")} {planCurrency}</strong>
              {alreadyPaid > 0 && (
                <> · Ödenen: <strong className="text-emerald-700">{alreadyPaid.toLocaleString("tr-TR")} {planCurrency}</strong></>
              )}
              {" · "}Kalan: <strong className="text-brand-700">{remainingAmt.toLocaleString("tr-TR")} {planCurrency}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-rose-800 font-semibold">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Payment Channel */}
          <div className="space-y-1.5">
            <label className="block font-bold text-slate-700">
              Ödeme Nereye Yapıldı? (Kanal) *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: "BANK_TRANSFER" as const, label: "Banka (Havale/EFT)", icon: Landmark },
                { key: "CASH" as const, label: "Nakit (Kasa)", icon: Banknote },
                { key: "CREDIT_CARD" as const, label: "Kredi Kartı / POS", icon: CreditCard },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(opt.key);
                      setAccountId("");
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 font-bold transition-all text-center",
                      active
                        ? "border-brand-900 bg-brand-900 text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    <Icon className={cn("h-4 w-4", active ? "text-sky-400" : "text-slate-400")} />
                    <span className="text-[11px] leading-tight">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional target financial account */}
          {filteredAccounts.length > 0 && (
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700">
                Hedef Banka / Kasa Hesabı (Opsiyonel)
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-800"
              >
                <option value="">Otomatik Hesaba İşle ({paymentMethod === "CASH" ? "Kasa" : "Banka"})</option>
                {filteredAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.currency}){acc.bankName ? ` — ${acc.bankName}` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 2. Currency & Collected Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700">
                Tahsil Edilen Para Birimi *
              </label>
              <select
                value={collectedCurrency}
                onChange={(e) => {
                  const nextCur = e.target.value as Currency;
                  setCollectedCurrency(nextCur);
                  if (nextCur === planCurrency) {
                    setExchangeRate("");
                    setCollectedAmount(String(remainingAmt));
                  } else if (collectedAmount === String(remainingAmt)) {
                    setCollectedAmount("");
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold text-slate-900"
              >
                <option value="USD">USD ($)</option>
                <option value="TRY">TRY (₺)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700">
                Tahsil Edilen Tutar ({collectedCurrency}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={collectedAmount}
                onChange={(e) => setCollectedAmount(e.target.value)}
                placeholder={`Örn: ${collectedCurrency === "TRY" ? "20000" : remainingAmt}`}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold text-slate-900"
              />
            </div>
          </div>

          {/* 3. Manual FX Rate when cross-currency */}
          {isCrossCurrency && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-amber-900 font-bold">
                <Calculator className="h-4 w-4 text-amber-600" />
                <span>Manuel Döviz Kuru Girişi (Zorunlu)</span>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-amber-900 mb-1">
                  {planCurrency === "TRY"
                    ? `1 ${collectedCurrency} = ? TRY`
                    : `1 ${planCurrency} = ? ${collectedCurrency}`}
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0.0001"
                  required
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(e.target.value)}
                  placeholder="Örn: 38.50"
                  className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 font-bold text-slate-900"
                />
              </div>
            </div>
          )}

          {/* Live Equivalent Calculation */}
          {equivalentInPlanCurrency !== null && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-emerald-900">
                  Sözleşme Borcundan Düşülecek Tutar:
                </span>
                <span className="text-sm font-black text-emerald-800">
                  {equivalentInPlanCurrency.toLocaleString("tr-TR", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  {planCurrency}
                </span>
              </div>
              {remainingAfter !== null && (
                <p className="text-[11px] text-emerald-800">
                  {remainingAfter <= 0.01 ? (
                    <strong>✓ Bu tahsilatla taksit tamamen kapanacaktır.</strong>
                  ) : (
                    <>
                      Bu tahsilat sonrası bu taksitten{" "}
                      <strong>
                        {remainingAfter.toLocaleString("tr-TR", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{" "}
                        {planCurrency}
                      </strong>{" "}
                      açık bakiye kalacaktır (Kısmi Ödendi).
                    </>
                  )}
                </p>
              )}
            </div>
          )}

          {/* Optional Notes */}
          <div className="space-y-1">
            <label className="block font-semibold text-slate-600">
              Tahsilat Notu / Dekont Referansı (Opsiyonel)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Örn: Garanti BBVA havale, Meltem onayladı"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-emerald-600 px-5 py-2 font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
            >
              {isSubmitting ? "Kaydediliyor..." : "Tahsilatı Kaydet & Onayla"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
