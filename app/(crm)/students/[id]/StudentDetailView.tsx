"use client";

import { useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  User,
  GraduationCap,
  Plane,
  CreditCard,
  FileText,
  MessageSquare,
  Printer,
  Calendar,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Clock,
  Send,
  Plus,
  ShieldCheck,
  Languages,
  Sun,
  Stamp,
  Home,
  HeartPulse,
  AtSign,
  DollarSign,
  Link2,
  Trash2,
  Pencil,
} from "lucide-react";
import type { Program } from "@prisma/client";
import {
  DOCUMENT_TYPE_LABELS,
  PROGRAM_LABELS,
  formatDs160Status,
} from "@/types/crm";
import { ProgramBadge } from "@/components/crm/common/ProgramBadge";
import { EmailComposeModal } from "@/components/crm/common/EmailComposeModal";
import { GenderAvatar } from "@/components/crm/common/GenderAvatar";
import {
  InstallmentCollectModal,
  type FinancialAccountOption,
  type CollectInstallmentTarget,
} from "@/components/crm/students/InstallmentCollectModal";
import { PaymentPlanEditor } from "@/components/crm/students/PaymentPlanEditor";
import { formatDate } from "@/lib/utils/date";
import { formatDisplayEmail } from "@/lib/utils/email";
import { LocalDateTime } from "@/components/common/LocalDateTime";
import { useSubmitGuard } from "@/lib/hooks/useSubmitGuard";
import {
  getInstallmentPaidAmount,
  getInstallmentRemainingAmount,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils/currency";
import { cn } from "@/lib/utils/cn";
import {
  toggleInstallmentPaid,
  advanceWatStep,
  updateWatDetail,
  updateVisaDetail,
  updateAcademyDetail,
  updateSummerCampDetail,
  reviewStudentDocument,
  uploadDocumentByAdvisor,
  createStudentPaymentPlan,
  deleteStudentPaymentPlan,
  enrollExistingStudentInNewProgram,
  deleteStudent,
} from "@/actions/crm/students";
import { createStudentJobLink, createBulkStudentJobLinks } from "@/actions/crm/jobs";
import { createAdvisorNote } from "@/actions/crm/notes";
import {
  sendDs160ReminderEmail,
  sendDocumentReminderEmail,
  sendPaymentReceiptEmail,
} from "@/actions/crm/templates";
import { updateAdvisorDs160Settings } from "@/actions/portal/ds160";
import { CieeProfileTab } from "@/components/crm/students/wat/CieeProfileTab";
import { WatVisaTab } from "@/components/crm/students/wat/WatVisaTab";
import { WatContractPanel } from "@/components/crm/students/wat/WatContractPanel";
import { Ds160PrintableModal } from "@/components/crm/students/wat/Ds160PrintableModal";
import {
  createAcademicApplication,
  updateAcademicApplication,
  deleteAcademicApplication,
  updateLanguageStages,
} from "@/actions/crm/schools";
import { recordWatAccommodationSale } from "@/actions/crm/accounting";
import { useFormState, useFormStatus } from "react-dom";

function NoteSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex items-center gap-1.5 rounded-xl bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50 transition-colors"
    >
      <Send className="h-3.5 w-3.5 text-sky-400" />
      {pending ? "Gönderiliyor…" : "Not / @Mention Gönder"}
    </button>
  );
}

interface Props {
  student: any;
  siblingEnrollments?: {
    id: string;
    program: Program;
    termYear: number;
    enrollmentLabel: string | null;
    isActive: boolean;
  }[];
  staffList?: { id: string; fullName: string }[];
  availableWatJobs?: {
    id: string;
    sponsor: string;
    jobTitle: string;
    location: string;
    hourlyWage: string;
  }[];
  financialAccounts?: FinancialAccountOption[];
  canManageAccounting?: boolean;
}

export function StudentDetailView({
  student,
  siblingEnrollments = [],
  staffList = [],
  availableWatJobs = [],
  financialAccounts = [],
  canManageAccounting = false,
}: Props) {
  const router = useRouter();
  const isWatStudent = student.program === "WORK_AND_TRAVEL";
  const [collectTargetInst, setCollectTargetInst] =
    useState<CollectInstallmentTarget | null>(null);
  const [activeTab, setActiveTab] = useState<
    | "personal"
    | "visa"
    | "program"
    | "applications"
    | "payments"
    | "documents"
    | "notes"
    | "logs"
  >(isWatStudent ? "personal" : "notes");
  const [isPending, startTransition] = useTransition();
  const actionGuard = useSubmitGuard();
  const [noteText, setNoteText] = useState("");
  const [noteTitle, setNoteTitle] = useState("Görüşme Notu");
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showDs160Modal, setShowDs160Modal] = useState(false);
  const [selectedBulkJobIds, setSelectedBulkJobIds] = useState<string[]>([]);
  const [docReminderType, setDocReminderType] = useState<string>("TRANSCRIPT");
  const [docReminderMsg, setDocReminderMsg] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentToast, setPaymentToast] = useState<string | null>(null);
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [showNewProgramModal, setShowNewProgramModal] = useState(false);
  const [newProgramForm, setNewProgramForm] = useState({
    program: "LANGUAGE_SCHOOL" as Program,
    termYear: 2026,
    enrollmentLabel: "",
  });

  // Editable WAT Placement & Visa State
  const [watForm, setWatForm] = useState({
    sponsorName: student.watDetail?.sponsorName || "AWA",
    sponsorDsNumber: student.watDetail?.sponsorDsNumber || "",
    sevisId: student.watDetail?.sevisId || "",
    employerName: student.watDetail?.employerName || "",
    jobTitle: student.watDetail?.jobTitle || "",
    employerState: student.watDetail?.employerState || "",
    currentStage: student.watDetail?.currentStage || "PRE_REGISTRATION",
    passportDeadline: student.watDetail?.passportDeadline
      ? new Date(student.watDetail.passportDeadline).toISOString().slice(0, 10)
      : "2026-03-15",
    visaDeadline: student.watDetail?.visaDeadline
      ? new Date(student.watDetail.visaDeadline).toISOString().slice(0, 10)
      : "2026-04-20",
    visaApproved: Boolean(student.watDetail?.visaApproved),
  });
  const [selectedJobPoolId, setSelectedJobPoolId] = useState(
    availableWatJobs[0]?.id || "",
  );
  const [watSavedMsg, setWatSavedMsg] = useState<string | null>(null);
  const [programSavedMsg, setProgramSavedMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [visaForm, setVisaForm] = useState({
    destinationCountry: student.visaDetail?.destinationCountry || "",
    visaType: (student.visaDetail?.visaType || "TOURIST") as
      | "TOURIST"
      | "STUDENT"
      | "WORK"
      | "TRANSIT",
    appointmentDate: student.visaDetail?.appointmentDate
      ? new Date(student.visaDetail.appointmentDate).toISOString().slice(0, 10)
      : "",
    applicationDate: student.visaDetail?.applicationDate
      ? new Date(student.visaDetail.applicationDate).toISOString().slice(0, 10)
      : "",
    visaDeadline: student.visaDetail?.visaDeadline
      ? new Date(student.visaDetail.visaDeadline).toISOString().slice(0, 10)
      : "",
    targetConsulate: student.visaDetail?.targetConsulate || "",
    decisionStatus: student.visaDetail?.decisionStatus || "WAITING_APPOINTMENT",
    ukviLink: student.visaDetail?.ukviLink || "",
    notes: student.visaDetail?.notes || "",
  });
  const [academyForm, setAcademyForm] = useState({
    targetCountry: student.academyDetail?.targetCountry || "",
    targetUniversity: student.academyDetail?.targetUniversity || "",
    targetProgram: student.academyDetail?.targetProgram || "",
    academicLevel: student.academyDetail?.academicLevel || "",
    intakeYear: student.academyDetail?.intakeYear
      ? String(student.academyDetail.intakeYear)
      : "",
    intakeSeason: student.academyDetail?.intakeSeason || "",
    applicationStatus: student.academyDetail?.applicationStatus || "Hazırlanıyor",
    ieltsOverall: student.academyDetail?.ieltsOverall
      ? String(student.academyDetail.ieltsOverall)
      : "",
    notes: student.academyDetail?.notes || "",
  });
  const [campForm, setCampForm] = useState({
    targetCountry: student.summerCampDetail?.targetCountry || "",
    campName: student.summerCampDetail?.campName || "",
    campProvider: student.summerCampDetail?.campProvider || "",
    startDate: student.summerCampDetail?.startDate
      ? new Date(student.summerCampDetail.startDate).toISOString().slice(0, 10)
      : "",
    endDate: student.summerCampDetail?.endDate
      ? new Date(student.summerCampDetail.endDate).toISOString().slice(0, 10)
      : "",
    guardianName: student.summerCampDetail?.guardianName || "",
    guardianPhone: student.summerCampDetail?.guardianPhone || "",
    guardianEmail: student.summerCampDetail?.guardianEmail || "",
    ukviLink: student.summerCampDetail?.ukviLink || "",
    visaAppointmentDate: student.summerCampDetail?.visaAppointmentDate
      ? new Date(student.summerCampDetail.visaAppointmentDate).toISOString().slice(0, 10)
      : "",
    visaStatus: student.summerCampDetail?.visaStatus || "PENDING",
    notes: student.summerCampDetail?.notes || "",
  });
  const [advisorDs160No, setAdvisorDs160No] = useState(
    student.watDetail?.ds160ConfirmationNo || "",
  );
  const [advisorSevisId, setAdvisorSevisId] = useState(
    student.watDetail?.sevisId || "",
  );

  // Advisor New Payment Plan State (with Pre-Registration Fee + Manual Custom Installments)
  const [showNewPaymentForm, setShowNewPaymentForm] = useState(false);
  const [newPaymentForm, setNewPaymentForm] = useState({
    description: "Work & Travel Program Bedeli",
    totalAmount: "3000",
    preRegistrationFee: "750",
    preRegistrationPaid: canManageAccounting,
    currency: "USD" as "USD" | "EUR" | "GBP" | "TRY",
    installmentCount: 3,
    firstDueDate: new Date().toISOString().slice(0, 10),
  });
  const [customInstallments, setCustomInstallments] = useState<
    { amount: string; dueDate: string }[]
  >(() => {
    const start = new Date();
    return [0, 1, 2].map((i) => {
      const d = new Date(start);
      d.setMonth(d.getMonth() + i + 1);
      return { amount: "750", dueDate: d.toISOString().slice(0, 10) };
    });
  });

  function recalculateEqualInstallments(
    totalStr: string,
    preRegStr: string,
    count: number,
    firstDateStr: string,
  ) {
    const total = Number(totalStr) || 0;
    const preReg = Math.max(0, Number(preRegStr) || 0);
    const rem = Math.max(0, Math.round((total - preReg) * 100) / 100);
    const safeCount = Math.max(1, Math.min(12, count || 1));
    const per = Math.round((rem / safeCount) * 100) / 100;
    const start = firstDateStr ? new Date(firstDateStr) : new Date();
    setCustomInstallments(
      Array.from({ length: safeCount }).map((_, idx) => {
        const d = new Date(start);
        d.setMonth(d.getMonth() + idx + (preReg > 0 ? 1 : 0));
        const amt =
          idx === safeCount - 1
            ? Math.round((rem - per * (safeCount - 1)) * 100) / 100
            : per;
        return {
          amount: String(amt),
          dueDate: d.toISOString().slice(0, 10),
        };
      }),
    );
  }

  // Advisor Document Upload State
  const [advisorDocType, setAdvisorDocType] = useState("DS_2019");
  const [advisorDocFile, setAdvisorDocFile] = useState<File | null>(null);
  const [isUploadingAdvisorDoc, setIsUploadingAdvisorDoc] = useState(false);

  // WAT Accommodation Commission state
  const [accSold, setAccSold] = useState<boolean>(
    !!student.watDetail?.accommodationSold,
  );
  const [accComm, setAccComm] = useState<string>(
    student.watDetail?.accommodationCommission
      ? String(student.watDetail.accommodationCommission)
      : "250",
  );

  // Language 5-Stage state
  const ld = student.languageDetail;
  const [langStages, setLangStages] = useState({
    agreementsDone: !!ld?.agreementsDone,
    agreementsDate: ld?.agreementsDate
      ? new Date(ld.agreementsDate).toISOString().slice(0, 10)
      : "",
    agreementsSignedDone: !!ld?.agreementsSignedDone,
    agreementsSignedDate: ld?.agreementsSignedDate
      ? new Date(ld.agreementsSignedDate).toISOString().slice(0, 10)
      : "",
    grossInvoiceDone: !!ld?.grossInvoiceDone,
    grossInvoiceDate: ld?.grossInvoiceDate
      ? new Date(ld.grossInvoiceDate).toISOString().slice(0, 10)
      : "",
    grossInvoiceAmount: ld?.grossInvoiceAmount
      ? String(ld.grossInvoiceAmount)
      : "3600",
    netInvoiceDone: !!ld?.netInvoiceDone,
    netInvoiceDate: ld?.netInvoiceDate
      ? new Date(ld.netInvoiceDate).toISOString().slice(0, 10)
      : "",
    netInvoiceAmount: ld?.netInvoiceAmount
      ? String(ld.netInvoiceAmount)
      : "2880",
    letterOfAcceptanceDone: !!ld?.letterOfAcceptanceDone,
    letterOfAcceptanceDate: ld?.letterOfAcceptanceDate
      ? new Date(ld.letterOfAcceptanceDate).toISOString().slice(0, 10)
      : "",
  });

  // New Academic Application state
  const [newApp, setNewApp] = useState({
    institutionName: "",
    country: "Almanya",
    courseName: "",
    degree: "M.Sc.",
    intake: "Fall 2026",
    priority: 1,
    status: "PREPARING",
    applicationDeadline: "2026-07-15",
    visaDeadline: "2026-08-30",
    notes: "",
  });

  const [noteState, noteAction] = useFormState(
    createAdvisorNote.bind(null, student.id),
    { success: true },
  );

  const profile = student.profile;
  const watDetail = student.watDetail;
  const academyDetail = student.academyDetail;
  const languageDetail = student.languageDetail;
  const summerCampDetail = student.summerCampDetail;
  const visaDetail = student.visaDetail;
  const payments = student.payments;
  const documents = student.documents;
  const notes = student.advisorNotes;
  const applications = student.academicApplications || [];
  const jobAssignments = student.watJobAssignments || [];
  const displayEmail = formatDisplayEmail(student.user.email);

  const paymentSummary = useMemo(() => {
    if (!payments || payments.length === 0) return null;
    const primaryCurrency = payments[0]?.currency || "USD";
    const sameCurrencyPayments = payments.filter((p: any) => p.currency === primaryCurrency);

    const total = sameCurrencyPayments.reduce(
      (sum: number, p: any) => sum + Number(p.totalAmount || 0),
      0,
    );
    const paid = sameCurrencyPayments.reduce((pSum: number, p: any) => {
      const instPaid = (p.installments || []).reduce(
        (iSum: number, inst: any) => iSum + getInstallmentPaidAmount(inst),
        0,
      );
      return pSum + instPaid;
    }, 0);

    const isFullyPaid =
      (sameCurrencyPayments.every((p: any) => p.status === "PAID") || (total > 0 && paid >= total - 0.01));
    const remaining = Math.max(0, Number((total - paid).toFixed(2)));
    const percent = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;

    return {
      total,
      paid: Number(paid.toFixed(2)),
      remaining,
      percent,
      currency: primaryCurrency,
      isFullyPaid,
    };
  }, [payments]);

  function handleRevertInstallment(installmentId: string) {
    void actionGuard.runGuarded(async () => {
      const res = await toggleInstallmentPaid(installmentId, false);
      if (!res.success && res.error) {
        alert(res.error);
      } else {
        setPaymentToast("Taksit ödemesi geri alındı.");
        setTimeout(() => setPaymentToast(null), 3000);
        router.refresh();
      }
    });
  }

  function handleAdvanceWat(step: number) {
    startTransition(async () => {
      const res = await advanceWatStep(student.id, step);
      if (!res.success && res.error) {
        alert(res.error);
      } else {
        router.refresh();
      }
    });
  }

  function handleSaveWatAccommodation() {
    void actionGuard.runGuarded(async () => {
      const res = await recordWatAccommodationSale(
        student.id,
        accSold,
        accComm,
      );
      if (res.success) {
        alert(
          "WAT Konaklama satışı güncellendi ve komisyon tutarı Muhasebe tablosuna otomatik yansıtıldı.",
        );
      }
    });
  }

  function handleSaveLanguageStages() {
    startTransition(async () => {
      const res = await updateLanguageStages({
        studentId: student.id,
        ...langStages,
      });
      if (res.success) {
        alert(
          "Dil okulu 5 aşama bilgileri kaydedildi ve Gross/Net fatura komisyon farkı Muhasebe'ye aktarıldı.",
        );
      }
    });
  }

  function handleCreateApp(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createAcademicApplication({
        studentId: student.id,
        ...newApp,
      });
      if (res.success) {
        setNewApp({ ...newApp, institutionName: "", courseName: "", notes: "" });
      } else {
        alert(res.error);
      }
    });
  }

  function handleUpdateAppStatus(appId: string, status: string) {
    startTransition(async () => {
      await updateAcademicApplication(appId, { status });
    });
  }

  function handleDeleteApp(appId: string) {
    if (!confirm("Başvuru kartını silmek istediğinize emin misiniz?")) return;
    startTransition(async () => {
      await deleteAcademicApplication(appId);
    });
  }

  return (
    <div className="space-y-6">
      {/* ── Top Bar ──────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/students"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <ProgramBadge
                program={student.program as Program}
                showIcon
                size="md"
              />
              {student.groupName && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  Grup: {student.groupName}
                </span>
              )}
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  student.isActive
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700",
                )}
              >
                {student.isActive ? "Aktif Kayıt" : "Pasif"}
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-brand-900 mt-1">
              {student.user.fullName}
            </h1>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {student.user.phone && (
            <a
              href={`https://wa.me/90${student.user.phone.replace(/\D/g, "").replace(/^0/, "")}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-500 transition-colors"
            >
              <MessageSquare className="h-4 w-4" />
              WhatsApp&apos;tan Ulaş
            </a>
          )}

          {displayEmail && (
            <button
              type="button"
              onClick={() => setShowEmailModal(true)}
              className="flex items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-brand-800 transition-colors"
            >
              <Mail className="h-4 w-4 text-sky-300" />
              Mail Gönder
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowNewProgramModal((v) => !v)}
            className="flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2 text-xs font-bold text-brand-800 shadow-sm hover:bg-brand-100"
          >
            <Plus className="h-4 w-4 text-brand-600" />
            Yeni Program / Dönem Ekle
          </button>

          <Link
            href={`/students/${student.id}/cv`}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <FileText className="h-4 w-4 text-brand-600" />
            Öğrenci CV / Resume
          </Link>

          <Link
            href={`/students/${student.id}/makbuz`}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <CreditCard className="h-4 w-4 text-emerald-600" />
            Tahsilat Makbuzu
          </Link>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-xl bg-brand-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-800"
          >
            <Printer className="h-4 w-4" />
            Dosyayı Yazdır
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              if (
                !window.confirm(
                  `"${student.user.fullName}" adlı kayıtlı öğrenciyi ve bu programa ait tüm verilerini kalıcı olarak silmek istediğinize emin misiniz?`,
                )
              ) {
                return;
              }
              startTransition(async () => {
                const res = await deleteStudent(student.id);
                if (res.success) {
                  router.push("/students");
                  router.refresh();
                } else {
                  alert(res.error);
                }
              });
            }}
            className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            Öğrenciyi Sil
          </button>
        </div>
      </div>

      {/* ── Multi-Program / Multi-Year Switcher & New Program Enrollment Modal ── */}
      {siblingEnrollments.length > 1 && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-brand-950">
            <span>Bu Öğrencinin Kayıtlı Olduğu Tüm Program &amp; Dönem Dosyaları:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {siblingEnrollments.map((sib) => {
              const isCurrent = sib.id === student.id;
              return (
                <Link
                  key={sib.id}
                  href={`/students/${sib.id}`}
                  className={cn(
                    "rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all",
                    isCurrent
                      ? "bg-brand-900 text-white shadow-xs"
                      : "border border-brand-200 bg-white text-brand-900 hover:bg-brand-100",
                  )}
                >
                  {sib.enrollmentLabel ||
                    `${PROGRAM_LABELS[sib.program]} (${sib.termYear})`}
                  {isCurrent && " (Aktif Dosya)"}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {showNewProgramModal && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-brand-950">
                {student.user.fullName} ({displayEmail ?? "E-posta girilmedi"}) İçin Yeni Program / Dönem Kaydı Aç
              </h3>
              <p className="text-xs text-brand-800/80 mt-0.5">
                Öğrencinin kimlik, pasaport ve iletişim bilgileri otomatik kopyalanır; öğrenci kendi portalında &ldquo;Programım&rdquo; sekmesinde her iki programı da ayrı ayrı görebilir ve ödemelerini tek ekrandan takip edebilir.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Yeni Program Türü
              </label>
              <select
                value={newProgramForm.program}
                onChange={(e) =>
                  setNewProgramForm({
                    ...newProgramForm,
                    program: e.target.value as Program,
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold"
              >
                <option value="LANGUAGE_SCHOOL">Dil Okulu (Language School)</option>
                <option value="WORK_AND_TRAVEL">Work and Travel</option>
                <option value="ACADEMY">Akademik Program (Üniversite/Master)</option>
                <option value="SUMMER_CAMP">Yaz Kampı (Summer School)</option>
                <option value="VISA_CONSULTING">Vize Danışmanlığı</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Başvuru / Dönem Yılı
              </label>
              <select
                value={newProgramForm.termYear}
                onChange={(e) =>
                  setNewProgramForm({
                    ...newProgramForm,
                    termYear: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold"
              >
                {[2025, 2026, 2027, 2028].map((yr) => (
                  <option key={yr} value={yr}>
                    {yr} Dönemi
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-slate-700">
                Dosya Başlığı (Opsiyonel)
              </label>
              <input
                type="text"
                value={newProgramForm.enrollmentLabel}
                onChange={(e) =>
                  setNewProgramForm({
                    ...newProgramForm,
                    enrollmentLabel: e.target.value,
                  })
                }
                placeholder="Örn: Dil Okulu 2026 - Londra Kaplan veya Work & Travel 2027"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewProgramModal(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600"
            >
              İptal
            </button>
            <button
              type="button"
              disabled={isPending || actionGuard.isSubmitting}
              onClick={() => {
                void actionGuard.runGuarded(async () => {
                  const res = await enrollExistingStudentInNewProgram({
                    sourceStudentId: student.id,
                    program: newProgramForm.program as any,
                    termYear: newProgramForm.termYear,
                    enrollmentLabel: newProgramForm.enrollmentLabel,
                  });
                  if (res.success && res.newStudentId) {
                    setShowNewProgramModal(false);
                    router.push(`/students/${res.newStudentId}`);
                  } else if (!res.success) {
                    alert(res.error);
                  }
                });
              }}
              className="rounded-xl bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
            >
              Yeni Program Kaydını Oluştur &amp; Dosyaya Git →
            </button>
          </div>
        </div>
      )}

      {/* ── Summary Hero Card ────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex min-w-0 items-center gap-4 lg:border-r border-slate-100 lg:pr-6">
          <GenderAvatar
            avatarUrl={student.user.avatarUrl}
            gender={profile?.gender}
            name={student.user.fullName}
            size="xl"
            className="ring-2 ring-slate-100 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold text-slate-900 truncate">
              {student.user.fullName}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Kayıt: {formatDate(student.createdAt)}
            </p>
            <p className="text-xs font-semibold text-slate-600 mt-1">
              Danışman:{" "}
              <strong className="text-brand-700">
                {(student.advisor?.fullName || "Atanmadı").replace(
                  /\s*\(\s*Danışman\s*\)/gi,
                  "",
                )}
              </strong>
            </p>
          </div>
        </div>

        <div className="min-w-0 space-y-2 lg:border-r border-slate-100 lg:px-6">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Mail className="h-4 w-4 text-slate-400 shrink-0" />
            {displayEmail ? (
              <span className="truncate">{displayEmail}</span>
            ) : (
              <span className="italic text-slate-400">E-posta girilmedi</span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Phone className="h-4 w-4 text-slate-400 shrink-0" />
            <span>{student.user.phone || "Telefon girilmedi"}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
            <span className="truncate">
              {profile?.city
                ? `${profile.city}, ${profile.country || "Türkiye"}`
                : "Adres girilmedi"}
            </span>
          </div>
        </div>

        <div className="min-w-0 space-y-1 lg:border-r border-slate-100 lg:px-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Eğitim &amp; İngilizce Profili
          </p>
          <p className="text-xs font-bold text-slate-900">
            {profile?.universityName ||
              profile?.highSchoolName ||
              "Kurum belirtilmedi"}
          </p>
          <p className="text-xs text-slate-500">
            {profile?.fieldOfStudy ? `${profile.fieldOfStudy} · ` : ""}
            GPA: {profile?.universityGpa ? String(profile.universityGpa) : "-"}
          </p>
          <p className="text-[11px] font-semibold text-brand-700">
            İngilizce: {student.watDetail?.englishLevel || profile?.englishProficiency || "Belirtilmedi"}
          </p>
        </div>

        <div className="min-w-0 space-y-1 lg:pl-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Mali Bakiye Özeti
          </p>
          {paymentSummary ? (
            <div>
              <p className="text-lg font-bold text-slate-900 tracking-tight">
                {paymentSummary.paid.toLocaleString("tr-TR")} / {paymentSummary.total.toLocaleString("tr-TR")}{" "}
                <span className="text-xs font-semibold text-slate-500">{paymentSummary.currency}</span>
              </p>
              <div className="flex items-center gap-1.5 mt-0.5 text-xs">
                {paymentSummary.isFullyPaid ? (
                  <span className="font-semibold text-emerald-600 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Tüm Ödemeler Tamamlandı
                  </span>
                ) : (
                  <>
                    <span className="font-semibold text-amber-600">Taksitler Devam Ediyor</span>
                    <span className="text-slate-400">
                      · Kalan: {paymentSummary.remaining.toLocaleString("tr-TR")} {paymentSummary.currency}
                    </span>
                  </>
                )}
              </div>
              <div className="mt-2 h-1.5 w-full max-w-[170px] overflow-hidden rounded-full bg-slate-100">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    paymentSummary.isFullyPaid ? "bg-emerald-500" : "bg-brand-600",
                  )}
                  style={{ width: `${paymentSummary.percent}%` }}
                />
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">Ödeme planı yok</p>
          )}
        </div>
      </div>

      {/* ── Tab Navigation ───────────────────────────────────────────────── */}
      <div className="flex flex-wrap border-b border-slate-200">
        {isWatStudent && (
          <>
            <button
              onClick={() => setActiveTab("personal")}
              className={cn(
                "flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
                activeTab === "personal"
                  ? "border-brand-900 text-brand-900"
                  : "border-transparent text-slate-500 hover:text-slate-900",
              )}
            >
              <User className="h-4 w-4" />
              Profil / Kimlik
            </button>
            <button
              onClick={() => setActiveTab("visa")}
              className={cn(
                "flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
                activeTab === "visa"
                  ? "border-brand-900 text-brand-900"
                  : "border-transparent text-slate-500 hover:text-slate-900",
              )}
            >
              <Stamp className="h-4 w-4" />
              Vize Detayları
            </button>
          </>
        )}

        <button
          onClick={() => setActiveTab("program")}
          className={cn(
            "flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
            activeTab === "program"
              ? "border-brand-900 text-brand-900"
              : "border-transparent text-slate-500 hover:text-slate-900",
          )}
        >
          <Plane className="h-4 w-4" />
          Program Operasyonu &amp; Aşamalar
        </button>

        {!isWatStudent && (
          <button
            onClick={() => setActiveTab("applications")}
            className={cn(
              "flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
              activeTab === "applications"
                ? "border-brand-900 text-brand-900"
                : "border-transparent text-slate-500 hover:text-slate-900",
            )}
          >
            <GraduationCap className="h-4 w-4" />
            Başvuru Süreçleri ({applications.length})
          </button>
        )}

        <button
          onClick={() => setActiveTab("documents")}
          className={cn(
            "flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
            activeTab === "documents"
              ? "border-brand-900 text-brand-900"
              : "border-transparent text-slate-500 hover:text-slate-900",
          )}
        >
          <FileText className="h-4 w-4" />
          Belgeler &amp; Sözleşme ({documents?.length || 0})
        </button>

        <button
          onClick={() => setActiveTab("payments")}
          className={cn(
            "flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
            activeTab === "payments"
              ? "border-brand-900 text-brand-900"
              : "border-transparent text-slate-500 hover:text-slate-900",
          )}
        >
          <CreditCard className="h-4 w-4" />
          Ödemeler &amp; Muhasebe
        </button>

        <button
          onClick={() => setActiveTab("notes")}
          className={cn(
            "flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
            activeTab === "notes"
              ? "border-brand-900 text-brand-900"
              : "border-transparent text-slate-500 hover:text-slate-900",
          )}
        >
          <MessageSquare className="h-4 w-4" />
          Notlar &amp; İletişim ({notes?.length || 0})
        </button>

        {!isWatStudent && (
          <button
            onClick={() => setActiveTab("personal")}
            className={cn(
              "flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
              activeTab === "personal"
                ? "border-brand-900 text-brand-900"
                : "border-transparent text-slate-500 hover:text-slate-900",
            )}
          >
            <User className="h-4 w-4" />
            Profil, Kimlik &amp; Eğitim
          </button>
        )}

        <button
          onClick={() => setActiveTab("logs")}
          className={cn(
            "flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
            activeTab === "logs"
              ? "border-brand-900 text-brand-900"
              : "border-transparent text-slate-500 hover:text-slate-900",
          )}
        >
          <Clock className="h-4 w-4" />
          İşlem Geçmişi ({student.activityLogs?.length || 0})
        </button>
      </div>

      {/* ── WAT VİZE DETAYLARI SEKME İÇERİĞİ ─────────────────────────────── */}
      {activeTab === "visa" && isWatStudent && <WatVisaTab student={student} />}

      {/* ── 1. NOTLAR & İLETİŞİM SEKME İÇERİĞİ (Sol: Notlar, Sağ: Yeni Not & İletişim) ── */}
      {activeTab === "notes" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* SOL KOLON (7/12 — Yarıdan Geniş): SADECE Yukarıdan Aşağıya Not Kartları */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-brand-900">
                Görüşme Detayı &amp; Danışman Notları
              </h3>
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                {notes?.length || 0} Kayıt
              </span>
            </div>

            <div className="max-h-[480px] overflow-y-auto space-y-2.5 pr-1">
              {notes && notes.length > 0 ? (
                notes.map((n: any) => {
                  const raw = String(n.note || "");
                  const bracketMatch = raw.match(/^\[([^\]]+)\]:?\s*([\s\S]*)$/);
                  const parsedTitle = bracketMatch
                    ? bracketMatch[1].trim()
                    : "Danışman Notu";
                  const parsedBody = bracketMatch
                    ? bracketMatch[2].trim() || raw
                    : raw;
                  const tLower = parsedTitle.toLowerCase();
                  const badgeCls =
                    tLower.includes("e-posta") || tLower.includes("mail")
                      ? "bg-sky-50 text-sky-700 border-sky-200"
                      : tLower.includes("vize") || tLower.includes("evrak")
                      ? "bg-brand-50 text-brand-700 border-brand-200"
                      : tLower.includes("whatsapp") || tLower.includes("görüşme")
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : tLower.includes("muhasebe") || tLower.includes("taksit")
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-slate-100 text-slate-700 border-slate-200";

                  const isLog =
                    tLower === "log" ||
                    tLower === "sistem logu" ||
                    parsedBody.includes("üzerinden görüşme açıldı") ||
                    parsedBody.includes("welcome maili gönderildi");

                  const badgeIcon = tLower.includes("mail")
                    ? "✉️"
                    : tLower.includes("whatsapp")
                    ? "💬"
                    : tLower.includes("vize") || tLower.includes("evrak")
                    ? "📁"
                    : tLower.includes("muhasebe") || tLower.includes("taksit")
                    ? "💳"
                    : tLower.includes("iş") || tLower.includes("okul")
                    ? "🎓"
                    : tLower.includes("özel")
                    ? "🔒"
                    : tLower.includes("log")
                    ? "⚡"
                    : "📞";

                  const authorName = (
                    n.author?.fullName || "Danışman"
                  ).replace(/\s*\(\s*Danışman\s*\)/gi, "");

                  if (isLog) {
                    return (
                      <div
                        key={n.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-1.5 text-xs text-slate-700 shadow-2xs hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0 pr-2">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold shrink-0",
                              badgeCls,
                            )}
                          >
                            <span>{badgeIcon}</span>
                            <span>{parsedTitle === "LOG" ? "Sistem Logu" : parsedTitle}</span>
                          </span>
                          <span className="truncate text-slate-800 font-medium text-[11px]">
                            {parsedBody}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0 text-[10px] text-slate-500">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                            <User className="h-3 w-3 text-slate-400" />
                            {authorName}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-slate-400 tabular-nums">
                            <Clock className="h-3 w-3 text-slate-400" />
                            <LocalDateTime value={n.createdAt} variant="datetime-short" />
                          </span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={n.id}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs hover:border-slate-300 transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-100 pb-1.5 mb-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}
                          >
                            {parsedTitle}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                            <User className="h-3 w-3 text-slate-400" />
                            {(n.author?.fullName || "Danışman").replace(/\s*\(\s*Danışman\s*\)/gi, "")}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 tabular-nums">
                          <Clock className="h-3 w-3 text-slate-400" />
                          <LocalDateTime value={n.createdAt} variant="datetime" showTimezone={false} />
                        </span>
                      </div>
                      <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
                        {parsedBody}
                      </p>
                    </div>
                  );
                })
              ) : (
                <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-slate-400">
                  <FileText className="h-6 w-6 mb-1.5 text-slate-300" />
                  <p className="text-xs font-medium">
                    Henüz kayıtlı görüşme veya danışman notu bulunmuyor.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* SAĞ KOLON (5/12): ÜSTTE YENİ NOT + ALTTA HIZLI İLETİŞİM KANALLARI */}
          <div className="lg:col-span-5 space-y-4">
            {/* 1. ÜST: Yeni Not & @Mention Ekleme Kartı */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h4 className="text-xs font-bold text-brand-900 flex items-center gap-1.5">
                  <Plus className="h-4 w-4 text-brand-700" />
                  Yeni Not / Görüşme Detayı Ekle
                </h4>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Not Başlığı / Türü
                </label>
                <select
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-brand-700 focus:outline-none"
                >
                  <optgroup label="İletişim & Çağrı">
                    <option value="Görüşme Notu">📞 Görüşme Notu</option>
                    <option value="WhatsApp Görüşmesi">💬 WhatsApp Görüşmesi</option>
                  </optgroup>
                  <optgroup label="Süreç & Operasyon">
                    <option value="Vize & Evrak Notu">📁 Vize & Evrak Notu</option>
                    <option value="İş / Okul Yerleştirme">🎓 İş / Okul Yerleştirme</option>
                    <option value="Muhasebe & Taksit Notu">💳 Muhasebe & Taksit Notu</option>
                  </optgroup>
                  <optgroup label="Danışman Notu">
                    <option value="Özel Not">🔒 Özel Not</option>
                  </optgroup>
                </select>
              </div>

              {staffList.length > 0 && (
                <div className="space-y-1">
                  <span className="block text-[10px] font-bold text-slate-400">
                    Ekip Arkadaşını Etiketle (@mention):
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {staffList.map((st) => {
                      const firstName = st.fullName.split(" ")[0];
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            setNoteText((prev) =>
                              `${prev} @${firstName} `.trimStart(),
                            )
                          }
                          className="rounded-md bg-brand-50 border border-brand-200 px-2 py-0.5 text-[10px] font-bold text-brand-700 hover:bg-brand-100"
                        >
                          @{firstName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <form
                action={(fd) => {
                  noteAction(fd);
                  setNoteText("");
                }}
                className="space-y-2.5"
              >
                <input type="hidden" name="noteTitle" value={noteTitle} />
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Not İçeriği
                  </label>
                  <textarea
                    name="note"
                    rows={4}
                    required
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Öğrenciyle ilgili görüşme, vize, iş teklifi veya ödeme notunu yazın…"
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:border-brand-700 focus:outline-none"
                  />
                </div>
                <div className="flex justify-end">
                  <NoteSubmitButton />
                </div>
              </form>
            </div>

            {/* 2. ALT: Hızlı İletişim Kanalları (Soldan Sağa Tam Genişlik) */}
            <div className="space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Hızlı İletişim Kanalları
              </p>

              {/* WhatsApp Kartı */}
              <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 transition-all">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-emerald-950">
                      Hızlı WhatsApp İletişimi
                    </p>
                    <p className="text-sm font-semibold text-emerald-800">
                      {student.user.phone || "Telefon girilmedi"}
                    </p>
                  </div>
                </div>
                {student.user.phone ? (
                  <a
                    href={`https://wa.me/90${student.user.phone.replace(/\D/g, "").replace(/^0/, "")}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 shadow-xs transition-colors shrink-0"
                  >
                    <MessageSquare className="h-4 w-4" />
                    WhatsApp&apos;ı Aç
                  </a>
                ) : null}
              </div>

              {/* E-Posta Kartı */}
              <div className="flex items-center justify-between rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5 transition-all">
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white shadow-xs">
                    <Mail className="h-5 w-5 text-sky-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-sky-950">
                      E-Posta Gönderimi
                    </p>
                    <p className="text-sm font-semibold text-sky-900 truncate">
                      {student.user.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEmailModal(true)}
                  className="flex items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-800 shadow-xs transition-colors shrink-0"
                >
                  <Mail className="h-4 w-4 text-sky-300" />
                  Mail Gönder
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── 2. PROGRAM OPERASYONU SEKME İÇERİĞİ ─────────────────────────── */}
      {activeTab === "program" && (
        <div className="space-y-6">
          {student.program === "WORK_AND_TRAVEL" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold text-brand-900">
                    Work and Travel Operasyon, İş Linki &amp; DS-160
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Sponsor: {watDetail?.sponsorName || "Belirtilmedi"} · DS-2019:{" "}
                    {watDetail?.sponsorDsNumber || "Bekleniyor"} · SEVIS:{" "}
                    {watDetail?.sevisId || "Bekleniyor"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleAdvanceWat(5)}
                    disabled={isPending}
                    className="rounded-xl border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    DS-2019 Geldi
                  </button>
                  <button
                    onClick={() => setActiveTab("visa")}
                    className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Vize Detaylarına Git →
                  </button>
                </div>
              </div>

              {/* Otomatik Aşama & DS-160 Kartları (Konaklama Satışı ve Son Teslim Tarihleri kaldırıldı) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-4 flex flex-col justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-brand-800 block">
                      Güncel Aşama (Otomatik Hesaplanır)
                    </span>
                    {(() => {
                      const hasAcceptedJob =
                        Boolean(watDetail?.employerName) ||
                        jobAssignments.some((a: any) => a.status === "ACCEPTED");
                      const autoStage =
                        watDetail?.programCompleted || watDetail?.currentStage === "PROGRAM_COMPLETED"
                          ? "8. Program Sonu / Dönüş Tamamlandı"
                          : watDetail?.orientationCompleted || watDetail?.usArrivalDate
                          ? "7. Uçuş / Oryantasyon"
                          : watDetail?.visaStatus === "VISA_DENIED"
                          ? "6. Vize Reddedildi — Tekrar / İade Değerlendirmesi"
                          : watDetail?.visaStatus === "ADMIN_PROCESSING"
                          ? "6. Vize İdari İşlem (221g)"
                          : watDetail?.visaApproved || watDetail?.visaStatus === "VISA_APPROVED"
                          ? "6. Vize Onaylandı → Uçuş / Oryantasyon"
                          : watDetail?.visaInterviewDate
                          ? "6. Vize Randevusu Alındı"
                          : watDetail?.sponsorDsNumber || watDetail?.sevisId
                          ? "5. SEVIS & DS-2019 Hazır → Vize Süreci"
                          : hasAcceptedJob
                          ? "4. İş Yerleştirme Tamam → SEVIS & DS-2019"
                          : watDetail?.sponsorInterviewPassed || jobAssignments.length > 0
                          ? "3. Sponsor Mülakatı / İş Seçimi"
                          : watDetail?.currentStage === "DOCUMENT_COLLECTION"
                          ? "2. Evrak Toplama"
                          : "1. Ön Kayıt & Sözleşme";
                      return (
                        <p className="mt-1.5 text-sm font-extrabold text-brand-900">
                          {autoStage}
                        </p>
                      );
                    })()}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    İş teklifi onayı, DS-2019 girişi ve vize durumu değiştikçe sistem aşamayı otomatik ilerletir.
                  </p>
                </div>

                <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-full">
                      <span className="text-[10px] font-bold uppercase text-brand-800 block">
                        DS-160 Form Durumu &amp; Barkod Yönetimi
                      </span>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        {(() => {
                          const dsStatus = formatDs160Status(watDetail?.ds160Status);
                          return (
                            <span
                              className={cn(
                                "inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-bold",
                                dsStatus.badgeClass,
                              )}
                            >
                              {dsStatus.label}
                            </span>
                          );
                        })()}
                      </div>

                      {/* Advisor-only DS-160 Barcode & SEVIS ID controls */}
                      <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                            DS-160 Barkod / Onay No
                          </label>
                          <input
                            type="text"
                            value={advisorDs160No}
                            onChange={(e) =>
                              setAdvisorDs160No(e.target.value.toUpperCase())
                            }
                            placeholder="AA00..."
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs uppercase"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                            SEVIS ID
                          </label>
                          <input
                            type="text"
                            value={advisorSevisId}
                            onChange={(e) =>
                              setAdvisorSevisId(e.target.value.toUpperCase())
                            }
                            placeholder="N00..."
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs uppercase"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        startTransition(async () => {
                          const res = await updateAdvisorDs160Settings(student.id, {
                            ds160ConfirmationNo: advisorDs160No,
                            sevisId: advisorSevisId,
                          });
                          if (res.success) {
                            setWatSavedMsg("DS-160 Barkod & SEVIS bilgisi kaydedildi!");
                            router.refresh();
                          }
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Barkod &amp; SEVIS Kaydet
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        startTransition(async () => {
                          const res = await updateAdvisorDs160Settings(student.id, {
                            ds160Status: "IN_PROGRESS",
                            notifyStudent: true,
                          });
                          if (res.success) {
                            setWatSavedMsg(
                              "DS-160 formu öğrenci portalında açıldı ve bildirim gönderildi!",
                            );
                            router.refresh();
                          }
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-brand-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-brand-800 hover:bg-brand-50 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      DS-160 Formunu Öğrenciye Aç
                    </button>
                    {(!watDetail?.ds160Status ||
                      watDetail.ds160Status === "NOT_STARTED" ||
                      watDetail.ds160Status === "IN_PROGRESS") && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          startTransition(async () => {
                            const res = await sendDs160ReminderEmail(student.id);
                            if (res.success) {
                              setWatSavedMsg(
                                "Öğrenciye DS-160 doldurma hatırlatma e-postası gönderildi!",
                              );
                            }
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        DS-160 Hatırlat (Mail)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowDs160Modal(true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-brand-800"
                    >
                      <Printer className="h-3.5 w-3.5 text-sky-400" />
                      DS-160 Form Görünümü / Yazdır
                    </button>
                  </div>
                </div>
              </div>

              {/* Editable WAT Placement & DS-2019 Form */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-brand-900 uppercase tracking-wider">
                    Sponsor, İş Yerleştirme &amp; DS-2019 Bilgilerini Düzenle
                  </h4>
                  {watSavedMsg && (
                    <span className="font-bold text-emerald-700">
                      ✓ {watSavedMsg}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">
                      Sponsor Kuruluş
                    </label>
                    <select
                      value={watForm.sponsorName}
                      onChange={(e) =>
                        setWatForm({ ...watForm, sponsorName: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                    >
                      <option value="AWA">AWA</option>
                      <option value="UWT">UWT</option>
                      <option value="IEE">IEE</option>
                      <option value="Life Adventures">Life Adventures</option>
                      <option value="Intrax">Intrax</option>
                      <option value="Diğer">Diğer</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">
                      İşveren (Employer)
                    </label>
                    <input
                      type="text"
                      value={watForm.employerName}
                      onChange={(e) =>
                        setWatForm({ ...watForm, employerName: e.target.value })
                      }
                      placeholder="Örn: Wilderness Resort"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">
                      İş Pozisyonu
                    </label>
                    <input
                      type="text"
                      value={watForm.jobTitle}
                      onChange={(e) =>
                        setWatForm({ ...watForm, jobTitle: e.target.value })
                      }
                      placeholder="Örn: Lifeguard / Server"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">
                      ABD Eyaleti / Şehir
                    </label>
                    <input
                      type="text"
                      value={watForm.employerState}
                      onChange={(e) =>
                        setWatForm({ ...watForm, employerState: e.target.value })
                      }
                      placeholder="Örn: Wisconsin Dells, WI"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">
                      DS-2019 Numarası
                    </label>
                    <input
                      type="text"
                      value={watForm.sponsorDsNumber}
                      onChange={(e) =>
                        setWatForm({
                          ...watForm,
                          sponsorDsNumber: e.target.value,
                        })
                      }
                      placeholder="N00..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">
                      SEVIS ID
                    </label>
                    <input
                      type="text"
                      value={watForm.sevisId}
                      onChange={(e) =>
                        setWatForm({ ...watForm, sevisId: e.target.value })
                      }
                      placeholder="N00..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">
                      Pasaport Son Teslim
                    </label>
                    <input
                      type="date"
                      value={watForm.passportDeadline}
                      onChange={(e) =>
                        setWatForm({
                          ...watForm,
                          passportDeadline: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">
                      Vize Son Teslim
                    </label>
                    <input
                      type="date"
                      value={watForm.visaDeadline}
                      onChange={(e) =>
                        setWatForm({ ...watForm, visaDeadline: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                    />
                  </div>

                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={watForm.visaApproved}
                        onChange={(e) =>
                          setWatForm({
                            ...watForm,
                            visaApproved: e.target.checked,
                          })
                        }
                      />
                      <span>Vize Onaylandı</span>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        const res = await updateWatDetail(student.id, {
                          sponsorName: watForm.sponsorName,
                          sponsorDsNumber: watForm.sponsorDsNumber || null,
                          sevisId: watForm.sevisId || null,
                          employerName: watForm.employerName || null,
                          jobTitle: watForm.jobTitle || null,
                          employerState: watForm.employerState || null,
                          currentStage: watForm.currentStage,
                          passportDeadline: watForm.passportDeadline
                            ? new Date(watForm.passportDeadline)
                            : null,
                          visaDeadline: watForm.visaDeadline
                            ? new Date(watForm.visaDeadline)
                            : null,
                          visaApproved: watForm.visaApproved,
                        });
                        if (res.success) {
                          setWatSavedMsg("WAT ve Vize bilgileri kaydedildi!");
                          setTimeout(() => setWatSavedMsg(null), 3000);
                        }
                      });
                    }}
                    className="rounded-xl bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800"
                  >
                    İş &amp; Vize Bilgilerini Kaydet
                  </button>
                </div>
              </div>

              {/* Direct Job Assignment from WAT Job Pool */}
              <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-4 space-y-3 text-xs">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-brand-700 flex items-center gap-1.5">
                        <Link2 className="h-4 w-4" />
                        Job List&apos;ten Öğrenciye Çoklu İş Teklifi Gönder
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Birden fazla iş seçip tek seferde öğrenci portalına gönderebilirsiniz. Öğrenci onayladığında işveren ve aşama otomatik güncellenir.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isPending || selectedBulkJobIds.length === 0}
                      onClick={() => {
                        startTransition(async () => {
                          const res = await createBulkStudentJobLinks(
                            selectedBulkJobIds,
                            student.id,
                          );
                          if (res.success) {
                            setSelectedBulkJobIds([]);
                            setWatSavedMsg(
                              `${res.sentCount} adet iş teklifi tek seferde öğrenci portalına gönderildi!`,
                            );
                            router.refresh();
                          }
                        });
                      }}
                      className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-40"
                    >
                      Seçili İşleri Gönder ({selectedBulkJobIds.length})
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                    {availableWatJobs.map((j) => {
                      const checked = selectedBulkJobIds.includes(j.id);
                      return (
                        <label
                          key={j.id}
                          className={cn(
                            "flex items-start gap-2 rounded-xl border p-2.5 cursor-pointer transition-colors",
                            checked
                              ? "border-brand-500 bg-brand-50/70"
                              : "border-slate-200 bg-white hover:bg-slate-50",
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedBulkJobIds((prev) =>
                                e.target.checked
                                  ? [...prev, j.id]
                                  : prev.filter((id) => id !== j.id),
                              );
                            }}
                            className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-brand-600"
                          />
                          <div className="min-w-0 text-[11px]">
                            <p className="font-bold text-slate-900 truncate">
                              {j.jobTitle}
                            </p>
                            <p className="text-slate-500 truncate">
                              {j.sponsor} · {j.location} ·{" "}
                              <strong className="text-emerald-700">
                                ${j.hourlyWage}/saat
                              </strong>
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Assigned Student Job Links & Full History */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Link2 className="h-4 w-4 text-brand-700" />
                    Öğrenci İş Teklifi Geçmişi ({jobAssignments.length} Kayıt)
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    Reddedilen, onaylanan ve bekleyen tüm teklif kayıtları
                  </span>
                </div>

                {jobAssignments.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3">
                    Bu öğrenciye henüz iş teklifi atanmamış. Yukarıdaki havuzdan iş seçip gönderebilirsiniz.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {jobAssignments.map((asg: any) => (
                      <div
                        key={asg.id}
                        className={cn(
                          "flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl p-3.5 text-xs border",
                          asg.status === "ACCEPTED"
                            ? "bg-emerald-50/40 border-emerald-200"
                            : asg.status === "DECLINED"
                              ? "bg-rose-50/30 border-rose-200"
                              : "bg-slate-50 border-slate-200",
                        )}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                                asg.status === "ACCEPTED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : asg.status === "DECLINED"
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-amber-100 text-amber-800",
                              )}
                            >
                              {asg.status === "ACCEPTED"
                                ? "✓ Öğrenci Onayladı"
                                : asg.status === "DECLINED"
                                  ? "✕ Öğrenci Reddetti"
                                  : "⏳ Yanıt Bekleniyor"}
                            </span>
                            <span className="font-bold text-slate-900">
                              [{asg.job?.sponsor}] {asg.job?.jobTitle} ({asg.job?.location})
                            </span>
                            <span className="font-semibold text-emerald-700">
                              ${String(asg.job?.hourlyWage)}/saat
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Atama Tarihi:{" "}
                            <LocalDateTime value={asg.createdAt} variant="datetime" showTimezone={false} />
                            {asg.assignedBy?.fullName && (
                              <> · Atayan: <strong>{asg.assignedBy.fullName}</strong></>
                            )}
                            {asg.respondedAt && (
                              <> · Yanıt Tarihi:{" "}
                                <strong>
                                  <LocalDateTime value={asg.respondedAt} variant="datetime" showTimezone={false} />
                                </strong>
                              </>
                            )}
                          </p>
                          {asg.studentNote && (
                            <p className="text-xs font-semibold text-rose-900 bg-white/80 border border-rose-200/70 rounded-lg px-2.5 py-1.5 mt-1">
                              Öğrenci Yanıt Notu: &ldquo;{asg.studentNote}&rdquo;
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <a
                            href={`/job-offer/${asg.shareToken}`}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-bold text-brand-700 hover:bg-brand-50"
                          >
                            Teklif Sayfasını Aç →
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* LANGUAGE SCHOOL 5-STAGE TRACKER (§6 & §8) */}
          {(student.program === "LANGUAGE_SCHOOL" || languageDetail) && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold text-brand-900 flex items-center gap-2">
                    <Languages className="h-5 w-5 text-emerald-600" />
                    Dil Okulu Süreç &amp; Fatura Takibi
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Agreements, Agreements Signed, Gross Invoice, Net Invoice ve Letter of Acceptance (LOA) takibi.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleSaveLanguageStages}
                  className="rounded-xl bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800"
                >
                  5 Aşamayı Kaydet &amp; Komisyonu Muhasebeye Aktar
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
                {/* Stage 1 */}
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-50/60">
                  <label className="flex items-center gap-2 font-bold text-slate-900">
                    <input
                      type="checkbox"
                      checked={langStages.agreementsDone}
                      onChange={(e) =>
                        setLangStages({
                          ...langStages,
                          agreementsDone: e.target.checked,
                        })
                      }
                    />
                    <span>1. Agreements</span>
                  </label>
                  <input
                    type="date"
                    value={langStages.agreementsDate}
                    onChange={(e) =>
                      setLangStages({
                        ...langStages,
                        agreementsDate: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1"
                  />
                </div>

                {/* Stage 2 */}
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-50/60">
                  <label className="flex items-center gap-2 font-bold text-slate-900">
                    <input
                      type="checkbox"
                      checked={langStages.agreementsSignedDone}
                      onChange={(e) =>
                        setLangStages({
                          ...langStages,
                          agreementsSignedDone: e.target.checked,
                        })
                      }
                    />
                    <span>2. Agreements Signed</span>
                  </label>
                  <input
                    type="date"
                    value={langStages.agreementsSignedDate}
                    onChange={(e) =>
                      setLangStages({
                        ...langStages,
                        agreementsSignedDate: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1"
                  />
                </div>

                {/* Stage 3: Gross Invoice */}
                <div className="rounded-xl border border-brand-200 p-3.5 space-y-2 bg-brand-50/40">
                  <label className="flex items-center gap-2 font-bold text-brand-950">
                    <input
                      type="checkbox"
                      checked={langStages.grossInvoiceDone}
                      onChange={(e) =>
                        setLangStages({
                          ...langStages,
                          grossInvoiceDone: e.target.checked,
                        })
                      }
                    />
                    <span>3. Gross Invoice (€)</span>
                  </label>
                  <input
                    type="number"
                    value={langStages.grossInvoiceAmount}
                    onChange={(e) =>
                      setLangStages({
                        ...langStages,
                        grossInvoiceAmount: e.target.value,
                      })
                    }
                    placeholder="Gross Tutar"
                    className="w-full rounded-lg border border-brand-200 bg-white px-2 py-1 font-bold"
                  />
                  <input
                    type="date"
                    value={langStages.grossInvoiceDate}
                    onChange={(e) =>
                      setLangStages({
                        ...langStages,
                        grossInvoiceDate: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-brand-200 bg-white px-2 py-1"
                  />
                </div>

                {/* Stage 4: Net Invoice */}
                <div className="rounded-xl border border-emerald-200 p-3.5 space-y-2 bg-emerald-50/40">
                  <label className="flex items-center gap-2 font-bold text-emerald-950">
                    <input
                      type="checkbox"
                      checked={langStages.netInvoiceDone}
                      onChange={(e) =>
                        setLangStages({
                          ...langStages,
                          netInvoiceDone: e.target.checked,
                        })
                      }
                    />
                    <span>4. Net Invoice (€)</span>
                  </label>
                  <input
                    type="number"
                    value={langStages.netInvoiceAmount}
                    onChange={(e) =>
                      setLangStages({
                        ...langStages,
                        netInvoiceAmount: e.target.value,
                      })
                    }
                    placeholder="Net Tutar"
                    className="w-full rounded-lg border border-emerald-200 bg-white px-2 py-1 font-bold"
                  />
                  <input
                    type="date"
                    value={langStages.netInvoiceDate}
                    onChange={(e) =>
                      setLangStages({
                        ...langStages,
                        netInvoiceDate: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-emerald-200 bg-white px-2 py-1"
                  />
                </div>

                {/* Stage 5: Letter of Acceptance */}
                <div className="rounded-xl border border-purple-200 p-3.5 space-y-2 bg-purple-50/40">
                  <label className="flex items-center gap-2 font-bold text-purple-950">
                    <input
                      type="checkbox"
                      checked={langStages.letterOfAcceptanceDone}
                      onChange={(e) =>
                        setLangStages({
                          ...langStages,
                          letterOfAcceptanceDone: e.target.checked,
                        })
                      }
                    />
                    <span>5. Letter of Acceptance</span>
                  </label>
                  <input
                    type="date"
                    value={langStages.letterOfAcceptanceDate}
                    onChange={(e) =>
                      setLangStages({
                        ...langStages,
                        letterOfAcceptanceDate: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-purple-200 bg-white px-2 py-1"
                  />
                </div>
              </div>
            </div>
          )}

          {student.program === "VISA_CONSULTING" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold text-brand-900 flex items-center gap-2">
                    <Stamp className="h-5 w-5 text-rose-500" />
                    Vize Başvuru &amp; Planlanan Randevu Bilgileri
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hedef ülke, vize kategorisi ve planlanan randevu tarihi doğrudan Vize Danışmanlığı tablosuna yansır.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setProgramSavedMsg(null);
                    startTransition(async () => {
                      const res = await updateVisaDetail(student.id, {
                        destinationCountry: visaForm.destinationCountry.trim(),
                        visaType: visaForm.visaType,
                        appointmentDate: visaForm.appointmentDate || null,
                        applicationDate: visaForm.applicationDate || null,
                        visaDeadline: visaForm.visaDeadline || null,
                        targetConsulate: visaForm.targetConsulate || null,
                        decisionStatus: visaForm.decisionStatus || null,
                        ukviLink: visaForm.ukviLink || null,
                        notes: visaForm.notes || null,
                      });
                      if (res.success) {
                        setProgramSavedMsg({
                          type: "ok",
                          text: "Vize başvuru ve randevu bilgileri kaydedildi.",
                        });
                        router.refresh();
                      } else {
                        setProgramSavedMsg({ type: "err", text: res.error });
                      }
                    });
                  }}
                  className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50 transition-colors"
                >
                  {isPending ? "Kaydediliyor…" : "Vize Bilgilerini Kaydet"}
                </button>
              </div>

              {programSavedMsg && (
                <div
                  className={cn(
                    "rounded-xl border px-3.5 py-2 text-xs font-semibold",
                    programSavedMsg.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-800",
                  )}
                >
                  {programSavedMsg.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Hedef Ülke
                  </label>
                  <input
                    type="text"
                    value={visaForm.destinationCountry}
                    onChange={(e) =>
                      setVisaForm({ ...visaForm, destinationCountry: e.target.value })
                    }
                    placeholder="Örn: Almanya, İtalya, İngiltere, ABD"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Vize Kategorisi
                  </label>
                  <select
                    value={visaForm.visaType}
                    onChange={(e) =>
                      setVisaForm({
                        ...visaForm,
                        visaType: e.target.value as any,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="TOURIST">Turistik Vize</option>
                    <option value="STUDENT">Öğrenci Vizesi</option>
                    <option value="WORK">Ticari / Çalışma Vizesi</option>
                    <option value="TRANSIT">Transit Vize</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Planlanan Randevu Tarihi
                  </label>
                  <input
                    type="date"
                    value={visaForm.appointmentDate}
                    onChange={(e) =>
                      setVisaForm({ ...visaForm, appointmentDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Başvuru Tarihi
                  </label>
                  <input
                    type="date"
                    value={visaForm.applicationDate}
                    onChange={(e) =>
                      setVisaForm({ ...visaForm, applicationDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Son Tarih / Deadline
                  </label>
                  <input
                    type="date"
                    value={visaForm.visaDeadline}
                    onChange={(e) =>
                      setVisaForm({ ...visaForm, visaDeadline: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Başvuru Merkezi / Konsolosluk
                  </label>
                  <input
                    type="text"
                    value={visaForm.targetConsulate}
                    onChange={(e) =>
                      setVisaForm({ ...visaForm, targetConsulate: e.target.value })
                    }
                    placeholder="Örn: VFS Global / iDATA İstanbul"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Başvuru Durumu
                  </label>
                  <select
                    value={visaForm.decisionStatus}
                    onChange={(e) =>
                      setVisaForm({ ...visaForm, decisionStatus: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="WAITING_APPOINTMENT">Randevu Bekliyor</option>
                    <option value="APPOINTMENT_SCHEDULED">Randevu Planlandı</option>
                    <option value="IN_REVIEW">Değerlendirmede</option>
                    <option value="APPROVED">Vize Onaylandı</option>
                    <option value="REJECTED">Vize Reddedildi</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-600">
                    UKVI / Başvuru Portal Linki
                  </label>
                  <input
                    type="url"
                    value={visaForm.ukviLink}
                    onChange={(e) =>
                      setVisaForm({ ...visaForm, ukviLink: e.target.value })
                    }
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block font-semibold text-slate-600">
                    Danışman Notları
                  </label>
                  <textarea
                    rows={3}
                    value={visaForm.notes}
                    onChange={(e) =>
                      setVisaForm({ ...visaForm, notes: e.target.value })
                    }
                    placeholder="Randevu slotu takibi, evrak durumu, ek talepler..."
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {student.program === "ACADEMY" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold text-brand-900 flex items-center gap-2">
                    <GraduationCap className="h-5 w-5 text-purple-600" />
                    Akademik Hedef &amp; Sınav Bilgileri
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hedef ülke, üniversite, bölüm ve IELTS/başvuru durumunu buradan güncelleyebilirsiniz.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setProgramSavedMsg(null);
                    startTransition(async () => {
                      const res = await updateAcademyDetail(student.id, {
                        targetCountry: academyForm.targetCountry || null,
                        targetUniversity: academyForm.targetUniversity || null,
                        targetProgram: academyForm.targetProgram || null,
                        academicLevel: academyForm.academicLevel
                          ? (academyForm.academicLevel as any)
                          : null,
                        intakeYear: academyForm.intakeYear
                          ? (academyForm.intakeYear as any)
                          : null,
                        intakeSeason: academyForm.intakeSeason || null,
                        applicationStatus: academyForm.applicationStatus || null,
                        ieltsOverall: academyForm.ieltsOverall
                          ? (academyForm.ieltsOverall as any)
                          : null,
                        notes: academyForm.notes || null,
                      });
                      if (res.success) {
                        setProgramSavedMsg({
                          type: "ok",
                          text: "Akademik hedef bilgileri kaydedildi.",
                        });
                        router.refresh();
                      } else {
                        setProgramSavedMsg({ type: "err", text: res.error });
                      }
                    });
                  }}
                  className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50 transition-colors"
                >
                  {isPending ? "Kaydediliyor…" : "Akademik Bilgileri Kaydet"}
                </button>
              </div>

              {programSavedMsg && (
                <div
                  className={cn(
                    "rounded-xl border px-3.5 py-2 text-xs font-semibold",
                    programSavedMsg.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-800",
                  )}
                >
                  {programSavedMsg.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Hedef Ülke
                  </label>
                  <input
                    type="text"
                    value={academyForm.targetCountry}
                    onChange={(e) =>
                      setAcademyForm({ ...academyForm, targetCountry: e.target.value })
                    }
                    placeholder="Örn: Almanya, İngiltere"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Hedef Üniversite
                  </label>
                  <input
                    type="text"
                    value={academyForm.targetUniversity}
                    onChange={(e) =>
                      setAcademyForm({ ...academyForm, targetUniversity: e.target.value })
                    }
                    placeholder="Örn: TU Munich"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Hedef Bölüm
                  </label>
                  <input
                    type="text"
                    value={academyForm.targetProgram}
                    onChange={(e) =>
                      setAcademyForm({ ...academyForm, targetProgram: e.target.value })
                    }
                    placeholder="Örn: Computer Science MSc"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Eğitim Seviyesi
                  </label>
                  <select
                    value={academyForm.academicLevel}
                    onChange={(e) =>
                      setAcademyForm({ ...academyForm, academicLevel: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Seçiniz</option>
                    <option value="HIGH_SCHOOL">Lise</option>
                    <option value="UNDERGRADUATE">Lisans</option>
                    <option value="MASTERS">Yüksek Lisans</option>
                    <option value="PHD">Doktora</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Başlangıç Yılı / Dönem
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={academyForm.intakeYear}
                      onChange={(e) =>
                        setAcademyForm({ ...academyForm, intakeYear: e.target.value })
                      }
                      placeholder="2026"
                      className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={academyForm.intakeSeason}
                      onChange={(e) =>
                        setAcademyForm({ ...academyForm, intakeSeason: e.target.value })
                      }
                      placeholder="Güz / Fall"
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Başvuru Durumu &amp; IELTS
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={academyForm.applicationStatus}
                      onChange={(e) =>
                        setAcademyForm({
                          ...academyForm,
                          applicationStatus: e.target.value,
                        })
                      }
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm"
                    >
                      <option value="Hazırlanıyor">Hazırlanıyor</option>
                      <option value="Gönderildi">Gönderildi</option>
                      <option value="Şartlı Kabul">Şartlı Kabul</option>
                      <option value="Şartsız Kabul">Kesin Kabul</option>
                      <option value="Red">Reddedildi</option>
                    </select>
                    <input
                      type="number"
                      step="0.5"
                      value={academyForm.ieltsOverall}
                      onChange={(e) =>
                        setAcademyForm({ ...academyForm, ieltsOverall: e.target.value })
                      }
                      placeholder="IELTS"
                      className="w-20 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block font-semibold text-slate-600">
                    Akademik Notlar
                  </label>
                  <textarea
                    rows={2}
                    value={academyForm.notes}
                    onChange={(e) =>
                      setAcademyForm({ ...academyForm, notes: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {student.program === "SUMMER_CAMP" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <h3 className="text-base font-bold text-brand-900 flex items-center gap-2">
                  <Sun className="h-5 w-5 text-amber-500" />
                  Yaz Okulu &amp; UKVI Grup Vize Bilgileri
                </h3>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setProgramSavedMsg(null);
                    startTransition(async () => {
                      const res = await updateSummerCampDetail(student.id, {
                        targetCountry: campForm.targetCountry || null,
                        campName: campForm.campName || null,
                        campProvider: campForm.campProvider || null,
                        startDate: campForm.startDate || null,
                        endDate: campForm.endDate || null,
                        guardianName: campForm.guardianName || null,
                        guardianPhone: campForm.guardianPhone || null,
                        guardianEmail: campForm.guardianEmail || null,
                        ukviLink: campForm.ukviLink || null,
                        visaAppointmentDate: campForm.visaAppointmentDate || null,
                        visaStatus: campForm.visaStatus || null,
                        notes: campForm.notes || null,
                      });
                      if (res.success) {
                        setProgramSavedMsg({
                          type: "ok",
                          text: "Yaz okulu ve vize bilgileri kaydedildi.",
                        });
                        router.refresh();
                      } else {
                        setProgramSavedMsg({ type: "err", text: res.error });
                      }
                    });
                  }}
                  className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50 transition-colors"
                >
                  {isPending ? "Kaydediliyor…" : "Yaz Okulu Bilgilerini Kaydet"}
                </button>
              </div>

              {programSavedMsg && (
                <div
                  className={cn(
                    "rounded-xl border px-3.5 py-2 text-xs font-semibold",
                    programSavedMsg.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-800",
                  )}
                >
                  {programSavedMsg.text}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-400 block">Kamp / Merkez</span>
                  <span className="font-bold text-slate-900">
                    {summerCampDetail?.campName || "Belirtilmedi"}
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-400 block">Veli Adı &amp; Tel</span>
                  <span className="font-bold text-slate-900">
                    {summerCampDetail?.guardianName || "—"} (
                    {summerCampDetail?.guardianPhone || "—"})
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-400 block">UKVI Link</span>
                  {summerCampDetail?.ukviLink ? (
                    <a
                      href={summerCampDetail.ukviLink}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-brand-700 hover:underline"
                    >
                      UKVI Başvuru Linki →
                    </a>
                  ) : (
                    <span>Belirtilmedi</span>
                  )}
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-400 block">Randevu Tarihi</span>
                  <span className="font-bold text-purple-800">
                    {summerCampDetail?.visaAppointmentDate
                      ? formatDate(summerCampDetail.visaAppointmentDate)
                      : "Bekleniyor"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2 border-t border-slate-100">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Hedef Ülke</label>
                  <input
                    type="text"
                    value={campForm.targetCountry}
                    onChange={(e) => setCampForm({ ...campForm, targetCountry: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Kamp / Merkez Adı</label>
                  <input
                    type="text"
                    value={campForm.campName}
                    onChange={(e) => setCampForm({ ...campForm, campName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Tedarikçi / Partner</label>
                  <input
                    type="text"
                    value={campForm.campProvider}
                    onChange={(e) => setCampForm({ ...campForm, campProvider: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Kamp Başlangıç</label>
                  <input
                    type="date"
                    value={campForm.startDate}
                    onChange={(e) => setCampForm({ ...campForm, startDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Kamp Bitiş</label>
                  <input
                    type="date"
                    value={campForm.endDate}
                    onChange={(e) => setCampForm({ ...campForm, endDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Planlanan Vize Randevusu</label>
                  <input
                    type="date"
                    value={campForm.visaAppointmentDate}
                    onChange={(e) =>
                      setCampForm({ ...campForm, visaAppointmentDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Veli Ad Soyad</label>
                  <input
                    type="text"
                    value={campForm.guardianName}
                    onChange={(e) => setCampForm({ ...campForm, guardianName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Veli Telefon</label>
                  <input
                    type="tel"
                    value={campForm.guardianPhone}
                    onChange={(e) => setCampForm({ ...campForm, guardianPhone: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">UKVI Linki</label>
                  <input
                    type="url"
                    value={campForm.ukviLink}
                    onChange={(e) => setCampForm({ ...campForm, ukviLink: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block font-semibold text-slate-600">Notlar &amp; Sağlık Bilgisi</label>
                  <textarea
                    rows={2}
                    value={campForm.notes}
                    onChange={(e) => setCampForm({ ...campForm, notes: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── 2. ACADEMIC APPLICATIONS TAB (§6) ────────────────────────────── */}
      {activeTab === "applications" && (
        <div className="space-y-6">
          {/* Application Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {applications.map((app: any) => {
              const isDeadlineOverdue =
                app.applicationDeadline &&
                new Date(app.applicationDeadline) < new Date() &&
                app.status === "PREPARING";
              return (
                <div
                  key={app.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-brand-700">
                          {app.appCode}
                        </span>
                        <span className="rounded-full bg-brand-900 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          Priority {app.priority}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {app.intake}
                        </span>
                      </div>
                      <h4 className="mt-1 text-base font-bold text-slate-900">
                        {app.courseName} ({app.degree})
                      </h4>
                      <p className="text-xs font-semibold text-slate-600">
                        {app.institutionName} · {app.country}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteApp(app.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">
                        Son Başvuru Tarihi
                      </span>
                      <span
                        className={cn(
                          "font-bold",
                          isDeadlineOverdue ? "text-rose-600" : "text-slate-800",
                        )}
                      >
                        {app.applicationDeadline
                          ? formatDate(app.applicationDeadline)
                          : "—"}
                        {isDeadlineOverdue && " (Gecikti)"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">
                        Vize Son Tarihi
                      </span>
                      <span className="font-bold text-slate-800">
                        {app.visaDeadline ? formatDate(app.visaDeadline) : "—"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-xs font-bold text-slate-500">
                      Başvuru Durumu:
                    </span>
                    <select
                      value={app.status}
                      onChange={(e) =>
                        handleUpdateAppStatus(app.id, e.target.value)
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-brand-900"
                    >
                      <option value="PREPARING">Hazırlanıyor</option>
                      <option value="APPLIED">Başvuruldu</option>
                      <option value="CONDITIONAL_OFFER">Şartlı Kabul</option>
                      <option value="UNCONDITIONAL_OFFER">Kesin Kabul</option>
                      <option value="REJECTED">Reddedildi</option>
                      <option value="ENROLLED">Kayıt Tamamlandı</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add New Application Form */}
          <form
            onSubmit={handleCreateApp}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 text-xs"
          >
            <h3 className="text-sm font-bold text-brand-900">
              Yeni Üniversite / Okul Başvurusu Ekle
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Üniversite / Kurum Adı *
                </label>
                <input
                  type="text"
                  required
                  value={newApp.institutionName}
                  onChange={(e) =>
                    setNewApp({ ...newApp, institutionName: e.target.value })
                  }
                  placeholder="Örn: Technical University of Munich"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Bölüm / Program Adı *
                </label>
                <input
                  type="text"
                  required
                  value={newApp.courseName}
                  onChange={(e) =>
                    setNewApp({ ...newApp, courseName: e.target.value })
                  }
                  placeholder="Örn: M.Sc. Informatics"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Ülke
                </label>
                <input
                  type="text"
                  value={newApp.country}
                  onChange={(e) =>
                    setNewApp({ ...newApp, country: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Derece / Seviye
                </label>
                <input
                  type="text"
                  value={newApp.degree}
                  onChange={(e) =>
                    setNewApp({ ...newApp, degree: e.target.value })
                  }
                  placeholder="B.Sc. / M.Sc. / MBA"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Başvuru Dönemi
                </label>
                <input
                  type="text"
                  value={newApp.intake}
                  onChange={(e) =>
                    setNewApp({ ...newApp, intake: e.target.value })
                  }
                  placeholder="Güz 2026 / Bahar 2027"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Öncelik Sırası
                </label>
                <select
                  value={newApp.priority}
                  onChange={(e) =>
                    setNewApp({ ...newApp, priority: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option value={1}>1. Tercih</option>
                  <option value={2}>2. Tercih</option>
                  <option value={3}>3. Tercih</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Son Başvuru Tarihi
                </label>
                <input
                  type="date"
                  value={newApp.applicationDeadline}
                  onChange={(e) =>
                    setNewApp({
                      ...newApp,
                      applicationDeadline: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Vize Son Tarihi
                </label>
                <input
                  type="date"
                  value={newApp.visaDeadline}
                  onChange={(e) =>
                    setNewApp({ ...newApp, visaDeadline: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full rounded-xl bg-brand-900 py-2.5 font-bold text-white hover:bg-brand-800"
                >
                  + Başvuru Kartı Ekle
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ── 3. PERSONAL & ACADEMIC PROFILE TAB (§6) ──────────────────────── */}
      {activeTab === "personal" && isWatStudent && (
        <CieeProfileTab student={student} />
      )}

      {activeTab === "personal" && !isWatStudent && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-brand-900 flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-brand-600" />
              Akademik Profil, Mezuniyet &amp; Çalışma Deneyimi
            </h3>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block">Mezuniyet Durumu:</span>
                <span className="font-bold text-slate-800">
                  {profile?.graduationStatus || "Son Sınıf / Mezun Adayı"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Mezuniyet Tarihi:</span>
                <span className="font-bold text-slate-800">
                  {profile?.graduationDate
                    ? formatDate(profile.graduationDate)
                    : "Haziran 2026"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Üniversite &amp; Bölüm:</span>
                <span className="font-bold text-slate-800">
                  {profile?.universityName || "-"} ({profile?.fieldOfStudy || "-"})
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">GPA / Not Ortalaması:</span>
                <span className="font-bold text-slate-800">
                  {profile?.universityGpa ? String(profile.universityGpa) : "-"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">İngilizce Seviyesi:</span>
                <span className="font-bold text-brand-700">
                  {profile?.englishProficiency || "B2 / IELTS 6.5"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Pasaport No &amp; Bitiş:</span>
                <span className="font-bold text-slate-800">
                  {profile?.passportNumber || "-"} (
                  {profile?.passportExpiry
                    ? formatDate(profile.passportExpiry)
                    : "-"}
                  )
                </span>
              </div>
              <div className="col-span-2 pt-2 border-t border-slate-100">
                <span className="text-slate-400 block">
                  Çalışma / Staj Deneyimi (Work Experience):
                </span>
                <p className="font-medium text-slate-700 mt-0.5">
                  {profile?.workExperience ||
                    "Staj ve yarı zamanlı çalışma deneyimi mevcut."}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-brand-900 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Kimlik, Veli &amp; Acil Durum İletişimi
            </h3>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block">T.C. Kimlik No:</span>
                <span className="font-semibold text-slate-800">
                  {profile?.nationalId || "-"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Doğum Tarihi &amp; Yeri:</span>
                <span className="font-semibold text-slate-800">
                  {profile?.dateOfBirth ? formatDate(profile.dateOfBirth) : "-"}{" "}
                  / {profile?.placeOfBirth || "-"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Acil Durum Kişisi:</span>
                <span className="font-semibold text-slate-800">
                  {profile?.emergencyContactName || "-"} (
                  {profile?.emergencyContactRelationship || "-"})
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Acil Durum Telefon:</span>
                <span className="font-semibold text-slate-800">
                  {profile?.emergencyContactPhone || "-"}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── 4. PAYMENTS TAB ──────────────────────────────────────────────── */}
      {activeTab === "payments" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Ödeme Planı ve Taksit Takibi
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Öğrencinin yüklediği havale dekontları, elden ödeme bildirimleri ve taksit onayları
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNewPaymentForm((v) => !v)}
                className="flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Yeni Ödeme / Taksit Planı Ekle
              </button>
              {canManageAccounting && (
                <Link
                  href="/accounting"
                  className="rounded-xl bg-brand-900 px-3.5 py-2 text-xs font-bold text-white"
                >
                  Muhasebe Modülüne Git →
                </Link>
              )}
            </div>
          </div>

          {paymentToast && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
              ✓ {paymentToast}
            </div>
          )}

          {paymentError && !showNewPaymentForm && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700">
              {paymentError}
            </div>
          )}

          {showNewPaymentForm && (() => {
            const totalNum = Number(newPaymentForm.totalAmount) || 0;
            const preRegNum = Math.max(0, Number(newPaymentForm.preRegistrationFee) || 0);
            const remainingNum = Math.max(0, Math.round((totalNum - preRegNum) * 100) / 100);
            const sumCustom = Math.round(
              customInstallments.reduce((s, x) => s + (Number(x.amount) || 0), 0) * 100,
            ) / 100;
            const isMismatch = Math.abs(sumCustom - remainingNum) > 0.05;

            return (
              <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4 space-y-4 text-xs">
                <h4 className="font-bold text-brand-700">
                  Ön Kayıt &amp; Manuel Düzenlenebilir Taksit Planı Oluştur
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-slate-700">
                      Açıklama
                    </label>
                    <input
                      type="text"
                      value={newPaymentForm.description}
                      onChange={(e) =>
                        setNewPaymentForm({ ...newPaymentForm, description: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Toplam Program Bedeli
                    </label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        value={newPaymentForm.totalAmount}
                        onChange={(e) => {
                          const v = e.target.value;
                          setNewPaymentForm({ ...newPaymentForm, totalAmount: v });
                          recalculateEqualInstallments(
                            v,
                            newPaymentForm.preRegistrationFee,
                            newPaymentForm.installmentCount,
                            newPaymentForm.firstDueDate,
                          );
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold"
                      />
                      <select
                        value={newPaymentForm.currency}
                        onChange={(e) =>
                          setNewPaymentForm({
                            ...newPaymentForm,
                            currency: e.target.value as any,
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-bold"
                      >
                        <option value="USD">USD</option>
                        <option value="EUR">EUR</option>
                        <option value="GBP">GBP</option>
                        <option value="TRY">TRY</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Ön Kayıt Ücreti (Ayrı Satır)
                    </label>
                    <input
                      type="number"
                      value={newPaymentForm.preRegistrationFee}
                      onChange={(e) => {
                        const v = e.target.value;
                        setNewPaymentForm({ ...newPaymentForm, preRegistrationFee: v });
                        recalculateEqualInstallments(
                          newPaymentForm.totalAmount,
                          v,
                          newPaymentForm.installmentCount,
                          newPaymentForm.firstDueDate,
                        );
                      }}
                      className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-bold text-emerald-800"
                    />
                    {canManageAccounting ? (
                      <label className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-600">
                        <input
                          type="checkbox"
                          checked={newPaymentForm.preRegistrationPaid}
                          onChange={(e) =>
                            setNewPaymentForm({
                              ...newPaymentForm,
                              preRegistrationPaid: e.target.checked,
                            })
                          }
                        />
                        Ön kayıt tahsil edildi
                      </label>
                    ) : (
                      <p className="mt-1 text-[10px] text-slate-500">
                        Ön kayıt tahsilat onayı muhasebe tarafından yapılır.
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Kalan Taksit Sayısı
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={newPaymentForm.installmentCount}
                      onChange={(e) => {
                        const cnt = Math.max(1, Math.min(12, Number(e.target.value) || 1));
                        setNewPaymentForm({ ...newPaymentForm, installmentCount: cnt });
                        recalculateEqualInstallments(
                          newPaymentForm.totalAmount,
                          newPaymentForm.preRegistrationFee,
                          cnt,
                          newPaymentForm.firstDueDate,
                        );
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold"
                    />
                  </div>
                </div>

                {/* Editable Individual Installments */}
                <div className="rounded-xl bg-white border border-brand-100 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-700">
                      Kalan Tutar ({remainingNum} {newPaymentForm.currency}) — Taksit Tutarlarını Elle Düzenleyebilirsiniz:
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                        isMismatch
                          ? "bg-rose-100 text-rose-700"
                          : "bg-emerald-100 text-emerald-700",
                      )}
                    >
                      Taksit Toplamı: {sumCustom} / {remainingNum} {newPaymentForm.currency}
                    </span>
                  </div>

                  {isMismatch && (
                    <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-1.5 text-[11px] font-bold text-rose-700">
                      ⚠ Uyarı: Taksitlerin toplamı ({sumCustom} {newPaymentForm.currency}), kalan tutarla ({remainingNum} {newPaymentForm.currency}) eşleşmiyor! Fark:{" "}
                      {Math.round((remainingNum - sumCustom) * 100) / 100} {newPaymentForm.currency}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {customInstallments.map((ci, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-1.5"
                      >
                        <span className="text-[10px] font-bold uppercase text-slate-500">
                          {idx + 1}. Taksit
                        </span>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            value={ci.amount}
                            onChange={(e) => {
                              const next = [...customInstallments];
                              next[idx] = { ...next[idx], amount: e.target.value };
                              setCustomInstallments(next);
                            }}
                            className="w-24 rounded-md border border-slate-200 bg-white px-2 py-1 font-bold text-slate-900"
                          />
                          <input
                            type="date"
                            value={ci.dueDate}
                            onChange={(e) => {
                              const next = [...customInstallments];
                              next[idx] = { ...next[idx], dueDate: e.target.value };
                              setCustomInstallments(next);
                            }}
                            className="flex-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-slate-700"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {paymentError && (
                  <p className="text-xs font-bold text-rose-600">{paymentError}</p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewPaymentForm(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-600"
                  >
                    İptal
                  </button>
                  <button
                    type="button"
                    disabled={isPending || actionGuard.isSubmitting || isMismatch}
                    onClick={() => {
                      setPaymentError(null);
                      void actionGuard.runGuarded(async () => {
                        const res = await createStudentPaymentPlan({
                          studentId: student.id,
                          description: newPaymentForm.description,
                          totalAmount: totalNum,
                          preRegistrationFee: preRegNum,
                          preRegistrationPaid: canManageAccounting
                            ? newPaymentForm.preRegistrationPaid
                            : false,
                          currency: newPaymentForm.currency,
                          installmentCount: customInstallments.length,
                          firstDueDate: newPaymentForm.firstDueDate,
                          customInstallments: customInstallments.map((c) => ({
                            amount: Number(c.amount) || 0,
                            dueDate: c.dueDate,
                          })),
                        });
                        if (res.success) {
                          setShowNewPaymentForm(false);
                          setPaymentToast("Ön kayıt ve özel taksit planı oluşturuldu.");
                          router.refresh();
                        } else {
                          setPaymentError(res.error);
                        }
                      });
                    }}
                    className="rounded-lg bg-brand-900 px-4 py-1.5 font-bold text-white hover:bg-brand-800 disabled:opacity-40"
                  >
                    {actionGuard.isSubmitting ? "Oluşturuluyor…" : "Ödeme Planını Oluştur"}
                  </button>
                </div>
              </div>
            );
          })()}

          {payments && payments.length > 0 ? (
            payments.map((payment: any) => {
              const hasAnyCollected = (payment.installments || []).some(
                (inst: any) => inst.isPaid || getInstallmentPaidAmount(inst) > 0,
              );
              const isEditingThis = editingPaymentId === payment.id;

              return (
              <div key={payment.id} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
                  <div>
                    <p className="text-xs text-slate-400 uppercase tracking-wider">
                      Açıklama
                    </p>
                    <p className="font-bold text-slate-900 text-sm">
                      {payment.description}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right">
                      <p className="text-xs text-slate-400 uppercase tracking-wider">
                        Toplam Bedel
                      </p>
                      <p className="text-lg font-bold text-slate-900">
                        {String(payment.totalAmount)} {payment.currency}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentError(null);
                          setEditingPaymentId(isEditingThis ? null : payment.id);
                        }}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                          isEditingThis
                            ? "border-brand-300 bg-brand-100 text-brand-900"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100",
                        )}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {isEditingThis ? "Düzenlemeyi Kapat" : "Planı Düzenle"}
                      </button>
                      {!hasAnyCollected && (
                        <button
                          type="button"
                          disabled={actionGuard.isSubmitting}
                          onClick={() => {
                            if (
                              !window.confirm(
                                "Bu ödeme planını silmek istediğinize emin misiniz?",
                              )
                            ) {
                              return;
                            }
                            setPaymentError(null);
                            void actionGuard.runGuarded(async () => {
                              const res = await deleteStudentPaymentPlan(payment.id);
                              if (res.success) {
                                if (editingPaymentId === payment.id) {
                                  setEditingPaymentId(null);
                                }
                                setPaymentToast("Ödeme planı silindi.");
                                setTimeout(() => setPaymentToast(null), 3500);
                                router.refresh();
                              } else {
                                setPaymentError(res.error);
                              }
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Sil
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {isEditingThis ? (
                  <PaymentPlanEditor
                    payment={payment}
                    onCancel={() => setEditingPaymentId(null)}
                    onSaved={(msg) => {
                      setEditingPaymentId(null);
                      setPaymentToast(msg);
                      setTimeout(() => setPaymentToast(null), 3500);
                      router.refresh();
                    }}
                  />
                ) : (
                <div className="overflow-hidden rounded-xl border border-slate-100">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-100">
                      <tr>
                        <th className="px-4 py-3 font-semibold text-slate-500">
                          Taksit No
                        </th>
                        <th className="px-4 py-3 font-semibold text-slate-500">
                          Vade Tarihi
                        </th>
                        <th className="px-4 py-3 font-semibold text-slate-500">
                          Tutar
                        </th>
                        <th className="px-4 py-3 font-semibold text-slate-500">
                          Yöntem / Dekont
                        </th>
                        <th className="px-4 py-3 font-semibold text-slate-500">
                          Durum
                        </th>
                        <th className="px-4 py-3 text-right font-semibold text-slate-500">
                          İşlem
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payment.installments.map((inst: any) => {
                        const instPaidAmt = getInstallmentPaidAmount(inst);
                        const instRemAmt = getInstallmentRemainingAmount(inst);
                        const isPartiallyPaid = !inst.isPaid && instPaidAmt > 0;
                        const channelLabel = inst.paymentMethod
                          ? PAYMENT_METHOD_LABELS[inst.paymentMethod] || inst.paymentMethod
                          : null;

                        return (
                        <tr key={inst.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3 font-bold text-slate-700">
                            {inst.notes?.startsWith("Ön Kayıt Ücreti") ? (
                              <span className="rounded bg-brand-50 border border-brand-200 px-2 py-0.5 text-[10px] font-bold text-brand-800">
                                Ön Kayıt
                              </span>
                            ) : (
                              `#${inst.sequence}`
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {formatDate(inst.dueDate)}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900">
                              {String(inst.amount)} {inst.currency}
                            </p>
                            {isPartiallyPaid && (
                              <p className="text-[11px] font-semibold text-brand-700 mt-0.5">
                                Ödenen: {instPaidAmt} · Kalan: {instRemAmt} {inst.currency}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="space-y-1">
                              {(instPaidAmt > 0 || inst.receiptUrl) && channelLabel && (
                                <span
                                  className={cn(
                                    "inline-block rounded px-2 py-0.5 text-[10px] font-bold",
                                    inst.paymentMethod === "CASH" || inst.paymentMethod === "CASH_ELDEN"
                                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                                      : inst.paymentMethod === "CREDIT_CARD"
                                      ? "bg-purple-50 text-purple-800 border border-purple-200"
                                      : "bg-brand-50 text-brand-700 border border-brand-200",
                                  )}
                                >
                                  {channelLabel}
                                </span>
                              )}
                              {inst.paidOriginalAmt &&
                                inst.paidCurrency &&
                                inst.paidCurrency !== inst.currency && (
                                  <p className="text-[10px] font-semibold text-slate-600">
                                    {Number(inst.paidOriginalAmt).toLocaleString("tr-TR")}{" "}
                                    {inst.paidCurrency} · Kur:{" "}
                                    {Number(inst.exchangeRate || 1)}
                                  </p>
                                )}
                              {inst.receiptUrl && inst.receiptUrl !== "ELDEN_BILDIRIM" && (
                                <div>
                                  <a
                                    href={inst.receiptUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-bold text-brand-600 hover:underline text-[11px]"
                                  >
                                    Dekontu Aç →
                                  </a>
                                </div>
                              )}
                              {!instPaidAmt && !inst.receiptUrl && (
                                <span className="text-slate-400">—</span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {inst.isPaid ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" /> Ödendi
                              </span>
                            ) : isPartiallyPaid ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 border border-brand-200 px-2 py-0.5 text-[11px] font-bold text-brand-800">
                                <Clock className="h-3 w-3" /> Kısmi Ödendi
                              </span>
                            ) : inst.receiptUrl ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                                <Clock className="h-3 w-3" /> Dekont Onayı Bekliyor
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                <Clock className="h-3 w-3" /> Bekliyor
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {instPaidAmt > 0 && (
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => {
                                    startTransition(async () => {
                                      const res = await sendPaymentReceiptEmail(
                                        student.id,
                                        inst.id,
                                      );
                                      if (res.success) {
                                        setPaymentToast(
                                          `Makbuz e-postası ${student.user.email} adresine gönderildi!`,
                                        );
                                        setTimeout(() => setPaymentToast(null), 3500);
                                      }
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700 hover:bg-brand-100"
                                >
                                  <Mail className="h-3 w-3" />
                                  Makbuzu Mail Gönder
                                </button>
                              )}
                              {canManageAccounting && !inst.isPaid && (
                                <button
                                  type="button"
                                  onClick={() => setCollectTargetInst(inst)}
                                  disabled={isPending}
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                                >
                                  {isPartiallyPaid ? "Kalanı Tahsil Et" : "Tahsilat Gir"}
                                </button>
                              )}
                              {canManageAccounting && instPaidAmt > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleRevertInstallment(inst.id)}
                                  disabled={isPending}
                                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                                >
                                  Geri Al
                                </button>
                              )}
                              {!canManageAccounting && instPaidAmt === 0 && (
                                <span className="text-[11px] text-slate-400">
                                  Muhasebe onayı bekleniyor
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );})}
                    </tbody>
                  </table>
                </div>
                )}
              </div>
              );
            })
          ) : (
            <p className="text-xs text-slate-400 text-center py-6">
              Kayıtlı ödeme planı bulunamadı. Sağ üstteki butondan yeni taksit planı ekleyebilirsiniz.
            </p>
          )}

          {collectTargetInst && (
            <InstallmentCollectModal
              installment={collectTargetInst}
              financialAccounts={financialAccounts}
              onClose={() => setCollectTargetInst(null)}
              onSuccess={() => {
                setCollectTargetInst(null);
                setPaymentToast("Tahsilat (ödeme kanalı ve kur ile) kaydedildi.");
                setTimeout(() => setPaymentToast(null), 3500);
                router.refresh();
              }}
            />
          )}
        </div>
      )}

      {/* ── 5. DOCUMENTS TAB ─────────────────────────────────────────────── */}
      {activeTab === "documents" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Yüklenen Evraklar, Onay &amp; Danışman Belge Yükleme
              </h3>
              <p className="text-xs text-slate-500">
                Öğrencinin yüklediği belgeleri onaylayabilir veya DS-2019, Job Offer, Sözleşme gibi belgeleri doğrudan yükleyebilirsiniz.
              </p>
            </div>
          </div>

          {/* PandaDoc Online Contract Panel */}
          <WatContractPanel
            studentId={student.id}
            studentName={student.user.fullName}
            contracts={student.contracts || []}
          />

          {/* Per-Document One-Click Reminder Bar */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-amber-900">
                Öğrenciden Belirli Bir Belge İste:
              </span>
              <select
                value={docReminderType}
                onChange={(e) => setDocReminderType(e.target.value)}
                className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 font-semibold text-slate-800"
              >
                {Object.entries(DOCUMENT_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              {docReminderMsg && (
                <span className="font-bold text-emerald-700">
                  ✓ {docReminderMsg}
                </span>
              )}
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    const res = await sendDocumentReminderEmail(
                      student.id,
                      docReminderType as any,
                    );
                    if (res.success) {
                      setDocReminderMsg("Belge hatırlatma e-postası ve bildirimi gönderildi!");
                      setTimeout(() => setDocReminderMsg(null), 3500);
                    }
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 font-bold text-slate-950 hover:bg-amber-400"
              >
                <Mail className="h-3.5 w-3.5" />
                Belge Bildirimi Gönder
              </button>
            </div>
          </div>

          {/* Advisor Direct Document Upload Bar */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-bold text-slate-700">
                Öğrenci Dosyasına Belge Ekle:
              </span>
              <select
                value={advisorDocType}
                onChange={(e) => setAdvisorDocType(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold"
              >
                {Object.entries(DOCUMENT_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <input
                type="file"
                onChange={(e) => setAdvisorDocFile(e.target.files?.[0] || null)}
                className="rounded-lg border border-slate-200 bg-white p-1 text-xs"
              />
            </div>
            <button
              type="button"
              disabled={!advisorDocFile || isUploadingAdvisorDoc}
              onClick={async () => {
                if (!advisorDocFile) return;
                setIsUploadingAdvisorDoc(true);
                try {
                  const fd = new FormData();
                  fd.append("file", advisorDocFile);
                  fd.append("studentId", student.id);
                  fd.append("docType", advisorDocType);
                  const upRes = await fetch("/api/upload", {
                    method: "POST",
                    body: fd,
                  });
                  const upJson = await upRes.json();
                  if (upJson.success) {
                    await uploadDocumentByAdvisor({
                      studentId: student.id,
                      type: advisorDocType,
                      fileName: advisorDocFile.name,
                      fileUrl: upJson.fileUrl,
                    });
                    setAdvisorDocFile(null);
                  }
                } finally {
                  setIsUploadingAdvisorDoc(false);
                }
              }}
              className="rounded-xl bg-brand-900 px-4 py-2 font-bold text-white hover:bg-brand-800 disabled:opacity-50"
            >
              {isUploadingAdvisorDoc
                ? "Yükleniyor…"
                : "Belgeyi Yükle & Onayla"}
            </button>
          </div>

          {documents && documents.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {documents.map((doc: any) => (
                <div
                  key={doc.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {DOCUMENT_TYPE_LABELS[
                            doc.type as keyof typeof DOCUMENT_TYPE_LABELS
                          ] || doc.type}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                          <a
                            href={
                              doc.fileUrl === "SYSTEM_CV"
                                ? `/students/${student.id}/cv`
                                : doc.fileUrl
                            }
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] font-semibold text-brand-600 hover:underline truncate max-w-[220px]"
                          >
                            {doc.fileName} (Dosyayı Aç →)
                          </a>
                          {doc.fileUrl && doc.fileUrl !== "SYSTEM_CV" && (
                            <a
                              href={`${doc.fileUrl}${doc.fileUrl.includes("?") ? "&" : "?"}download=1`}
                              download={doc.fileName}
                              className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:underline"
                            >
                              İndir
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                        doc.verificationStatus === "APPROVED"
                          ? "bg-emerald-100 text-emerald-800"
                          : doc.verificationStatus === "PENDING"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800",
                      )}
                    >
                      {doc.verificationStatus === "APPROVED"
                        ? "Onaylandı"
                        : doc.verificationStatus === "PENDING"
                        ? "Onay Bekliyor"
                        : "Revize İstendi"}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    {doc.verificationStatus !== "APPROVED" && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            const res = await reviewStudentDocument(
                              doc.id,
                              "APPROVED",
                            );
                            if (res.success) {
                              router.refresh();
                            } else {
                              alert(res.error);
                            }
                          })
                        }
                        className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        ✓ Onayla
                      </button>
                    )}
                    {doc.verificationStatus !== "REVISION_REQUESTED" && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          const reason = prompt(
                            "Revize / Red sebebini yazınız:",
                            "Belge okunaklı değil, lütfen yeniden yükleyin.",
                          );
                          if (reason) {
                            startTransition(async () => {
                              const res = await reviewStudentDocument(
                                doc.id,
                                "REVISION_REQUESTED",
                                reason,
                              );
                              if (res.success) {
                                router.refresh();
                              } else {
                                alert(res.error);
                              }
                            });
                          }
                        }}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        ✕ Revize İste
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 text-center py-8">
              Henüz evrak yüklenmemiş.
            </p>
          )}
        </div>
      )}

      {/* ── 7. ACTIVITY LOGS (SİSTEM KAYITLARI) TAB ──────────────────────── */}
      {activeTab === "logs" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div>
            <h3 className="text-base font-bold text-brand-900 flex items-center gap-2">
              <Clock className="h-4 w-4 text-brand-600" />
              Öğrenci Dosyası İşlem Geçmişi &amp; Sistem Logları
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              İş teklifi atamaları, kabul/ret yanıtları, belge yükleme ve onayları, dekont bildirimleri ve taksit tahsilatlarının kronolojik veritabanı kayıtları.
            </p>
          </div>

          {!student.activityLogs || student.activityLogs.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Henüz bu dosyada kayıtlı sistem logu bulunmamaktadır.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {student.activityLogs.map((log: any) => (
                <div
                  key={log.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                        {log.actionType}
                      </span>
                      <span className="font-bold text-slate-900">
                        {log.title}
                      </span>
                    </div>
                    {log.description && (
                      <p className="text-slate-600">{log.description}</p>
                    )}
                  </div>
                  <div className="text-left sm:text-right text-[11px] text-slate-400 shrink-0">
                    {log.actorName && (
                      <p className="font-semibold text-slate-600">
                        {log.actorName} ({log.actorRole || "Sistem"})
                      </p>
                    )}
                    <p>
                      <LocalDateTime value={log.createdAt} variant="datetime" showTimezone />
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showDs160Modal && (
        <Ds160PrintableModal
          studentName={student.user.fullName}
          confirmationNo={watDetail?.ds160ConfirmationNo}
          sevisId={watDetail?.sevisId}
          ds160Data={(watDetail?.ds160Data as Record<string, any>) || null}
          onClose={() => setShowDs160Modal(false)}
        />
      )}

      {showEmailModal && displayEmail && (
        <EmailComposeModal
          recipientName={student.user.fullName}
          recipientEmail={displayEmail}
          programLabel={PROGRAM_LABELS[student.program as Program]}
          studentId={student.id}
          onClose={() => setShowEmailModal(false)}
        />
      )}
    </div>
  );
}
