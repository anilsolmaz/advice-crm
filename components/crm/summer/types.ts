// components/crm/summer/types.ts
import {
  SUMMER_DOCS,
  UKVI_DOC_TYPES,
  computeInstallmentState,
  formatMoney,
} from "@/lib/summer/constants";
import type { DocumentType } from "@prisma/client";

export interface SummerProgramDTO {
  id: string;
  kind: string;
  name: string;
  place: string;
  country: string;
  ageRange: string;
  dateRangeText: string;
  startDate: string;
  currency: string;
  individualPrice: number;
  groupPrice: number;
  capacity: number;
  includedItems: string | null;
  addonIds: string[];
}

export interface SummerAddonDTO {
  id: string;
  name: string;
  currency: string;
  price: number;
  includedItems: string | null;
  programIds: string[];
}

export interface SchoolGroupDTO {
  id: string;
  institutionName: string;
  city: string;
  institutionType: string;
  teacherName: string;
  teacherPhone: string;
  programId: string;
  includedAddonIds: string[];
  capacity: number;
  freeRatioRule: string | null;
  flightInfo: string | null;
  visaDocDeadline: string | null;
}

export interface SummerInstallmentDTO {
  id: string;
  sequence: number;
  amount: number;
  currency: string;
  dueDate: string;
  status: string;
  isPaid: boolean;
  paidAt: string | null;
  paymentMethod: string | null;
  notifiedAt: string | null;
}

export interface SummerDocDTO {
  id: string | null;
  type: DocumentType;
  label: string;
  short: string;
  isUkvi: boolean;
  status: "APPROVED" | "PENDING" | "REVISION_REQUESTED" | "MISSING";
  fileName: string | null;
  fileUrl: string | null;
  rejectionReason: string | null;
  uploadedToUkvi: boolean;
}

export interface SummerRegistrationDTO {
  id: string;
  studentId: string;
  type: "GROUP" | "INDIVIDUAL";
  groupId: string | null;
  groupName: string | null;
  programId: string;
  programName: string;
  programPlace: string;
  programDates: string;
  programStartDate: string;
  selectedAddonIds: string[];
  studentName: string;
  studentAge: number | null;
  studentGrade: string | null;
  studentSchool: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string | null;
  portalToken: string | null;
  totalAmount: number;
  currency: string;
  ukviLink: string | null;
  ukviGwf: string | null;
  ukviStatus: string;
  ukviAppointmentDate: string | null;
  ukviNote: string | null;
  shirtSize: string | null;
  healthNotes: string | null;
  tcPlain: string;
  passportPlain: string;
  passportExpiry: string | null;
  dateOfBirth: string | null;
  contract: {
    id: string | null;
    status: "NOT_SENT" | "PENDING_SIGNATURE" | "SIGNED" | "DECLINED";
    sentAt: string | null;
    signedAt: string | null;
    signedByName: string | null;
  };
  installments: SummerInstallmentDTO[];
  docs: SummerDocDTO[];
  form: Record<string, string> | null;
  formSubmittedAt: string | null;
  logs: {
    id: string;
    ts: string;
    by: string;
    text: string;
  }[];
}

export function getPaymentSummary(r: SummerRegistrationDTO) {
  const paid = r.installments
    .filter((i) => i.isPaid)
    .reduce((s, i) => s + i.amount, 0);
  const late = r.installments.filter(
    (i) => computeInstallmentState(i) === "Gecikti",
  );
  const notified = r.installments.filter(
    (i) => computeInstallmentState(i) === "Bildirildi",
  );
  const next = r.installments.find((i) => !i.isPaid) || null;
  const lateAmt = late.reduce((s, i) => s + i.amount, 0);
  const pct = r.totalAmount > 0 ? Math.min(100, (paid / r.totalAmount) * 100) : 0;
  return { paid, late, notified, lateAmt, next, pct };
}

export function getDocStats(r: SummerRegistrationDTO) {
  const approvedCount = r.docs.filter((d) => d.status === "APPROVED").length;
  const missingDocs = r.docs.filter(
    (d) => d.status === "MISSING" || d.status === "REVISION_REQUESTED",
  );
  const ukviDocs = r.docs.filter((d) => UKVI_DOC_TYPES.includes(d.type));
  const ukviUploaded = ukviDocs.filter((d) => d.uploadedToUkvi).length;
  return {
    approvedCount,
    totalDocs: SUMMER_DOCS.length,
    missingDocs,
    ukviDocs,
    ukviUploaded,
    ukviTotal: ukviDocs.length,
  };
}

/** Business Rule: "Dosya tamam" = contract signed + all 7 docs approved + no overdue installments */
export function isRegistrationComplete(r: SummerRegistrationDTO) {
  const p = getPaymentSummary(r);
  const d = getDocStats(r);
  return (
    r.contract.status === "SIGNED" &&
    d.approvedCount === d.totalDocs &&
    p.late.length === 0
  );
}

export function buildParentReminderMessage(r: SummerRegistrationDTO): string {
  const p = getPaymentSummary(r);
  const d = getDocStats(r);
  const lines: string[] = [];
  if (p.late.length > 0) {
    lines.push(
      `• ${p.late
        .map(
          (i) =>
            `${i.sequence}. taksit ${formatMoney(i.amount, r.currency)} (vade ${new Date(i.dueDate).toLocaleDateString("tr-TR")})`,
        )
        .join(", ")} ödemesi gecikmiş görünüyor. Ödeme yaptıysanız dekontu veli portalından iletebilirsiniz.`,
    );
  }
  if (r.contract.status !== "SIGNED") {
    lines.push(
      "• Katılım sözleşmesi imzanızı bekliyor; veli portalındaki bağlantıdan birkaç dakikada imzalayabilirsiniz.",
    );
  }
  if (!r.form) {
    lines.push(
      "• Başvuru & vize bilgi formu henüz doldurulmadı; veli portalından doldurabilirsiniz.",
    );
  }
  if (d.missingDocs.length > 0) {
    lines.push(
      `• Eksik evraklar: ${d.missingDocs
        .map((x) => x.label + (x.status === "REVISION_REQUESTED" ? " (yeniden yüklenmeli)" : ""))
        .join(", ")}.`,
    );
  }
  if (lines.length === 0) return "";
  return `Merhaba ${r.guardianName},\n${r.studentName} için ${r.programName} kaydında tamamlanması gerekenler:\n${lines.join("\n")}\nSorunuz olursa bize buradan yazabilirsiniz. Advice Yaz Okulları`;
}

/** Business Rule: Teacher summary NEVER includes monetary payment amounts! */
export function buildTeacherSummary(
  group: SchoolGroupDTO,
  regs: SummerRegistrationDTO[],
): string {
  const incomplete = regs.filter((r) => !isRegistrationComplete(r));
  const lines = [
    `Merhaba ${group.teacherName},`,
    `${group.institutionName} (${regs.length} öğrenci) için güncel dosya özeti:`,
    `• Sözleşmesi imzalı: ${regs.filter((r) => r.contract.status === "SIGNED").length}/${regs.length}`,
    `• Başvuru formu dolduran: ${regs.filter((r) => !!r.form).length}/${regs.length}`,
    `• Tüm evrakları onaylı: ${regs.filter((r) => getDocStats(r).approvedCount === SUMMER_DOCS.length).length}/${regs.length}`,
    "",
  ];
  if (incomplete.length === 0) {
    lines.push("Tüm öğrencilerin dosyaları eksiksiz tamamlanmıştır.");
  } else {
    lines.push("Eksiği olan öğrenciler (tutar bilgisi gizlenmiştir):");
    for (const r of incomplete) {
      const p = getPaymentSummary(r);
      const d = getDocStats(r);
      const tags: string[] = [];
      if (r.contract.status !== "SIGNED") tags.push("Sözleşme");
      if (!r.form) tags.push("Başvuru formu");
      if (d.missingDocs.length > 0) {
        tags.push(`Evrak (${d.missingDocs.map((x) => x.label).join(", ")})`);
      }
      if (p.late.length > 0) tags.push("Ödeme takibi");
      lines.push(`- ${r.studentName}: ${tags.join(" · ")}`);
    }
  }
  lines.push("", "Sevgiler, Advice Yaz Okulları Ekibi");
  return lines.join("\n");
}

export function groupCurrencyTotals(
  items: { currency: string; amount: number }[],
): { currency: string; amount: number }[] {
  const map: Record<string, number> = {};
  for (const item of items) {
    if (!item.amount) continue;
    map[item.currency] = (map[item.currency] || 0) + item.amount;
  }
  return Object.entries(map).map(([currency, amount]) => ({ currency, amount }));
}
