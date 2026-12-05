// app/api/accounting/export/route.ts
import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import type { Currency, Program } from "@prisma/client";
import { getCurrentUser, hasAccountingAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import {
  CATEGORY_LABELS,
  CURRENCY_ORDER,
  PROGRAM_LABELS,
} from "@/lib/accounting/currencySummary";
import {
  PAYMENT_METHOD_LABELS,
  getInstallmentPaidAmount,
  getInstallmentRemainingAmount,
} from "@/lib/utils/currency";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
  row.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F2B46" },
  };
  row.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  row.height = 24;
}

function fmtDate(d: Date | null | undefined): string {
  if (!d) return "";
  return d.toLocaleDateString("tr-TR", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function fmtDateTime(d: Date | null | undefined): string {
  if (!d) return "";
  return d.toLocaleString("tr-TR", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli" }, { status: 401 });
  }
  if (!hasAccountingAccess(user)) {
    return NextResponse.json({ error: "Muhasebe yetkisi gereklidir" }, { status: 403 });
  }

  const url = new URL(request.url);
  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");
  const currencyParam = url.searchParams.get("currency");
  const programParam = url.searchParams.get("program");

  const validCurrency =
    currencyParam && CURRENCY_ORDER.includes(currencyParam as Currency)
      ? (currencyParam as Currency)
      : null;

  const validPrograms: Program[] = [
    "WORK_AND_TRAVEL",
    "ACADEMY",
    "LANGUAGE_SCHOOL",
    "SUMMER_CAMP",
    "VISA_CONSULTING",
  ];
  const validProgram =
    programParam && validPrograms.includes(programParam as Program)
      ? (programParam as Program)
      : null;

  const fromDate = fromParam ? new Date(`${fromParam}T00:00:00.000Z`) : null;
  const toDate = toParam ? new Date(`${toParam}T23:59:59.999Z`) : null;

  const [entries, students] = await Promise.all([
    prisma.accountingEntry.findMany({
      where: {
        ...(validCurrency ? { currency: validCurrency } : {}),
        ...(fromDate || toDate
          ? {
              transactionDate: {
                ...(fromDate ? { gte: fromDate } : {}),
                ...(toDate ? { lte: toDate } : {}),
              },
            }
          : {}),
        ...(validProgram ? { student: { program: validProgram } } : {}),
      },
      include: {
        student: { include: { user: true } },
        partnerSchool: true,
        advisor: { select: { fullName: true } },
      },
      orderBy: { transactionDate: "desc" },
    }),
    prisma.student.findMany({
      where: validProgram ? { program: validProgram } : undefined,
      include: {
        user: true,
        advisor: { select: { fullName: true } },
        payments: {
          include: {
            installments: { orderBy: { sequence: "asc" } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const now = new Date();
  const wb = new ExcelJS.Workbook();
  wb.creator = "Advice CRM";
  wb.created = now;

  // ── Sheet 1: Kasa & Banka Hareketleri ──────────────────────────────────────
  const wsEntries = wb.addWorksheet("Kasa & Banka Hareketleri", {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  wsEntries.addRow(["Advice CRM — Kasa, Banka & Komisyon Hareketleri"]);
  wsEntries.getRow(1).font = { bold: true, size: 12, color: { argb: "FF0F2B46" } };
  const h1 = wsEntries.addRow([
    "Tarih / Saat (TSİ)",
    "Tür",
    "Kategori",
    "Ödeme Kanalı",
    "Açıklama",
    "Öğrenci / Okul",
    "Danışman",
    "Para Birimi",
    "Tutar",
    "Orijinal Tutar",
    "Kur",
    "Notlar",
  ]);
  styleHeaderRow(h1);

  for (const e of entries) {
    const typeLabel =
      e.type === "INCOME"
        ? "ALINAN (GELİR)"
        : e.type === "EXPENSE"
          ? "VERİLEN (GİDER)"
          : "KOMİSYON";
    const pm = e.paymentMethod || "BANK_TRANSFER";
    const pmLabel = PAYMENT_METHOD_LABELS[pm] || pm;
    const catLabel = CATEGORY_LABELS[e.category] || e.category;
    const amountVal = Number(e.amount);
    const origStr =
      e.originalAmount && e.originalCurrency
        ? `${Number(e.originalAmount)} ${e.originalCurrency}`
        : "";

    wsEntries.addRow([
      fmtDateTime(e.transactionDate),
      typeLabel,
      catLabel,
      pmLabel,
      e.description,
      e.student?.user.fullName || e.partnerSchool?.name || "Genel",
      e.advisor?.fullName || "—",
      e.currency,
      e.type === "EXPENSE" ? -amountVal : amountVal,
      origStr,
      e.exchangeRate ? Number(e.exchangeRate) : "",
      e.notes || "",
    ]);
  }

  wsEntries.columns.forEach((col, i) => {
    col.width = i === 4 ? 36 : i === 5 || i === 11 ? 24 : 16;
  });

  // ── Sheet 2: Alacaklar & Taksitler ─────────────────────────────────────────
  const wsInst = wb.addWorksheet("Alacaklar & Taksitler", {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  wsInst.addRow(["Advice CRM — Öğrenci Taksitleri & Açık Alacaklar"]);
  wsInst.getRow(1).font = { bold: true, size: 12, color: { argb: "FF0F2B46" } };
  const h2 = wsInst.addRow([
    "Öğrenci",
    "Program",
    "Danışman",
    "Ödeme Planı",
    "Taksit No",
    "Vade Tarihi",
    "Durum",
    "Para Birimi",
    "Taksit Tutarı",
    "Ödenen",
    "Kalan Bakiye",
    "Ödeme Kanalı",
    "Tahsilat Tarihi",
  ]);
  styleHeaderRow(h2);

  for (const s of students) {
    for (const p of s.payments) {
      for (const inst of p.installments) {
        if (validCurrency && inst.currency !== validCurrency) continue;
        const planAmt = Number(inst.amount);
        const paidAmt = getInstallmentPaidAmount(inst);
        const remAmt = getInstallmentRemainingAmount(inst);
        const isOverdueRow = !inst.isPaid && inst.dueDate < now;
        const statusLabel = inst.isPaid
          ? "Ödendi"
          : isOverdueRow
            ? "Gecikmiş"
            : paidAmt > 0
              ? "Kısmi Ödendi"
              : "Bekliyor";
        const pm = inst.paymentMethod || "";
        const pmLabel = pm ? PAYMENT_METHOD_LABELS[pm] || pm : "";

        wsInst.addRow([
          s.user.fullName,
          PROGRAM_LABELS[s.program] || s.program,
          s.advisor?.fullName || "—",
          p.description,
          `#${inst.sequence}`,
          fmtDate(inst.dueDate),
          statusLabel,
          inst.currency,
          planAmt,
          paidAmt,
          remAmt,
          pmLabel,
          fmtDateTime(inst.paidAt),
        ]);
      }
    }
  }

  wsInst.columns.forEach((col, i) => {
    col.width = i === 0 || i === 3 ? 26 : 16;
  });

  // ── Sheet 3: Öğrenci Cari Özeti ────────────────────────────────────────────
  const wsCari = wb.addWorksheet("Öğrenci Cari Özeti", {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  wsCari.addRow(["Advice CRM — Öğrenci Bazlı Cari & Tahsilat Özeti"]);
  wsCari.getRow(1).font = { bold: true, size: 12, color: { argb: "FF0F2B46" } };
  const h3 = wsCari.addRow([
    "Öğrenci",
    "Program",
    "Danışman",
    "Para Birimi",
    "Toplam Anlaşma",
    "Tahsil Edilen",
    "Kalan Borç",
    "Tahsilat Oranı (%)",
    "Geciken Taksit",
    "Durum",
  ]);
  styleHeaderRow(h3);

  for (const s of students) {
    const byCurrency = new Map<
      Currency,
      { contracted: number; paid: number; remaining: number; overdueCount: number }
    >();

    for (const p of s.payments) {
      if (validCurrency && p.currency !== validCurrency) continue;
      if (p.installments.length === 0) {
        const cur = p.currency;
        const prev = byCurrency.get(cur) || {
          contracted: 0,
          paid: 0,
          remaining: 0,
          overdueCount: 0,
        };
        const total = Number(p.totalAmount);
        prev.contracted += total;
        if (p.status === "PAID") {
          prev.paid += total;
        } else {
          prev.remaining += total;
        }
        byCurrency.set(cur, prev);
        continue;
      }

      for (const inst of p.installments) {
        const cur = inst.currency;
        const prev = byCurrency.get(cur) || {
          contracted: 0,
          paid: 0,
          remaining: 0,
          overdueCount: 0,
        };
        prev.contracted += Number(inst.amount);
        prev.paid += getInstallmentPaidAmount(inst);
        prev.remaining += getInstallmentRemainingAmount(inst);
        if (!inst.isPaid && inst.dueDate < now) {
          prev.overdueCount += 1;
        }
        byCurrency.set(cur, prev);
      }
    }

    if (byCurrency.size === 0) continue;

    for (const [cur, stats] of Array.from(byCurrency.entries())) {
      const rate =
        stats.contracted > 0
          ? Math.round((stats.paid / stats.contracted) * 100)
          : 0;
      const statusLabel =
        stats.remaining <= 0.01
          ? "Tamamlandı"
          : stats.overdueCount > 0
            ? "Gecikmiş"
            : stats.paid > 0
              ? "Kısmi Ödendi"
              : "Bekliyor";

      wsCari.addRow([
        s.user.fullName,
        PROGRAM_LABELS[s.program] || s.program,
        s.advisor?.fullName || "—",
        cur,
        Math.round(stats.contracted * 100) / 100,
        Math.round(stats.paid * 100) / 100,
        Math.round(stats.remaining * 100) / 100,
        `${rate}%`,
        stats.overdueCount,
        statusLabel,
      ]);
    }
  }

  wsCari.columns.forEach((col, i) => {
    col.width = i === 0 ? 26 : 18;
  });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const dateStr = now.toISOString().slice(0, 10);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="advice-muhasebe-${dateStr}.xlsx"`,
    },
  });
}
