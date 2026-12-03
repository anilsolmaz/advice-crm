// app/api/students/[id]/receipt-pdf/route.ts
import React from "react";
import { NextResponse } from "next/server";
import type { DocumentProps } from "@react-pdf/renderer";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, canStaffAccessStudent } from "@/lib/auth/session";
import { isStaff, isStudent } from "@/lib/auth/roles";
import { PROGRAM_LABELS } from "@/types/crm";
import { formatDate } from "@/lib/utils/date";
import { toEnglishUpper } from "@/lib/utils/text";
import {
  getInstallmentPaidAmount,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils/currency";
import { ReceiptPdf, type ReceiptPdfData } from "@/lib/receipt/ReceiptPdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: { id: string } },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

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
    return NextResponse.json({ error: "Öğrenci bulunamadı." }, { status: 404 });
  }

  const allowed =
    (isStaff(user.role) && canStaffAccessStudent(user, student)) ||
    (isStudent(user.role) && student.userId === user.id);
  if (!allowed) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const url = new URL(req.url);
  const paymentIdFilter = url.searchParams.get("paymentId");
  const selectedPayments = paymentIdFilter
    ? student.payments.filter((p) => p.id === paymentIdFilter)
    : student.payments;

  if (selectedPayments.length === 0) {
    return NextResponse.json({ error: "Ödeme kaydı bulunamadı." }, { status: 404 });
  }

  const totalsMap = new Map<string, { total: number; paid: number }>();

  const paymentPlans = selectedPayments.map((p) => {
    const total = Number(p.totalAmount);
    const paid = Number(
      p.installments
        .reduce((sum, i) => sum + getInstallmentPaidAmount(i), 0)
        .toFixed(2),
    );
    const remaining = Math.max(0, Number((total - paid).toFixed(2)));

    const cur = String(p.currency);
    const prev = totalsMap.get(cur) || { total: 0, paid: 0 };
    totalsMap.set(cur, { total: prev.total + total, paid: prev.paid + paid });

    return {
      id: p.id,
      description: p.description,
      currency: cur,
      totalAmount: total.toLocaleString("en-US", { maximumFractionDigits: 2 }),
      paidAmount: paid.toLocaleString("en-US", { maximumFractionDigits: 2 }),
      remainingAmount: remaining.toLocaleString("en-US", { maximumFractionDigits: 2 }),
      installments: p.installments.map((inst) => {
        const instPaid = getInstallmentPaidAmount(inst);
        const ch = inst.paymentMethod
          ? PAYMENT_METHOD_LABELS[inst.paymentMethod] || inst.paymentMethod
          : "";
        const fxInfo =
          inst.paidOriginalAmt &&
          inst.paidCurrency &&
          inst.paidCurrency !== inst.currency
            ? ` (${Number(inst.paidOriginalAmt)} ${inst.paidCurrency} @ ${Number(inst.exchangeRate || 1)})`
            : "";
        return {
          sequence: inst.sequence,
          dueDate: formatDate(inst.dueDate),
          amount: Number(inst.amount).toLocaleString("en-US", { maximumFractionDigits: 2 }),
          currency: String(inst.currency),
          paidAt: inst.paidAt ? formatDate(inst.paidAt) : null,
          isPaid: inst.isPaid,
          statusLabel: inst.isPaid
            ? "Tahsil Edildi"
            : instPaid > 0
            ? `Kismi (${instPaid} ${inst.currency})`
            : "Beklemede",
          channelNote: instPaid > 0 ? `${ch}${fxInfo}` : "-",
        };
      }),
    };
  });

  const totalsByCurrency = Array.from(totalsMap.entries()).map(
    ([currency, { total, paid }]) => {
      const rem = Math.max(0, total - paid);
      return {
        currency,
        total: total.toLocaleString("en-US", { maximumFractionDigits: 2 }),
        paid: paid.toLocaleString("en-US", { maximumFractionDigits: 2 }),
        remaining: rem === 0 ? "0" : rem.toLocaleString("en-US", { maximumFractionDigits: 2 }),
      };
    },
  );

  const data: ReceiptPdfData = {
    receiptNo: `ADV-${new Date().getFullYear()}-${student.id.slice(0, 6).toUpperCase()}`,
    issueDate: formatDate(new Date()),
    studentName: student.user.fullName,
    studentEmail: student.user.email,
    studentPhone: student.user.phone || "-",
    programLabel: PROGRAM_LABELS[student.program] || student.program,
    termYear: student.termYear,
    nationalId: student.profile?.nationalId || "Girilmedi",
    passportNumber: student.profile?.passportNumber || "Girilmedi",
    payments: paymentPlans,
    totalsByCurrency,
  };

  const pdfBuffer = await renderToBuffer(
    ReceiptPdf({ data }) as React.ReactElement<DocumentProps>,
  );

  const safeName =
    toEnglishUpper(student.user.fullName)
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "STUDENT";
  const fileName = `MAKBUZ_${safeName}_${student.termYear}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
