// app/api/summer/export/route.ts
// Generates real .xlsx Excel files in 3 templates: group | visa | full
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { decryptSensitive } from "@/lib/security/encryption";
import {
  buildSummerExcelBuffer,
  type SummerGroupExportRow,
  type SummerVisaExportRow,
} from "@/lib/excel/exporter";
import {
  SUMMER_DOCS,
  UKVI_DOC_TYPES,
  computeInstallmentState,
} from "@/lib/summer/constants";

function fmtTrDate(d: Date | string | null | undefined) {
  if (!d) return "";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return String(d);
  return `${String(dt.getDate()).padStart(2, "0")}.${String(dt.getMonth() + 1).padStart(2, "0")}.${dt.getFullYear()}`;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "STUDENT") {
    return NextResponse.json({ error: "Yetkisiz erişim" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const template = (searchParams.get("template") || "full") as
    | "group"
    | "visa"
    | "full";
  const groupId = searchParams.get("groupId");
  const type = searchParams.get("type"); // INDIVIDUAL or null

  const group = groupId
    ? await prisma.schoolGroup.findUnique({
        where: { id: groupId },
        include: { program: true },
      })
    : null;

  const regs = await prisma.summerRegistration.findMany({
    where: {
      ...(groupId ? { groupId } : {}),
      ...(type === "INDIVIDUAL" ? { type: "INDIVIDUAL", groupId: null } : {}),
    },
    include: {
      program: true,
      group: true,
      guardian: true,
      formSubmissions: { orderBy: { updatedAt: "desc" }, take: 1 },
      student: {
        include: {
          user: true,
          profile: true,
          contracts: { orderBy: { createdAt: "desc" }, take: 1 },
          documents: true,
          payments: { include: { installments: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const groupRows: SummerGroupExportRow[] = [];
  const visaRows: SummerVisaExportRow[] = [];

  regs.forEach((r, idx) => {
    const insts = r.student.payments.flatMap((p) => p.installments);
    const paidAmount = insts
      .filter((i) => i.isPaid)
      .reduce((s, i) => s + Number(i.amount), 0);
    const overdueAmount = insts
      .filter((i) => computeInstallmentState(i) === "Gecikti")
      .reduce((s, i) => s + Number(i.amount), 0);

    const docs = r.student.documents;
    const approvedCount = SUMMER_DOCS.filter((sd) =>
      docs.some((d) => d.type === sd.type && d.verificationStatus === "APPROVED"),
    ).length;
    const ukviUploadedCount = UKVI_DOC_TYPES.filter((t) =>
      docs.some((d) => d.type === t && d.uploadedToUkvi),
    ).length;

    const contract = r.student.contracts[0];
    const contractLabel =
      contract?.status === "SIGNED"
        ? "İmzalandı"
        : contract?.status === "PENDING_SIGNATURE"
        ? "İmza bekliyor"
        : "Gönderilmedi";

    const form = (r.formSubmissions[0]?.data as Record<string, string>) || null;
    const [firstName, ...lastArr] = r.student.user.fullName.split(" ");
    const lastName = lastArr.join(" ");

    groupRows.push({
      no: idx + 1,
      studentName: r.student.user.fullName,
      age: r.studentAge ?? "",
      school: r.studentSchool || r.group?.institutionName || "Bireysel",
      guardianName: r.guardian?.fullName || "—",
      guardianPhone: r.guardian?.phone || r.student.user.phone || "—",
      contractStatus: contractLabel,
      paidAmount,
      totalAmount: Number(r.totalAmount),
      currency: r.currency,
      overdueAmount,
      docsSummary: `${approvedCount}/${SUMMER_DOCS.length}`,
      formStatus: form ? "Dolduruldu" : "Bekleniyor",
      visaStatus: r.ukviStatus,
      ukviDocsSummary: `${ukviUploadedCount}/${UKVI_DOC_TYPES.length}`,
      gwf: r.ukviGwf || "",
      shirtSize: r.shirtSize || form?.beden || "",
      healthNotes: r.healthNotes || "Yok",
    });

    const ukviDocLabel = (t: (typeof UKVI_DOC_TYPES)[number]) => {
      const d = docs.find((x) => x.type === t);
      if (!d || d.verificationStatus !== "APPROVED") return "Evrak hazır değil";
      return d.uploadedToUkvi ? "Yüklendi" : "Yüklenmedi";
    };

    const tcPlain =
      form?.tc || decryptSensitive(r.student.profile?.nationalId) || "";
    const passPlain =
      form?.pno || decryptSensitive(r.student.profile?.passportNumber) || "";

    visaRows.push({
      no: idx + 1,
      firstName: form?.ad || firstName,
      lastName: form?.soyad || lastName,
      formStatus: form ? "Dolduruldu" : "BEKLENİYOR",
      gender: form?.cinsiyet || r.student.profile?.gender || "",
      dateOfBirth: fmtTrDate(form?.dtarih || r.student.profile?.dateOfBirth),
      placeOfBirth: form?.dyeri || r.student.profile?.placeOfBirth || "",
      nationalId: tcPlain,
      passportType: form?.ptur || "Bordo",
      passportNumber: passPlain,
      passportIssueDate: fmtTrDate(
        form?.pver || r.student.profile?.passportIssueDate,
      ),
      passportExpiryDate: fmtTrDate(
        form?.pbit || r.student.profile?.passportExpiry,
      ),
      address: [form?.adres || r.student.profile?.addressLine1, form?.ilce, form?.il]
        .filter(Boolean)
        .join(", "),
      guardian1: form?.v1ad
        ? `${form.v1yak || "Veli"}: ${form.v1ad} ${form.v1soyad || ""}`.trim()
        : r.guardian?.fullName || "",
      guardian1Dob: fmtTrDate(form?.v1dt),
      guardian1Occupation: form?.v1meslek || "",
      guardian2: form?.v2ad
        ? `${form.v2yak || "Veli"}: ${form.v2ad} ${form.v2soyad || ""}`.trim()
        : "",
      guardian2Dob: fmtTrDate(form?.v2dt),
      ukHistory: form?.ukOnce || "",
      visaRefusal: form?.vizeRed || "",
      ukviLink: r.ukviLink || "",
      gwf: r.ukviGwf || "",
      visaStatus: r.ukviStatus,
      ukviPassport: ukviDocLabel("PASSPORT"),
      ukviVisaDocs: ukviDocLabel("VISA_APPLICATION_FORM"),
      ukviConsent: ukviDocLabel("CONSENT_FORM"),
      ukviStudentCert: ukviDocLabel("STUDENT_CERTIFICATE"),
      appointmentDate: fmtTrDate(r.ukviAppointmentDate),
    });
  });

  // KVKK Audit log when exporting visa sheet containing sensitive PII
  if (template === "visa" || template === "full") {
    await prisma.activityLog.create({
      data: {
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        actionType: "PII_VIEWED",
        title: `Yaz Okulu Excel (${template}) dışa aktarıldı (${regs.length} öğrenci)`,
      },
    });
  }

  const title = group
    ? `${group.institutionName} — ${group.program.name}`
    : type === "INDIVIDUAL"
    ? "Advice Yaz Okulları — Bireysel Kayıtlar"
    : "Advice Yaz Okulları — Tüm Kayıtlar";

  const buffer = await buildSummerExcelBuffer({
    template,
    title,
    subtitle: `Oluşturulma: ${fmtTrDate(new Date())} · Advice Yurtdışı Eğitim`,
    groupRows,
    visaRows,
  });

  const safeFile = title
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 48);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safeFile}_${template}.xlsx"`,
    },
  });
}
