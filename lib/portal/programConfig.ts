// lib/portal/programConfig.ts
import type { DocumentType, Program } from "@prisma/client";
import type { ProgramStepItem } from "@/components/portal/dashboard/ProgramStepperWizard";

export interface RequiredDocConfig {
  type: DocumentType;
  label: string;
  description?: string;
  uploadedBy: "STUDENT" | "ADVICE";
  stageHint?: string;
}

export const AGENCY_ONLY_DOC_TYPES: DocumentType[] = [
  "DS_2019",
  "SEVIS_RECEIPT",
  "JOB_OFFER",
  "HEALTH_INSURANCE",
];

/**
 * Program-specific required document lists.
 * Ensures each program (WAT, Academy, Language School, Summer Camp, Visa)
 * tracks its own real required documents and ownership.
 */
export const PROGRAM_REQUIRED_DOCS: Record<Program, RequiredDocConfig[]> = {
  WORK_AND_TRAVEL: [
    { type: "PASSPORT", label: "Pasaport", uploadedBy: "STUDENT" },
    { type: "TRANSCRIPT", label: "Transkript", uploadedBy: "STUDENT" },
    { type: "STUDENT_CERTIFICATE", label: "Öğrenci Belgesi", uploadedBy: "STUDENT" },
    { type: "CRIMINAL_RECORD", label: "Adli Sicil Kaydı", uploadedBy: "STUDENT" },
    {
      type: "CV",
      label: "İngilizce CV",
      uploadedBy: "STUDENT",
      stageHint: "CV Formum bölümünden oluşturabilir veya PDF yükleyebilirsiniz",
    },
    {
      type: "CONTRACT",
      label: "Sözleşme",
      uploadedBy: "ADVICE",
      stageHint: "Kayıt sonrası ADVICE tarafından yüklenir",
    },
    {
      type: "JOB_OFFER",
      label: "İş Teklifi (Job Offer)",
      uploadedBy: "ADVICE",
      stageHint: "İş yerleşimi sonrası ADVICE tarafından yüklenir",
    },
    {
      type: "DS_2019",
      label: "DS-2019 Formu",
      uploadedBy: "ADVICE",
      stageHint: "İş yerleşimi sonrası, vize mülakatı öncesi ADVICE tarafından yüklenir",
    },
    {
      type: "SEVIS_RECEIPT",
      label: "SEVIS Makbuzu",
      uploadedBy: "ADVICE",
      stageHint: "Sponsor & ADVICE tarafından yüklenir",
    },
    {
      type: "HEALTH_INSURANCE",
      label: "Sağlık Sigortası",
      uploadedBy: "ADVICE",
      stageHint: "Sponsor & ADVICE tarafından yüklenir",
    },
  ],
  ACADEMY: [
    { type: "PASSPORT", label: "Pasaport", uploadedBy: "STUDENT" },
    { type: "TRANSCRIPT", label: "Akademik Transkript", uploadedBy: "STUDENT" },
    { type: "DIPLOMA", label: "Diploma / Mezuniyet", uploadedBy: "STUDENT" },
    { type: "CV", label: "Akademik CV", uploadedBy: "STUDENT" },
    { type: "REFERENCE_LETTER", label: "Referans & Niyet Mektubu", uploadedBy: "STUDENT" },
    { type: "LANGUAGE_SCORE_REPORT", label: "Dil Belgesi (IELTS/TOEFL)", uploadedBy: "STUDENT" },
    { type: "BANK_STATEMENT", label: "Banka Sponsor Dökümü", uploadedBy: "STUDENT" },
    { type: "CONTRACT", label: "Danışmanlık Sözleşmesi", uploadedBy: "ADVICE", stageHint: "Kayıt sonrası ADVICE tarafından yüklenir" },
  ],
  LANGUAGE_SCHOOL: [
    { type: "PASSPORT", label: "Pasaport", uploadedBy: "STUDENT" },
    { type: "CONTRACT", label: "Kayıt Sözleşmesi", uploadedBy: "ADVICE", stageHint: "Kayıt sonrası ADVICE tarafından yüklenir" },
    { type: "SPONSOR_LETTER", label: "Sponsor / Kabul Belgesi", uploadedBy: "ADVICE", stageHint: "Okul kabulü sonrası ADVICE tarafından yüklenir" },
    { type: "BANK_STATEMENT", label: "Banka Hesap Dökümü", uploadedBy: "STUDENT" },
    { type: "VISA_APPLICATION_FORM", label: "Vize Başvuru Formu", uploadedBy: "STUDENT" },
    { type: "HEALTH_INSURANCE", label: "Seyahat Sağlık Sigortası", uploadedBy: "ADVICE", stageHint: "ADVICE tarafından yüklenir" },
    { type: "STUDENT_CERTIFICATE", label: "Öğrenci / Mezuniyet Belgesi", uploadedBy: "STUDENT" },
  ],
  SUMMER_CAMP: [
    { type: "PASSPORT", label: "Pasaport", uploadedBy: "STUDENT" },
    { type: "SPONSOR_LETTER", label: "Veli Muvafakatnamesi", uploadedBy: "STUDENT" },
    { type: "CONTRACT", label: "Kayıt Sözleşmesi", uploadedBy: "ADVICE", stageHint: "Kayıt sonrası ADVICE tarafından yüklenir" },
    { type: "HEALTH_INSURANCE", label: "Seyahat Sağlık Sigortası", uploadedBy: "ADVICE", stageHint: "ADVICE tarafından yüklenir" },
    { type: "STUDENT_CERTIFICATE", label: "Öğrenci Belgesi", uploadedBy: "STUDENT" },
    { type: "VISA_APPLICATION_FORM", label: "Vize Başvuru Formu", uploadedBy: "STUDENT" },
  ],
  VISA_CONSULTING: [
    { type: "PASSPORT", label: "Pasaport", uploadedBy: "STUDENT" },
    { type: "VISA_APPLICATION_FORM", label: "Vize Başvuru Formu", uploadedBy: "STUDENT" },
    { type: "BANK_STATEMENT", label: "Banka Hesap Dökümü", uploadedBy: "STUDENT" },
    { type: "HEALTH_INSURANCE", label: "Seyahat Sağlık Sigortası", uploadedBy: "ADVICE", stageHint: "ADVICE tarafından yüklenir" },
    { type: "PHOTO", label: "Biyometrik Fotoğraf", uploadedBy: "STUDENT" },
    { type: "SPONSOR_LETTER", label: "Sponsor / Dilekçe Mektubu", uploadedBy: "STUDENT" },
  ],
};

export function normalizeWatStageIndex(stage?: string | null): number {
  switch (stage) {
    case "DOCUMENT_COLLECTION":
      return 1;
    case "SPONSOR_INTERVIEW":
    case "JOB_SELECTION":
      return 2;
    case "JOB_PLACEMENT":
    case "PAYMENT_COMPLETED":
      return 3;
    case "SEVIS_DS2019":
      return 4;
    case "VISA_PROCESS":
    case "VISA_APPOINTMENT":
    case "VISA_APPROVED":
    case "VISA_DENIED":
    case "ADMIN_PROCESSING":
      return 5;
    case "ORIENTATION_FLIGHT":
    case "ORIENTATION":
    case "DEPARTURE":
      return 6;
    case "PROGRAM_COMPLETED":
      return 7;
    case "PRE_REGISTRATION":
    default:
      return 0;
  }
}

/**
 * Dynamically calculates the student's progress steps based on their program AND real DB state
 * (documents uploaded/approved, sponsor interview, job offers accepted, DS-2019/SEVIS, visa, orientation, completion).
 */
export function buildProgramSteps(student: any): ProgramStepItem[] {
  const program: Program = student.program;
  const docs: any[] = student.documents || [];
  const docTypes = new Set(docs.map((d) => d.type));
  const approvedDocTypes = new Set(
    docs.filter((d) => d.verificationStatus === "APPROVED").map((d) => d.type),
  );

  const allInstallments: any[] = (student.payments || []).flatMap(
    (p: any) => p.installments || [],
  );
  const hasPaidAll =
    allInstallments.length > 0 && allInstallments.every((i) => i.isPaid);

  if (program === "WORK_AND_TRAVEL") {
    const wat = student.watDetail;
    const manualIdx = normalizeWatStageIndex(wat?.currentStage);

    const hasContract =
      docTypes.has("CONTRACT") ||
      (student.contracts || []).some((c: any) => c.status === "SIGNED") ||
      manualIdx >= 1;
    const hasCoreDocs =
      (approvedDocTypes.has("PASSPORT") &&
        approvedDocTypes.has("STUDENT_CERTIFICATE")) ||
      manualIdx >= 2;
    const hasSponsorInterview =
      Boolean(wat?.sponsorInterviewPassed) ||
      Boolean(wat?.sponsorName) ||
      (student.watJobAssignments || []).length > 0 ||
      manualIdx >= 3;
    const hasJobPlaced =
      (student.watJobAssignments || []).some(
        (a: any) => a.status === "ACCEPTED",
      ) ||
      Boolean(wat?.employerName && wat?.jobTitle) ||
      docTypes.has("JOB_OFFER") ||
      manualIdx >= 4;
    const hasDs2019 =
      Boolean(wat?.sponsorDsNumber || wat?.sevisId) ||
      docTypes.has("DS_2019") ||
      manualIdx >= 5;

    const isVisaDenied = wat?.visaStatus === "VISA_DENIED";
    const isAdminProcessing = wat?.visaStatus === "ADMIN_PROCESSING";
    const isVisaApproved =
      !isVisaDenied &&
      !isAdminProcessing &&
      (Boolean(wat?.visaApproved) || manualIdx >= 6);
    const isOrientationFlightDone =
      !isVisaDenied &&
      (Boolean(wat?.orientationCompleted) ||
        Boolean(wat?.usArrivalDate) ||
        manualIdx >= 7);
    const isProgramCompleted =
      !isVisaDenied &&
      (Boolean(wat?.programCompleted) ||
        (wat?.usDepartureDate
          ? new Date(wat.usDepartureDate) < new Date()
          : false) ||
        wat?.currentStage === "PROGRAM_COMPLETED");

    const completionFlags = [
      hasContract,
      hasCoreDocs,
      hasSponsorInterview,
      hasJobPlaced,
      hasDs2019,
      isVisaApproved,
      isOrientationFlightDone,
      isProgramCompleted,
    ];

    // Current step is the first incomplete step (or last step if all complete)
    let currentIdx = completionFlags.findIndex((c) => !c);
    if (currentIdx === -1) currentIdx = 7;
    if (!isVisaDenied && !isAdminProcessing && manualIdx > currentIdx) {
      currentIdx = manualIdx;
    }
    if (isVisaDenied || isAdminProcessing) currentIdx = 5;

    const labels = [
      { label: "Ön Kayıt & Sözleşme", desc: "Sözleşme ve ön kayıt tamamlandı" },
      { label: "Evrak Toplama", desc: "Pasaport ve öğrenci belgesi onayı" },
      { label: "Sponsor Mülakatı", desc: "İngilizce seviye & sponsor değerlendirmesi" },
      { label: "İş Yerleştirme", desc: "İş teklifi onayı (Job Offer)" },
      { label: "SEVIS & DS-2019", desc: "SEVIS kaydı ve DS-2019 çalışma izni" },
      {
        label: isVisaDenied
          ? "Vize Reddedildi"
          : isAdminProcessing
          ? "İdari İşlem (221g)"
          : "Vize Randevusu & Sonuç",
        desc: isVisaDenied
          ? "Vize reddedildi — yeni randevu veya iade için danışmanınızla görüşün"
          : isAdminProcessing
          ? "Konsolosluk ek inceleme (221g) süreci devam ediyor"
          : wat?.visaInterviewDate
          ? "Mülakat tarihi belirlendi — J-1 vize sonucu"
          : "DS-160 formu ve konsolosluk randevusu",
      },
      { label: "Uçuş / Oryantasyon", desc: "Oryantasyon ve ABD'ye varış hazırlığı" },
      { label: "Program Sonu", desc: "ABD dönüşü ve program kapanışı" },
    ];

    return labels.map((item, idx) => ({
      id: idx + 1,
      label: item.label,
      description: item.desc,
      isCompleted: idx < currentIdx || completionFlags[idx],
      isCurrent: idx === currentIdx,
    }));
  }

  if (program === "LANGUAGE_SCHOOL") {
    const ld = student.languageDetail;
    const flags = [
      Boolean(ld?.agreementsDone) || docTypes.has("CONTRACT"),
      Boolean(ld?.agreementsSignedDone) || approvedDocTypes.has("CONTRACT"),
      Boolean(ld?.grossInvoiceDone),
      Boolean(ld?.netInvoiceDone) || hasPaidAll,
      Boolean(ld?.letterOfAcceptanceDone) || docTypes.has("SPONSOR_LETTER"),
    ];
    let currentIdx = flags.findIndex((c) => !c);
    if (currentIdx === -1) currentIdx = 4;

    const labels = [
      { label: "Sözleşme Hazırlığı", desc: "Okul kayıt formu ve anlaşma" },
      { label: "İmzalı Sözleşme", desc: "Öğrenci ve okul imzası" },
      { label: "Okul Faturası", desc: "Gross Invoice oluşturuldu" },
      { label: "Ödeme & Tahsilat", desc: "Okul ödemesi tamamlandı" },
      { label: "Kabul Mektubu", desc: "Resmi kabul belgesi ve vize" },
    ];

    return labels.map((item, idx) => ({
      id: idx + 1,
      label: item.label,
      description: item.desc,
      isCompleted: flags[idx] || idx < currentIdx,
      isCurrent: idx === currentIdx,
    }));
  }

  if (program === "ACADEMY") {
    const apps: any[] = student.academicApplications || [];
    const hasApp = apps.length > 0;
    const hasSent = apps.some((a) => a.status !== "PREPARING");
    const hasOffer =
      apps.some((a) => a.status.includes("OFFER") || a.status === "ENROLLED") ||
      docTypes.has("REFERENCE_LETTER");
    const hasEnrolled = apps.some((a) => a.status === "ENROLLED");

    const flags = [
      docTypes.has("PASSPORT") || docTypes.has("TRANSCRIPT"),
      hasApp,
      hasSent,
      hasOffer,
      hasPaidAll,
      hasEnrolled,
    ];
    let currentIdx = flags.findIndex((c) => !c);
    if (currentIdx === -1) currentIdx = 5;

    const labels = [
      { label: "Akademik Evraklar", desc: "Transkript, CV ve dil belgesi" },
      { label: "Üniversite Seçimi", desc: "Başvuru listesi oluşturuldu" },
      { label: "Başvuru Gönderimi", desc: "Üniversitelere başvuru yapıldı" },
      { label: "Kabul Mektubu", desc: "Üniversite kabul mektubu geldi" },
      { label: "Harç & Ödeme", desc: "Depozito ve danışmanlık ödemesi" },
      { label: "Vize & Kayıt", desc: "Öğrenci vizesi ve kesin kayıt" },
    ];

    return labels.map((item, idx) => ({
      id: idx + 1,
      label: item.label,
      description: item.desc,
      isCompleted: flags[idx] || idx < currentIdx,
      isCurrent: idx === currentIdx,
    }));
  }

  if (program === "SUMMER_CAMP") {
    const sc = student.summerCampDetail;
    const flags = [
      docTypes.has("CONTRACT") || docTypes.has("PASSPORT"),
      docTypes.has("SPONSOR_LETTER"),
      hasPaidAll,
      Boolean(sc?.visaAppointmentDate) || sc?.visaStatus === "APPROVED",
      sc?.visaStatus === "APPROVED",
    ];
    let currentIdx = flags.findIndex((c) => !c);
    if (currentIdx === -1) currentIdx = 4;

    const labels = [
      { label: "Kayıt & Grup Tahsisi", desc: "Kamp merkezi ve tarih seçimi" },
      { label: "Veli Muvafakatnamesi", desc: "Noter onaylı veli izin belgesi" },
      { label: "Ödeme Tamamlandı", desc: "Kamp paket ödemesi" },
      { label: "Vize Başvurusu", desc: "UKVI / Schengen vize randevusu" },
      { label: "Vize Onayı & Uçuş", desc: "Grup uçuşu ve kampa katılım" },
    ];

    return labels.map((item, idx) => ({
      id: idx + 1,
      label: item.label,
      description: item.desc,
      isCompleted: flags[idx] || idx < currentIdx,
      isCurrent: idx === currentIdx,
    }));
  }

  // VISA_CONSULTING default
  const vd = student.visaDetail;
  const flags = [
    docTypes.has("PASSPORT"),
    docTypes.has("VISA_APPLICATION_FORM") && docTypes.has("BANK_STATEMENT"),
    hasPaidAll,
    Boolean(vd?.appointmentDate),
    vd?.decisionStatus === "APPROVED",
  ];
  let currentIdx = flags.findIndex((c) => !c);
  if (currentIdx === -1) currentIdx = 4;

  const labels = [
    { label: "Dosya Açılışı", desc: "Pasaport ve vize türü belirleme" },
    { label: "Evrak Hazırlığı", desc: "Banka, sigorta ve başvuru formu" },
    { label: "Harç & Ücret", desc: "Konsolosluk ve danışmanlık ücreti" },
    { label: "Konsolosluk Randevusu", desc: "Biyometri ve mülakat" },
    { label: "Vize Sonucu", desc: "Pasaport teslimi ve vize onayı" },
  ];

  return labels.map((item, idx) => ({
    id: idx + 1,
    label: item.label,
    description: item.desc,
    isCompleted: flags[idx] || idx < currentIdx,
    isCurrent: idx === currentIdx,
  }));
}
