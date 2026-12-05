// app/(portal)/anasayfa/page.tsx
import { requireStudent } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { PROGRAM_LABELS } from "@/types/crm";
import { formatDateShort } from "@/lib/utils/date";
import {
  formatCurrency,
  getInstallmentRemainingAmount,
} from "@/lib/utils/currency";
import { PROGRAM_REQUIRED_DOCS, buildProgramSteps } from "@/lib/portal/programConfig";
import { InteractiveDocumentGrid } from "@/components/portal/documents/InteractiveDocumentGrid";
import { LocalDateTime } from "@/components/common/LocalDateTime";
import Link from "next/link";
import {
  FileText,
  CreditCard,
  Briefcase,
  ArrowRight,
  Phone,
  Mail,
  CheckCircle2,
  Clock,
  AlertCircle,
  BookOpen,
  History,
  MessageSquare,
  FileCheck,
  FileSpreadsheet,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const user = await requireStudent();

  const enrollments = await prisma.student.findMany({
    where: { userId: user.id },
    orderBy: [{ isActive: "desc" }, { termYear: "desc" }, { createdAt: "desc" }],
    include: {
      advisor: {
        select: { id: true, fullName: true, email: true, phone: true },
      },
      watDetail: true,
      academyDetail: true,
      languageDetail: true,
      summerCampDetail: true,
      visaDetail: true,
      documents: {
        orderBy: { createdAt: "desc" },
      },
      contracts: {
        orderBy: { createdAt: "desc" },
        take: 3,
      },
      payments: {
        include: {
          installments: {
            orderBy: { sequence: "asc" },
          },
        },
      },
      watJobAssignments: {
        orderBy: { createdAt: "desc" },
        include: { job: true },
      },
      academicApplications: {
        orderBy: { priority: "asc" },
      },
      advisorNotes: {
        orderBy: { createdAt: "desc" },
        take: 3,
      },
      activityLogs: {
        orderBy: { createdAt: "desc" },
        take: 8,
      },
    },
  });

  if (enrollments.length === 0) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-700">
        Öğrenci kaydınız bulunamadı. Lütfen danışmanınızla iletişime geçin.
      </div>
    );
  }

  const primaryStudent = enrollments[0];
  const requiredDocs =
    PROGRAM_REQUIRED_DOCS[primaryStudent.program] ||
    PROGRAM_REQUIRED_DOCS.WORK_AND_TRAVEL;
  const studentRequiredDocs = requiredDocs.filter((d) => d.uploadedBy !== "ADVICE");

  // Document summary across primary program (only student-uploaded docs count as missing)
  const docByType = new Map<string, (typeof primaryStudent.documents)[0]>();
  for (const d of primaryStudent.documents) {
    if (!docByType.has(d.type)) docByType.set(d.type, d);
  }
  let approvedDocCount = 0;
  let pendingDocCount = 0;
  let missingDocCount = 0;
  const missingDocLabels: string[] = [];
  for (const req of studentRequiredDocs) {
    const found = docByType.get(req.type);
    if (!found || found.verificationStatus === "REVISION_REQUESTED") {
      missingDocCount++;
      missingDocLabels.push(req.label);
    } else if (found.verificationStatus === "PENDING") {
      pendingDocCount++;
    } else if (found.verificationStatus === "APPROVED") {
      approvedDocCount++;
    }
  }

  // Unified payment summary across all enrollments
  const allInstallments = enrollments.flatMap((e) =>
    e.payments.flatMap((p) =>
      p.installments.map((inst) => ({
        ...inst,
        programLabel:
          e.enrollmentLabel || `${PROGRAM_LABELS[e.program]} (${e.termYear})`,
      })),
    ),
  );
  const paidInstallmentCount = allInstallments.filter((i) => i.isPaid).length;
  const unpaidInstallments = allInstallments
    .filter((i) => !i.isPaid)
    .sort(
      (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime(),
    );
  const nextInstallment = unpaidInstallments[0] || null;

  const remainingByCurrency: Record<string, number> = {};
  for (const inst of unpaidInstallments) {
    const cur = String(inst.currency || "USD");
    const rem = getInstallmentRemainingAmount(inst);
    remainingByCurrency[cur] = (remainingByCurrency[cur] || 0) + rem;
  }
  const totalRemainingDisplay =
    unpaidInstallments.length === 0
      ? "Borç Yok"
      : Object.entries(remainingByCurrency)
          .map(([cur, amt]) => formatCurrency(amt.toString(), cur as any))
          .join(" + ");

  // Pending job offers waiting for student decision
  const pendingJobOffers = enrollments.flatMap((e) =>
    e.watJobAssignments.filter(
      (a) => a.status !== "ACCEPTED" && a.status !== "DECLINED",
    ),
  );

  // Single "Next Step" hero action calculation (First-5-Seconds clarity)
  const primarySteps = buildProgramSteps(primaryStudent);
  const primaryCurrentStep =
    primarySteps.find((s) => s.isCurrent) || primarySteps[primarySteps.length - 1];
  const needsDs160 =
    primaryStudent.program === "WORK_AND_TRAVEL" &&
    (!primaryStudent.watDetail?.ds160Status ||
      primaryStudent.watDetail.ds160Status === "NOT_STARTED" ||
      primaryStudent.watDetail.ds160Status === "DRAFT");
  const isOverdueInstallment =
    nextInstallment && new Date(nextInstallment.dueDate).getTime() < Date.now();

  const heroAction =
    pendingJobOffers.length > 0
      ? {
          badge: "İş Teklifi Bekliyor",
          title: `Yeni İş Teklifinizi İnceleyin: ${pendingJobOffers[0].job.jobTitle}`,
          desc: `${pendingJobOffers[0].job.location} — $${pendingJobOffers[0].job.hourlyWage.toString()}/saat · Teklifi onaylayarak yerleştirme adımınızı tamamlayın.`,
          href: `/job-offer/${pendingJobOffers[0].shareToken}`,
          cta: "Teklifi İncele & Yanıtla",
          tone: "blue" as const,
        }
      : missingDocCount > 0
      ? {
          badge: `${missingDocCount} Eksik Evrak`,
          title: `Sıradaki Evrakları Yükleyin: ${missingDocLabels.slice(0, 3).join(", ")}${missingDocLabels.length > 3 ? ` (+${missingDocLabels.length - 3})` : ""}`,
          desc: "Zorunlu evraklarınız danışmanınız tarafından onaylandığında sonraki aşamaya geçebilirsiniz.",
          href: "#evraklarim",
          cta: "Evrak Yükle",
          tone: "amber" as const,
        }
      : needsDs160
      ? {
          badge: "DS-160 Bilgi Formu",
          title: "ABD Vizesi DS-160 Bilgi Formunu Tamamlayın",
          desc: "Vize randevusu ve barkod işlemleri için DS-160 çalışma formunuzu danışmanınıza iletin.",
          href: "/ds160",
          cta: "DS-160 Formuna Git",
          tone: "sky" as const,
        }
      : isOverdueInstallment && nextInstallment
      ? {
          badge: "Ödeme Hatırlatması",
          title: `Vadesi Gelen Taksit: ${formatCurrency(nextInstallment.amount.toString(), nextInstallment.currency as any)}`,
          desc: `Son ödeme tarihi ${formatDateShort(nextInstallment.dueDate)} · Toplam kalan bakiyeniz: ${totalRemainingDisplay}.`,
          href: "/odemelerim",
          cta: "Ödeme Detaylarını Gör",
          tone: "rose" as const,
        }
      : {
          badge: primaryCurrentStep ? `${primaryCurrentStep.id}. Aşama` : "Aktif Süreç",
          title: primaryCurrentStep?.label || "Program Süreciniz İlerliyor",
          desc: primaryCurrentStep?.description || "Tüm adımlarınızı Sürecim sayfasından inceleyebilirsiniz.",
          href: "/programim",
          cta: "Sürecimi Gör",
          tone: "emerald" as const,
        };

  // Latest activity logs across all enrollments
  const recentLogs = enrollments
    .flatMap((e) => e.activityLogs)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* 0. First-5-Seconds "Your Next Step" Hero Strip */}
      <div className="rounded-2xl border border-brand-800/20 bg-gradient-to-r from-brand-900 via-brand-800 to-brand-700 p-5 text-white shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-brand-100">
                SIRADAKİ ADIMINIZ · {heroAction.badge}
              </span>
              {allInstallments.length > 0 && (
                <span className="rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                  {unpaidInstallments.length === 0
                    ? "Ödemeler Tamamlandı"
                    : `Kalan Borç: ${totalRemainingDisplay} (${paidInstallmentCount}/${allInstallments.length} Taksit)`}
                </span>
              )}
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
              {heroAction.title}
            </h1>
            <p className="text-xs text-slate-200/90 max-w-2xl">
              {heroAction.desc}
            </p>
          </div>
          <Link
            href={heroAction.href}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-brand-900 shadow-xs hover:bg-brand-50 transition-colors"
          >
            <span>{heroAction.cta}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* 1. Executive KPI Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Enrolled Programs */}
        <Link
          href="/programim"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-brand-300 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Kayıtlı Programlarım
            </span>
            <BookOpen className="h-4 w-4 text-brand-600" />
          </div>
          <p className="text-lg font-bold text-slate-900 mt-2">
            {enrollments.length === 1
              ? primaryStudent.enrollmentLabel ||
                `${PROGRAM_LABELS[primaryStudent.program]} ${primaryStudent.termYear}`
              : `${enrollments.length} Program Kaydı`}
          </p>
          <p className="text-xs text-brand-600 font-semibold mt-1 inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
            <span>Süreç & Aşamaları Gör</span>
            <ArrowRight className="h-3 w-3" />
          </p>
        </Link>

        {/* Card 2: Document Status Summary */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Evrak Durumu ({PROGRAM_LABELS[primaryStudent.program]})
            </span>
            <FileText className="h-4 w-4 text-brand-600" />
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs font-bold">
            <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-700">
              {approvedDocCount} Onaylı
            </span>
            {pendingDocCount > 0 && (
              <span className="rounded-lg bg-amber-50 px-2 py-1 text-amber-700">
                {pendingDocCount} Bekleyen
              </span>
            )}
            <span className="rounded-lg bg-rose-50 px-2 py-1 text-rose-700">
              {missingDocCount} Eksik
            </span>
          </div>
        </div>

        {/* Card 3: Total Remaining Debt & Next Installment */}
        <Link
          href="/odemelerim"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-brand-300 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Toplam Kalan Borç
            </span>
            <CreditCard className="h-4 w-4 text-emerald-600" />
          </div>
          {nextInstallment ? (
            <>
              <p className="text-lg font-bold text-slate-900 mt-2">
                {totalRemainingDisplay}
              </p>
              <p className="text-xs text-amber-700 font-medium mt-1">
                Sonraki Taksit:{" "}
                {formatCurrency(
                  nextInstallment.amount.toString(),
                  nextInstallment.currency as any,
                )}{" "}
                · {formatDateShort(nextInstallment.dueDate)}
              </p>
            </>
          ) : (
            <>
              <p className="text-base font-bold text-emerald-700 mt-2">
                Borç Yok · Tüm Taksitler Ödendi
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Ödeme planı ve dekontlar →
              </p>
            </>
          )}
        </Link>

        {/* Card 4: Assigned Advisor */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Atanmış Danışmanınız
            </span>
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
          </div>
          {primaryStudent.advisor ? (
            <>
              <p className="text-sm font-bold text-slate-900 mt-2 truncate">
                {primaryStudent.advisor.fullName}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                <a
                  href={`mailto:${primaryStudent.advisor.email}`}
                  className="hover:text-brand-600 inline-flex items-center gap-1"
                >
                  <Mail className="h-3 w-3 text-slate-400" />
                  <span>E-posta</span>
                </a>
                {primaryStudent.advisor.phone && (
                  <a
                    href={`tel:${primaryStudent.advisor.phone}`}
                    className="hover:text-brand-600 inline-flex items-center gap-1"
                  >
                    <Phone className="h-3 w-3 text-slate-400" />
                    <span>{primaryStudent.advisor.phone}</span>
                  </a>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-400 mt-2">
              Danışman ataması yapılıyor...
            </p>
          )}
        </div>
      </div>

      {/* 2. Visa Denied / Admin Processing Alert */}
      {(primaryStudent.watDetail?.visaStatus === "VISA_DENIED" ||
        primaryStudent.watDetail?.visaStatus === "ADMIN_PROCESSING") && (
        <div
          className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            primaryStudent.watDetail.visaStatus === "VISA_DENIED"
              ? "border-rose-200 bg-rose-50/80"
              : "border-amber-200 bg-amber-50/80"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${
                primaryStudent.watDetail.visaStatus === "VISA_DENIED"
                  ? "bg-rose-600"
                  : "bg-amber-600"
              }`}
            >
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {primaryStudent.watDetail.visaStatus === "VISA_DENIED"
                  ? "Vize Başvurunuz Olumsuz Sonuçlandı"
                  : "Vize Başvurunuz İdari İşlemde (221g)"}
              </h3>
              <p className="text-xs text-slate-700 mt-0.5">
                {primaryStudent.watDetail.visaStatus === "VISA_DENIED"
                  ? "Yeni randevu planlaması veya sözleşme/iade adımları için lütfen danışmanınızla iletişime geçin."
                  : "Konsolosluk ek inceleme süreci devam etmektedir. Ek evrak gerekirse danışmanınız sizinle paylaşacaktır."}
              </p>
            </div>
          </div>
          {primaryStudent.advisor?.email && (
            <a
              href={`mailto:${primaryStudent.advisor.email}`}
              className="shrink-0 rounded-xl bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 transition-colors"
            >
              Danışmanla İletişime Geç
            </a>
          )}
        </div>
      )}

      {/* 2. Pending Action Alert (Only shown when there is an active unresponded job offer) */}
      {pendingJobOffers.length > 0 && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Yanıtınızı Bekleyen Yeni İş Teklifi Var!
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {pendingJobOffers[0].job.jobTitle} (
                {pendingJobOffers[0].job.location}) — $
                {pendingJobOffers[0].job.hourlyWage.toString()}/saat
              </p>
            </div>
          </div>
          <Link
            href={`/job-offer/${pendingJobOffers[0].shareToken}`}
            className="shrink-0 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700 transition-colors"
          >
            Teklifi İncele & Yanıtla →
          </Link>
        </div>
      )}

      {/* 2b. WAT Quick Forms Bar (CV Builder & DS-160 Worksheet) */}
      {primaryStudent.program === "WORK_AND_TRAVEL" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link
            href="/cv"
            className="group rounded-2xl border border-brand-200 bg-brand-50/50 p-4 flex items-center justify-between gap-4 hover:border-brand-400 hover:bg-brand-50 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  İngilizce CV / Başvuru Formum
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Work &amp; Travel CV sorularını portaldan doldurun, PDF olarak indirin.
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-brand-600 shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </Link>

          <Link
            href="/ds160"
            className="group rounded-2xl border border-sky-200 bg-sky-50/50 p-4 flex items-center justify-between gap-4 hover:border-sky-400 hover:bg-sky-50 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-900 text-white">
                <FileCheck className="h-5 w-5 text-sky-400" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  ABD Vizesi DS-160 Bilgi Formu
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Vize başvuru bilgilerinizi girin, DS-160 barkod durumunuzu takip edin.
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-brand-900 shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      )}

      {/* 3. Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Interactive Required Document Grid */}
        <div id="evraklarim" className="lg:col-span-2 space-y-6 scroll-mt-20">
          <InteractiveDocumentGrid
            studentId={primaryStudent.id}
            programLabel={`${PROGRAM_LABELS[primaryStudent.program]} ${primaryStudent.termYear}`}
            requiredDocs={requiredDocs}
            uploadedDocs={primaryStudent.documents.map((d) => ({
              id: d.id,
              type: d.type,
              fileName: d.fileName,
              fileUrl: d.fileUrl,
              verificationStatus: d.verificationStatus as any,
              rejectionReason: d.rejectionReason,
            }))}
          />
        </div>

        {/* Right 1 Column: Compact Program Overview, Advisor Note & Activity Log */}
        <div className="space-y-6">
          {/* Enrolled Programs Compact Progress List */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Program Aşama Özeti
              </h3>
              <Link
                href="/programim"
                className="text-xs font-semibold text-brand-600 hover:text-brand-800"
              >
                Tüm Detaylar →
              </Link>
            </div>

            <div className="space-y-3">
              {enrollments.map((enrollment) => {
                const steps = buildProgramSteps(enrollment);
                const completedCount = steps.filter((s) => s.isCompleted).length;
                const progressPct = Math.round(
                  (completedCount / Math.max(1, steps.length)) * 100,
                );
                const currentStep =
                  steps.find((s) => s.isCurrent) || steps[steps.length - 1];

                // Only show employer name if student actually has an ACCEPTED job or active employer
                const hasDeclinedAll =
                  enrollment.watJobAssignments.length > 0 &&
                  enrollment.watJobAssignments.every(
                    (a) => a.status === "DECLINED",
                  );
                const activeEmployer = hasDeclinedAll
                  ? null
                  : enrollment.watDetail?.employerName;

                return (
                  <Link
                    key={enrollment.id}
                    href="/programim"
                    className="block rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 hover:border-brand-200 hover:bg-brand-50/30 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {enrollment.enrollmentLabel ||
                          `${PROGRAM_LABELS[enrollment.program]} (${enrollment.termYear})`}
                      </span>
                      <span className="text-[11px] font-bold text-brand-700">
                        %{progressPct}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      Güncel Aşama:{" "}
                      <strong className="text-slate-800">
                        {currentStep?.label}
                      </strong>
                    </p>
                    {activeEmployer && (
                      <p className="text-[11px] text-emerald-700 font-medium mt-0.5">
                        İşveren: {activeEmployer}
                      </p>
                    )}
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand-600 transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Latest Advisor Note */}
          {primaryStudent.advisorNotes[0] && (
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-5 shadow-xs space-y-2">
              <div className="flex items-center gap-2 text-amber-900">
                <MessageSquare className="h-4 w-4 text-amber-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider">
                  Danışman Notu
                </h3>
              </div>
              <p className="text-xs text-amber-900 leading-relaxed">
                {primaryStudent.advisorNotes[0].note}
              </p>
              <p className="text-[10px] text-amber-700/70">
                <LocalDateTime
                  value={primaryStudent.advisorNotes[0].createdAt.toISOString()}
                  variant="datetime-short"
                />
              </p>
            </div>
          )}

          {/* Recent Activity Log */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-slate-500" />
              <h3 className="text-sm font-bold text-slate-900">
                Son İşlem Geçmişi
              </h3>
            </div>
            {recentLogs.length === 0 ? (
              <p className="text-xs text-slate-400">
                Henüz kayıtlı işlem hareketi bulunmuyor.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {recentLogs.map((log) => (
                  <div key={log.id} className="py-2.5 space-y-0.5">
                    <p className="font-semibold text-slate-800">{log.title}</p>
                    {log.description && (
                      <p className="text-[11px] text-slate-500">
                        {log.description}
                      </p>
                    )}
                    <p className="text-[10px] text-slate-400">
                      <LocalDateTime
                        value={log.createdAt.toISOString()}
                        variant="datetime-short"
                      />
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
