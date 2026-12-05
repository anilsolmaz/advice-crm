// components/crm/students/modal/tabs/PaymentsTab.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSubmitGuard } from "@/lib/hooks/useSubmitGuard";
import { Check, Clock, AlertCircle, CheckCircle2 } from "lucide-react";
import type { CRMPayment } from "@/types/crm";
import { PAYMENT_STATUS_LABELS, CURRENCY_SYMBOLS } from "@/types/crm";
import { toggleInstallmentPaid } from "@/actions/crm/students";
import {
  InstallmentCollectModal,
  type CollectInstallmentTarget,
} from "@/components/crm/students/InstallmentCollectModal";
import {
  formatCurrency,
  getInstallmentPaidAmount,
  getInstallmentRemainingAmount,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils/currency";
import { formatDateShort, isOverdue } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";

interface Props {
  payments: CRMPayment[];
  studentId: string;
}

export function PaymentsTab({ payments, studentId: _studentId }: Props) {
  const router = useRouter();
  const [localPayments, setLocalPayments] = useState<CRMPayment[]>(payments);
  const [toast, setToast] = useState<string | null>(null);
  const [collectTarget, setCollectTarget] =
    useState<CollectInstallmentTarget | null>(null);
  const { isSubmitting, runGuarded } = useSubmitGuard();

  useEffect(() => {
    setLocalPayments(payments);
  }, [payments]);

  const totalByCurrency = localPayments.reduce(
    (acc, p) => {
      acc[p.currency] = (acc[p.currency] ?? 0) + parseFloat(String(p.totalAmount));
      return acc;
    },
    {} as Record<string, number>,
  );

  function handleRevert(installmentId: string) {
    void runGuarded(async () => {
      const res = await toggleInstallmentPaid(installmentId, false);
      if (res.success) {
        setToast("Taksit ödemesi geri alındı.");
        setTimeout(() => setToast(null), 3000);
        router.refresh();
      } else {
        alert(res.error);
      }
    });
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {toast}
        </div>
      )}

      {/* ── Summary cards ───────────────────────────────────────── */}
      {Object.keys(totalByCurrency).length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Object.entries(totalByCurrency).map(([currency, total]) => (
            <div
              key={currency}
              className="rounded-xl border border-slate-100 bg-gradient-to-br from-brand-50 to-brand-50 p-4"
            >
              <p className="text-xs font-medium text-slate-500">Toplam ({currency})</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {CURRENCY_SYMBOLS[currency as keyof typeof CURRENCY_SYMBOLS]}
                {total.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* ── Payment plans ───────────────────────────────────────── */}
      {localPayments.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Clock className="h-12 w-12 text-slate-200 mb-3" />
          <p className="text-sm text-slate-400">Henüz ödeme planı oluşturulmamış.</p>
        </div>
      )}

      {localPayments.map((payment) => (
        <div
          key={payment.id}
          className="rounded-xl border border-slate-100 bg-white overflow-hidden"
        >
          {/* Payment header */}
          <div className="flex items-center justify-between border-b border-slate-50 bg-slate-50 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                {payment.description}
              </p>
              <p className="text-xs text-slate-500">
                Toplam: {formatCurrency(payment.totalAmount, payment.currency)}
              </p>
            </div>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-medium",
                payment.status === "PAID"
                  ? "bg-emerald-100 text-emerald-700"
                  : payment.status === "OVERDUE"
                  ? "bg-rose-100 text-rose-700"
                  : "bg-amber-100 text-amber-700",
              )}
            >
              {PAYMENT_STATUS_LABELS[payment.status]}
            </span>
          </div>

          {/* Installments table */}
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-50">
                <th className="px-4 py-2 text-left text-xs font-medium text-slate-400">
                  #
                </th>
                <th className="px-4 py-2 text-left text-xs font-medium text-slate-400">
                  Tutar
                </th>
                <th className="px-4 py-2 text-left text-xs font-medium text-slate-400">
                  Vade Tarihi
                </th>
                <th className="px-4 py-2 text-left text-xs font-medium text-slate-400">
                  Durum
                </th>
                <th className="px-4 py-2 text-left text-xs font-medium text-slate-400">
                  İşlem
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {payment.installments.map((inst) => {
                const overdue = isOverdue(inst.dueDate, inst.isPaid);
                const paidAmt = getInstallmentPaidAmount(inst);
                const remAmt = getInstallmentRemainingAmount(inst);
                const isPartial = !inst.isPaid && paidAmt > 0;
                const chLabel = inst.paymentMethod
                  ? PAYMENT_METHOD_LABELS[inst.paymentMethod] || inst.paymentMethod
                  : null;
                return (
                  <tr
                    key={inst.id}
                    className={cn("transition-colors", overdue && "bg-rose-50/50")}
                  >
                    <td className="px-4 py-2.5 text-slate-500">{inst.sequence}.</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      <p>{formatCurrency(inst.amount, inst.currency)}</p>
                      {isPartial && (
                        <p className="text-[11px] font-semibold text-brand-700">
                          Ödenen: {paidAmt} · Kalan: {remAmt} {inst.currency}
                        </p>
                      )}
                      {paidAmt > 0 && chLabel && (
                        <p className="text-[10px] text-slate-500">{chLabel}</p>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {formatDateShort(inst.dueDate)}
                    </td>
                    <td className="px-4 py-2.5">
                      {inst.isPaid ? (
                        <span className="flex items-center gap-1 text-emerald-600 text-xs font-medium">
                          <Check className="h-3.5 w-3.5" /> Ödendi
                        </span>
                      ) : isPartial ? (
                        <span className="text-xs font-semibold text-brand-700">
                          Kısmi Ödendi
                        </span>
                      ) : overdue ? (
                        <span className="flex items-center gap-1 text-rose-600 text-xs font-medium">
                          <AlertCircle className="h-3.5 w-3.5" /> Gecikmiş
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Beklemede</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        {!inst.isPaid && (
                          <button
                            type="button"
                            onClick={() => setCollectTarget(inst)}
                            disabled={isSubmitting}
                            className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 transition-colors disabled:opacity-50"
                          >
                            {isPartial ? "Kalanı Gir" : "Tahsilat Gir"}
                          </button>
                        )}
                        {paidAmt > 0 && (
                          <button
                            type="button"
                            onClick={() => handleRevert(inst.id)}
                            disabled={isSubmitting}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-50 transition-colors disabled:opacity-50"
                          >
                            Geri Al
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}

      {collectTarget && (
        <InstallmentCollectModal
          installment={collectTarget}
          onClose={() => setCollectTarget(null)}
          onSuccess={() => {
            setCollectTarget(null);
            setToast("Tahsilat kaydedildi.");
            setTimeout(() => setToast(null), 3000);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
