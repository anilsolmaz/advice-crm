// app/(crm)/students/[id]/makbuz/page.tsx
// Official Printable Payment Receipt / Tahsilat Makbuzu
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { requireStaff, canStaffAccessStudent } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils/date";
import {
  getInstallmentPaidAmount,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils/currency";
import { PROGRAM_LABELS } from "@/types/crm";
import { ProgramBadge } from "@/components/crm/common/ProgramBadge";
import { ArrowLeft, FileDown } from "lucide-react";
import { PrintButton } from "@/components/crm/shared/PrintButton";

export const dynamic = "force-dynamic";

interface Props {
  params: {
    id: string;
  };
}

export default async function StudentReceiptPage({ params }: Props) {
  const user = await requireStaff();

  const student = await prisma.student.findUnique({
    where: { id: params.id },
    include: {
      user: true,
      profile: true,
      payments: {
        orderBy: { createdAt: "asc" },
        include: {
          installments: {
            orderBy: { sequence: "asc" },
          },
        },
      },
    },
  });

  if (!student) {
    notFound();
  }

  if (!canStaffAccessStudent(user, student)) {
    redirect("/students");
  }

  if (student.payments.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center max-w-md">
          <p className="text-base font-bold text-slate-900">Ödeme Kaydı Bulunamadı</p>
          <p className="text-xs text-slate-500 mt-1">Bu öğrenci için oluşturulmuş bir ödeme planı veya dekont yok.</p>
          <Link
            href={`/students/${student.id}`}
            className="mt-4 inline-block rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Öğrenciye Dön
          </Link>
        </div>
      </div>
    );
  }

  const totalsMap = new Map<string, { total: number; paid: number }>();
  for (const p of student.payments) {
    const total = Number(p.totalAmount);
    const paid = p.installments.reduce(
      (sum, inst) => sum + getInstallmentPaidAmount(inst),
      0,
    );
    const cur = String(p.currency);
    const prev = totalsMap.get(cur) || { total: 0, paid: 0 };
    totalsMap.set(cur, { total: prev.total + total, paid: prev.paid + paid });
  }
  const currencySummaries = Array.from(totalsMap.entries()).map(
    ([currency, { total, paid }]) => ({
      currency,
      total: Number(total.toFixed(2)),
      paid: Number(paid.toFixed(2)),
      remaining: Math.max(0, Number((total - paid).toFixed(2))),
    }),
  );

  const receiptNo = `ADV-${new Date().getFullYear()}-${student.id.slice(0, 6).toUpperCase()}`;

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 print:p-0 print:bg-white text-slate-800 font-sans">
      {/* ── Screen-only Toolbar ───────────────────────────────────────────── */}
      <div className="max-w-3xl mx-auto mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/students/${student.id}`}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Öğrenci Profiline Dön
        </Link>

        <div className="flex items-center gap-2">
          <a
            href={`/api/students/${student.id}/receipt-pdf`}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 transition-colors shadow-sm"
          >
            <FileDown className="h-4 w-4 text-sky-400" />
            PDF İndir (A4)
          </a>
          <PrintButton label="Makbuzu Yazdır" />
        </div>
      </div>

      {/* ── Receipt Canvas (A4 Sheet) ────────────────────────────────────── */}
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-xl print:shadow-none print:rounded-none border border-slate-200 print:border-none p-10 print:p-8 space-y-6">
        {/* Header Branding */}
        <div className="flex items-start justify-between border-b-2 border-slate-900 pb-6">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/advice-logo.svg"
              alt="Advice Yurtdışı Eğitim"
              className="h-10 w-auto object-contain mb-3"
            />
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-brand-600 uppercase mb-1">
              <span>ADVICE YURTDIŞI EĞİTİM & DANIŞMANLIK</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 uppercase">
              RESMİ TAHSİLAT MAKBUZU
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              OFFICIAL PAYMENT RECEIPT & STATEMENT
            </p>
          </div>

          <div className="text-right text-xs font-mono text-slate-500 space-y-1">
            <p className="font-bold text-slate-900 text-sm">Makbuz No: {receiptNo}</p>
            <p>Tarih: {formatDate(new Date())}</p>
            <p>Düzenleyen: Advice Muhasebe</p>
          </div>
        </div>

        {/* Öğrenci ve Program Bilgileri */}
        <div className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 border border-slate-100 p-4 text-xs">
          <div className="space-y-1">
            <span className="text-slate-400 block font-mono text-[10px] uppercase">Öğrenci Adı Soyadı</span>
            <span className="font-bold text-slate-900 text-sm">{student.user.fullName}</span>
            <p className="text-slate-500 text-[11px]">{student.user.email} · {student.user.phone || "-"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-slate-400 block font-mono text-[10px] uppercase">Kayıtlı Program</span>
            <div>
              <ProgramBadge program={student.program} showIcon size="sm" />
            </div>
            <p className="text-slate-500 text-[11px]">
              T.C. Kimlik: {student.profile?.nationalId || "Girilmedi"} · Pasaport: {student.profile?.passportNumber || "Girilmedi"}
            </p>
          </div>
        </div>

        {/* Tüm Ödeme Planları & Taksit Dökümleri */}
        <div className="space-y-6">
          {student.payments.map((payment) => {
            const pTotal = Number(payment.totalAmount);
            const pPaid = Number(
              payment.installments
                .reduce((sum, i) => sum + getInstallmentPaidAmount(i), 0)
                .toFixed(2),
            );
            const pRem = Math.max(0, Number((pTotal - pPaid).toFixed(2)));

            return (
              <div key={payment.id} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                    Ödeme Planı: {payment.description}
                  </h2>
                  <span className="text-[11px] font-semibold text-slate-600">
                    Plan Toplam: {pTotal} {payment.currency} · Ödenen: {pPaid} {payment.currency} · Kalan: {pRem} {payment.currency}
                  </span>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5 font-bold">Taksit</th>
                        <th className="px-4 py-2.5 font-bold">Vade Tarihi</th>
                        <th className="px-4 py-2.5 font-bold">Tutar</th>
                        <th className="px-4 py-2.5 font-bold">Kanal / Ödeme Detayı</th>
                        <th className="px-4 py-2.5 font-bold">Ödeme Tarihi</th>
                        <th className="px-4 py-2.5 text-right font-bold">Tahsilat Durumu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payment.installments.map((inst) => {
                        const instPaid = getInstallmentPaidAmount(inst);
                        const isPartial = !inst.isPaid && instPaid > 0;
                        const chLabel = inst.paymentMethod
                          ? PAYMENT_METHOD_LABELS[inst.paymentMethod] || inst.paymentMethod
                          : "Banka";
                        return (
                        <tr key={inst.id}>
                          <td className="px-4 py-2.5 font-semibold text-slate-800">#{inst.sequence} Taksit</td>
                          <td className="px-4 py-2.5 text-slate-600">{formatDate(inst.dueDate)}</td>
                          <td className="px-4 py-2.5 font-bold text-slate-900">
                            {inst.amount.toString()} {inst.currency}
                            {isPartial && (
                              <span className="block text-[10px] font-semibold text-brand-700">
                                Ödenen: {instPaid} {inst.currency}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-[11px] text-slate-600">
                            {instPaid > 0 ? (
                              <>
                                <span className="font-semibold text-slate-800">{chLabel}</span>
                                {inst.paidOriginalAmt &&
                                  inst.paidCurrency &&
                                  inst.paidCurrency !== inst.currency && (
                                    <span className="block text-[10px] text-slate-500">
                                      {Number(inst.paidOriginalAmt).toLocaleString("tr-TR")} {inst.paidCurrency} · Kur: {Number(inst.exchangeRate || 1)}
                                    </span>
                                  )}
                              </>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-slate-500">
                            {inst.paidAt ? formatDate(inst.paidAt) : "-"}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold">
                            {inst.isPaid ? (
                              <span className="text-emerald-700">✓ Tahsil Edildi</span>
                            ) : isPartial ? (
                              <span className="text-brand-700">Kısmi Ödendi</span>
                            ) : (
                              <span className="text-amber-600">Beklemede</span>
                            )}
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>

        {/* Toplam ve Bakiye Özeti (Para Birimine Göre) */}
        <div className="flex justify-end pt-2">
          <div className="w-72 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3 text-xs">
            {currencySummaries.map((cs) => (
              <div key={cs.currency} className="space-y-1.5">
                {currencySummaries.length > 1 && (
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-brand-800 border-b border-slate-200 pb-1">
                    {cs.currency} ÖZETİ
                  </p>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Toplam Sözleşme:</span>
                  <span className="font-bold text-slate-900">{cs.total} {cs.currency}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span className="font-semibold">Toplam Tahsil Edilen:</span>
                  <span className="font-bold">{cs.paid} {cs.currency}</span>
                </div>
                <div className="border-t border-slate-200 pt-1.5 flex justify-between text-sm font-extrabold text-slate-900">
                  <span>Kalan Bakiye:</span>
                  <span className={cs.remaining === 0 ? "text-emerald-600" : "text-brand-700"}>
                    {cs.remaining === 0 ? "0 (Borç Yoktur)" : `${cs.remaining} ${cs.currency}`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Hukuki Beyan */}
        <div className="text-[11px] text-slate-500 leading-relaxed pt-4 border-t border-slate-100">
          İşbu makbuz, Advice Yurtdışı Eğitim & Danışmanlık bünyesinde öğrencinin seçmiş olduğu eğitim ve danışmanlık hizmeti için yapılan ödemelerin resmi belgesidir. Sözleşme maddeleri ve program iade koşulları geçerlidir.
        </div>

        {/* Kaşe ve İmza */}
        <div className="pt-8 border-t border-slate-200 flex items-end justify-between text-xs text-slate-600">
          <div className="text-center w-48">
            <div className="h-16 border-b border-dashed border-slate-300 flex items-end justify-center pb-1">
              <span className="text-[10px] font-mono text-slate-400">[Öğrenci İmzası]</span>
            </div>
            <p className="text-[11px] font-semibold text-slate-700 mt-1">Öğrenci / Veli</p>
          </div>

          <div className="text-center w-52">
            <div className="h-16 border-b border-dashed border-slate-300 flex items-end justify-center pb-1">
              <span className="text-[10px] font-mono text-slate-400">[Yetkili Kaşe & İmza]</span>
            </div>
            <p className="text-[11px] font-semibold text-slate-700 mt-1">Advice Yurtdışı Eğitim Ltd. Şti.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
