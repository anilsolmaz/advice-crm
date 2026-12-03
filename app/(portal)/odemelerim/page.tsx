// app/(portal)/odemelerim/page.tsx
import { requireStudent } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import {
  formatCurrency,
  isOverdue,
  getInstallmentPaidAmount,
  getInstallmentRemainingAmount,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils/currency";
import { formatDateShort } from "@/lib/utils/date";
import { CheckCircle2, AlertCircle, Clock, Building2 } from "lucide-react";
import { PAYMENT_STATUS_LABELS, PROGRAM_LABELS } from "@/types/crm";
import { InstallmentProofButton } from "@/components/portal/payments/InstallmentProofButton";

export const dynamic = "force-dynamic";

export default async function StudentPaymentsPage() {
  const authUser = await requireStudent();

  const [enrollments, bankAccounts] = await Promise.all([
    prisma.student.findMany({
      where: { userId: authUser.id },
      orderBy: [{ termYear: "desc" }, { createdAt: "desc" }],
      include: {
        payments: {
          orderBy: { createdAt: "desc" },
          include: {
            installments: {
              orderBy: { sequence: "asc" },
            },
          },
        },
      },
    }),
    prisma.financialAccount.findMany({
      where: {
        type: "BANK",
        isActive: true,
        iban: { not: null },
      },
      orderBy: { currency: "asc" },
    }),
  ]);

  if (enrollments.length === 0) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-700">
        Öğrenci kaydınız bulunamadı.
      </div>
    );
  }

  const allPaymentsWithEnrollment = enrollments.flatMap((enrollment) =>
    enrollment.payments.map((payment) => ({
      ...payment,
      enrollmentId: enrollment.id,
      program: enrollment.program,
      termYear: enrollment.termYear,
      enrollmentLabel:
        enrollment.enrollmentLabel ||
        `${PROGRAM_LABELS[enrollment.program]} (${enrollment.termYear})`,
    })),
  );

  // Group totals by currency (defaulting to USD if empty)
  const currencyTotals: Record<
    string,
    { total: number; paid: number; remaining: number }
  > = {};

  allPaymentsWithEnrollment.forEach((payment) => {
    const cur = payment.currency || "USD";
    if (!currencyTotals[cur]) {
      currencyTotals[cur] = { total: 0, paid: 0, remaining: 0 };
    }
    const tot = parseFloat(payment.totalAmount.toString());
    currencyTotals[cur].total += tot;
    payment.installments.forEach((inst) => {
      currencyTotals[cur].paid += getInstallmentPaidAmount(inst);
    });
    currencyTotals[cur].remaining = Math.max(
      0,
      Number((currencyTotals[cur].total - currencyTotals[cur].paid).toFixed(2)),
    );
  });

  const currencyEntries = Object.entries(currencyTotals);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Ödemelerim & Taksit Planı
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Kayıtlı olduğunuz tüm programlara ait ödeme planlarını, taksit
          vadelerini ve dekont bildirimlerinizi tek bir ekrandan takip
          edebilirsiniz.
        </p>
      </div>

      {/* Summary Cards across all programs */}
      {currencyEntries.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">
              Toplam Program Ücreti
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">$0</p>
          </div>
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5 shadow-sm">
            <p className="text-xs font-medium text-emerald-800">Ödenen Tutar</p>
            <p className="text-2xl font-bold text-emerald-900 mt-1">$0</p>
          </div>
          <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-5 shadow-sm">
            <p className="text-xs font-medium text-brand-800">Kalan Bakiye</p>
            <p className="text-2xl font-bold text-brand-900 mt-1">$0</p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {currencyEntries.map(([currency, stats]) => (
            <div
              key={currency}
              className="grid grid-cols-1 sm:grid-cols-3 gap-4"
            >
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <p className="text-xs font-medium text-slate-500">
                  Toplam Ücret ({currency})
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {formatCurrency(stats.total, currency as any)}
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5 shadow-sm">
                <p className="text-xs font-medium text-emerald-800">
                  Ödenen Tutar ({currency})
                </p>
                <p className="text-2xl font-bold text-emerald-900 mt-1">
                  {formatCurrency(stats.paid, currency as any)}
                </p>
              </div>

              <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-5 shadow-sm">
                <p className="text-xs font-medium text-brand-800">
                  Kalan Bakiye ({currency})
                </p>
                <p className="text-2xl font-bold text-brand-900 mt-1">
                  {formatCurrency(stats.remaining, currency as any)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Unified Installments Table */}
      <div className="rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Tüm Program Ödemeleri & Taksitler
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Havale/EFT dekontunuzu yükleyebilir veya ofiste elden ödeme
              bildirimi yapabilirsiniz.
            </p>
          </div>
          {enrollments.length > 1 && (
            <span className="rounded-full bg-brand-50 border border-brand-200 px-3 py-1 text-xs font-semibold text-brand-700">
              {enrollments.length} Farklı Program Kaydı Birleştirildi
            </span>
          )}
        </div>

        {allPaymentsWithEnrollment.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            Kayıtlı ödeme planınız bulunmamaktadır.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {allPaymentsWithEnrollment.map((payment) => (
              <div key={payment.id} className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-brand-50 border border-brand-200 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                        {payment.enrollmentLabel}
                      </span>
                      <h3 className="text-sm font-bold text-slate-800">
                        {payment.description}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Toplam Plan Tutarı:{" "}
                      <span className="font-semibold text-slate-800">
                        {formatCurrency(
                          payment.totalAmount.toString(),
                          payment.currency,
                        )}
                      </span>
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {PAYMENT_STATUS_LABELS[payment.status] ?? payment.status}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
                        <th className="py-2.5 px-4 text-left font-semibold">
                          Taksit
                        </th>
                        <th className="py-2.5 px-4 text-left font-semibold">
                          Tutar
                        </th>
                        <th className="py-2.5 px-4 text-left font-semibold">
                          Vade Tarihi
                        </th>
                        <th className="py-2.5 px-4 text-left font-semibold">
                          Durum
                        </th>
                        <th className="py-2.5 px-4 text-left font-semibold">
                          Ödeme Tarihi
                        </th>
                        <th className="py-2.5 px-4 text-right font-semibold">
                          Dekont / Ödeme Bildirimi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 text-slate-700">
                      {payment.installments.map((inst) => {
                        const overdue = isOverdue(inst.dueDate, inst.isPaid);
                        const instPaid = getInstallmentPaidAmount(inst);
                        const instRem = getInstallmentRemainingAmount(inst);
                        const isPartial = !inst.isPaid && instPaid > 0;
                        const chLabel = inst.paymentMethod
                          ? PAYMENT_METHOD_LABELS[inst.paymentMethod] || inst.paymentMethod
                          : null;

                        return (
                          <tr key={inst.id} className="hover:bg-slate-50/50">
                            <td className="py-3 px-4 font-semibold">
                              {inst.sequence}. Taksit
                            </td>
                            <td className="py-3 px-4 font-bold text-slate-900">
                              <p>
                                {formatCurrency(
                                  inst.amount.toString(),
                                  inst.currency,
                                )}
                              </p>
                              {isPartial && (
                                <p className="text-[11px] font-semibold text-brand-700 mt-0.5">
                                  Ödenen: {formatCurrency(instPaid, inst.currency)} · Kalan: {formatCurrency(instRem, inst.currency)}
                                </p>
                              )}
                              {instPaid > 0 && chLabel && (
                                <p className="text-[10px] font-medium text-slate-500 mt-0.5">
                                  {chLabel}
                                  {inst.paidOriginalAmt &&
                                  inst.paidCurrency &&
                                  inst.paidCurrency !== inst.currency
                                    ? ` · ${Number(inst.paidOriginalAmt).toLocaleString("tr-TR")} ${inst.paidCurrency} (Kur: ${Number(inst.exchangeRate || 1)})`
                                    : ""}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              {formatDateShort(inst.dueDate)}
                            </td>
                            <td className="py-3 px-4">
                              {inst.isPaid ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-semibold">
                                  <CheckCircle2 className="h-3 w-3" /> Ödendi
                                </span>
                              ) : isPartial ? (
                                <span className="inline-flex items-center gap-1 text-brand-800 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded-full font-semibold">
                                  <Clock className="h-3 w-3" /> Kısmi Ödendi
                                </span>
                              ) : inst.receiptUrl ? (
                                <span className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full font-semibold">
                                  <Clock className="h-3 w-3" /> Onay Bekliyor
                                </span>
                              ) : overdue ? (
                                <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full font-semibold">
                                  <AlertCircle className="h-3 w-3" /> Gecikmiş
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-semibold">
                                  <Clock className="h-3 w-3" /> Ödenmedi
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-400">
                              {inst.paidAt ? formatDateShort(inst.paidAt) : "—"}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex justify-end">
                                <InstallmentProofButton
                                  studentId={payment.enrollmentId}
                                  installmentId={inst.id}
                                  sequence={inst.sequence}
                                  amount={inst.amount.toString()}
                                  currency={inst.currency}
                                  isPaid={inst.isPaid}
                                  receiptUrl={inst.receiptUrl}
                                  paymentMethod={inst.paymentMethod}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Official Bank Account Details / IBAN Box */}
      <div className="rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50/80 to-brand-50/50 p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-3 text-brand-900">
          <Building2 className="h-5 w-5 text-brand-600" />
          <h3 className="text-sm font-bold">Resmi Banka Hesap Bilgilerimiz</h3>
        </div>
        <p className="text-xs text-brand-800/80 mb-4 leading-relaxed">
          Havale veya EFT açıklamasına mutlaka{" "}
          <strong>
            Ad Soyad ({authUser.fullName}) ve Başvurduğunuz Programı
          </strong>{" "}
          yazınız.
        </p>

        {bankAccounts.length === 0 ? (
          <div className="rounded-xl bg-white p-4 border border-brand-100 text-xs text-slate-600">
            Resmi banka hesap ve IBAN bilgileri için lütfen danışmanınızla iletişime geçiniz.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {bankAccounts.map((acc) => (
              <div
                key={acc.id}
                className="rounded-xl bg-white p-4 border border-brand-100 shadow-xs"
              >
                <p className="font-semibold text-slate-500">
                  {acc.name} ({acc.currency})
                </p>
                {acc.bankName && (
                  <p className="font-bold text-slate-900 mt-1">{acc.bankName}</p>
                )}
                <p className="text-slate-600 mt-0.5">
                  Alıcı: Advice Yurtdışı Eğitim
                </p>
                <div className="mt-2 flex items-center justify-between rounded-lg bg-slate-50 p-2 font-mono text-[11px] text-slate-800">
                  <span>{acc.iban}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
