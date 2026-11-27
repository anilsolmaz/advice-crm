// lib/excel/exporter.ts
// ─────────────────────────────────────────────────────────────────────────────
// Server-side .xlsx generator using ExcelJS.
// Supports Summer School exports (Group List, UK Standard Visitor Visa List, Full),
// Academy v2 Application List, and WAT Filtered Student Reports.
// ─────────────────────────────────────────────────────────────────────────────
import ExcelJS from "exceljs";

export interface SummerGroupExportRow {
  no: number;
  studentName: string;
  age: number | string;
  school: string;
  guardianName: string;
  guardianPhone: string;
  contractStatus: string;
  paidAmount: number;
  totalAmount: number;
  currency: string;
  overdueAmount: number;
  docsSummary: string;
  formStatus: string;
  visaStatus: string;
  ukviDocsSummary: string;
  gwf: string;
  shirtSize: string;
  healthNotes: string;
}

export interface SummerVisaExportRow {
  no: number;
  firstName: string;
  lastName: string;
  formStatus: string;
  gender: string;
  dateOfBirth: string;
  placeOfBirth: string;
  nationalId: string;
  passportType: string;
  passportNumber: string;
  passportIssueDate: string;
  passportExpiryDate: string;
  address: string;
  guardian1: string;
  guardian1Dob: string;
  guardian1Occupation: string;
  guardian2: string;
  guardian2Dob: string;
  ukHistory: string;
  visaRefusal: string;
  ukviLink: string;
  gwf: string;
  visaStatus: string;
  ukviPassport: string;
  ukviVisaDocs: string;
  ukviConsent: string;
  ukviStudentCert: string;
  appointmentDate: string;
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
  row.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F172A" },
  };
  row.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  row.height = 24;
}

function addSummerGroupSheet(
  wb: ExcelJS.Workbook,
  title: string,
  subtitle: string,
  rows: SummerGroupExportRow[],
) {
  const ws = wb.addWorksheet("Grup Listesi", {
    views: [{ state: "frozen", ySplit: 3 }],
  });

  ws.addRow([title]);
  ws.getRow(1).font = { bold: true, size: 13, color: { argb: "FF0F172A" } };
  ws.addRow([subtitle]);
  ws.getRow(2).font = { italic: true, size: 10, color: { argb: "FF64748B" } };

  const headers = [
    "No",
    "Öğrenci",
    "Yaş",
    "Okul",
    "Veli",
    "Veli tel",
    "Sözleşme",
    "Ödenen",
    "Toplam",
    "Para birimi",
    "Gecikmiş tutar",
    "Evrak (onaylı/7)",
    "Form",
    "Vize durumu",
    "UKVI'ye yüklenen evrak",
    "GWF",
    "Beden",
    "Sağlık/alerji",
  ];
  const headerRow = ws.addRow(headers);
  styleHeaderRow(headerRow);

  let sumPaid = 0;
  let sumTotal = 0;
  let sumOverdue = 0;
  let signedCount = 0;
  let formCount = 0;

  for (const r of rows) {
    sumPaid += r.paidAmount;
    sumTotal += r.totalAmount;
    sumOverdue += r.overdueAmount;
    if (r.contractStatus === "İmzalandı") signedCount++;
    if (r.formStatus === "Dolduruldu") formCount++;

    ws.addRow([
      r.no,
      r.studentName,
      r.age,
      r.school,
      r.guardianName,
      r.guardianPhone,
      r.contractStatus,
      r.paidAmount,
      r.totalAmount,
      r.currency,
      r.overdueAmount,
      r.docsSummary,
      r.formStatus,
      r.visaStatus,
      r.ukviDocsSummary,
      r.gwf,
      r.shirtSize,
      r.healthNotes,
    ]);
  }

  ws.addRow([]);
  const primaryCurrency = rows[0]?.currency || "GBP";
  const totRow = ws.addRow([
    "",
    `Toplam (${primaryCurrency})`,
    "",
    "",
    "",
    "",
    "",
    sumPaid,
    sumTotal,
    "",
    sumOverdue,
  ]);
  totRow.font = { bold: true };
  ws.addRow([
    "",
    "Tahsilat oranı",
    "",
    "",
    "",
    "",
    "",
    sumTotal > 0 ? `${Math.round((sumPaid / sumTotal) * 100)}%` : "0%",
  ]);
  ws.addRow([
    "",
    "İmzalı sözleşme",
    "",
    "",
    "",
    "",
    `${signedCount} / ${rows.length}`,
  ]);
  ws.addRow([
    "",
    "Formu dolduran",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    `${formCount} / ${rows.length}`,
  ]);

  ws.columns.forEach((col, i) => {
    col.width = i === 0 ? 6 : i === 1 || i === 4 || i === 17 ? 24 : 16;
  });
}

function addSummerVisaSheet(
  wb: ExcelJS.Workbook,
  title: string,
  subtitle: string,
  rows: SummerVisaExportRow[],
) {
  const ws = wb.addWorksheet("Vize Bilgileri", {
    views: [{ state: "frozen", ySplit: 3 }],
  });

  ws.addRow([title]);
  ws.getRow(1).font = { bold: true, size: 13, color: { argb: "FF0F172A" } };
  ws.addRow([subtitle]);
  ws.getRow(2).font = { italic: true, size: 10, color: { argb: "FF64748B" } };

  const headers = [
    "No",
    "Ad",
    "Soyad",
    "Form",
    "Cinsiyet",
    "Doğum tarihi",
    "Doğum yeri",
    "TC kimlik",
    "Pasaport türü",
    "Pasaport no",
    "Pasaport veriliş",
    "Pasaport bitiş",
    "Adres",
    "Veli 1",
    "Veli 1 doğum t.",
    "Veli 1 meslek",
    "Veli 2",
    "Veli 2 doğum t.",
    "UK geçmişi",
    "Vize reddi",
    "UKVI bağlantısı",
    "GWF",
    "Vize durumu",
    "UKVI: Pasaport",
    "UKVI: Vize evrakları",
    "UKVI: Muvafakatname (noter)",
    "UKVI: Öğrenci belgesi",
    "Randevu",
  ];
  const headerRow = ws.addRow(headers);
  styleHeaderRow(headerRow);

  for (const r of rows) {
    ws.addRow([
      r.no,
      r.firstName,
      r.lastName,
      r.formStatus,
      r.gender,
      r.dateOfBirth,
      r.placeOfBirth,
      r.nationalId,
      r.passportType,
      r.passportNumber,
      r.passportIssueDate,
      r.passportExpiryDate,
      r.address,
      r.guardian1,
      r.guardian1Dob,
      r.guardian1Occupation,
      r.guardian2,
      r.guardian2Dob,
      r.ukHistory,
      r.visaRefusal,
      r.ukviLink,
      r.gwf,
      r.visaStatus,
      r.ukviPassport,
      r.ukviVisaDocs,
      r.ukviConsent,
      r.ukviStudentCert,
      r.appointmentDate,
    ]);
  }

  ws.columns.forEach((col, i) => {
    col.width = i === 0 ? 6 : i === 12 || i === 20 ? 32 : 16;
  });
}

export async function buildSummerExcelBuffer(params: {
  template: "group" | "visa" | "full";
  title: string;
  subtitle: string;
  groupRows: SummerGroupExportRow[];
  visaRows: SummerVisaExportRow[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Advice CRM";
  wb.created = new Date();

  if (params.template === "group" || params.template === "full") {
    addSummerGroupSheet(wb, params.title, params.subtitle, params.groupRows);
  }
  if (params.template === "visa" || params.template === "full") {
    addSummerVisaSheet(
      wb,
      `${params.title} — UK Standard Visitor Vize Bilgileri`,
      params.subtitle,
      params.visaRows,
    );
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export async function buildGenericExcelBuffer(params: {
  sheetName: string;
  title: string;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Advice CRM";
  wb.created = new Date();

  const ws = wb.addWorksheet(params.sheetName, {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  ws.addRow([params.title]);
  ws.getRow(1).font = { bold: true, size: 12, color: { argb: "FF0F172A" } };
  const hRow = ws.addRow(params.headers);
  styleHeaderRow(hRow);

  for (const r of params.rows) {
    ws.addRow(r.map((v) => v ?? ""));
  }

  ws.columns.forEach((col) => {
    col.width = 20;
  });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
