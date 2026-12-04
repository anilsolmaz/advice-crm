// components/crm/students/modal/StudentModalHeader.tsx
"use client";

import { useState, useTransition } from "react";
import { Printer, Camera, MessageCircle, Mail, Phone, User } from "lucide-react";
import type { CRMStudentDetail, CRMWatDetail } from "@/types/crm";
import { PROGRAM_LABELS } from "@/types/crm";
import { ProgramBadge } from "@/components/crm/common/ProgramBadge";
import { EmailComposeModal } from "@/components/crm/common/EmailComposeModal";
import { GenderAvatar } from "@/components/crm/common/GenderAvatar";
import { advanceWatStep } from "@/actions/crm/students";
import { normalizeWatStageIndex } from "@/lib/portal/programConfig";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/date";
import { formatDisplayEmail } from "@/lib/utils/email";

// ── WAT 8-step operational progress stepper ───────────────────────────────────

const WAT_STEPS = [
  { step: 1, label: "Ön Kayıt" },
  { step: 2, label: "Evraklar" },
  { step: 3, label: "Sponsor Mülakatı" },
  { step: 4, label: "İş Yerleştirme" },
  { step: 5, label: "SEVIS & DS-2019" },
  { step: 6, label: "Vize" },
  { step: 7, label: "Uçuş & Oryant." },
  { step: 8, label: "Program Sonu" },
];

function getWatCurrentStep(watDetail: CRMWatDetail | null): number {
  if (!watDetail) return 1;
  let step = normalizeWatStageIndex(watDetail.currentStage) + 1;
  if (watDetail.programCompleted) step = Math.max(step, 8);
  else if (watDetail.orientationCompleted || watDetail.usArrivalDate) step = Math.max(step, 7);
  else if (watDetail.visaApproved || watDetail.visaInterviewDate) step = Math.max(step, 6);
  else if (watDetail.sponsorDsNumber || watDetail.sevisId) step = Math.max(step, 5);
  else if (watDetail.employerName && watDetail.jobTitle) step = Math.max(step, 4);
  else if (watDetail.sponsorInterviewPassed) step = Math.max(step, 3);
  return Math.min(8, Math.max(1, step));
}

interface Props {
  student: CRMStudentDetail;
  watDetail: CRMWatDetail | null;
}

export function StudentModalHeader({ student, watDetail }: Props) {
  const [isPending, startTransition] = useTransition();
  const [showEmailModal, setShowEmailModal] = useState(false);
  const currentStep = getWatCurrentStep(watDetail);
  const isWat = student.program === "WORK_AND_TRAVEL";
  const cleanWaPhone = (student.user.phone || "").replace(/\D/g, "").replace(/^0/, "");

  function handleStepClick(step: number) {
    if (!isWat || step <= currentStep) return;
    startTransition(async () => {
      const res = await advanceWatStep(student.id, step);
      if (!res.success && res.error) {
        alert(res.error);
      }
    });
  }

  const cleanAdvisor =
    (student as any).advisorName ||
    (student as any).advisor?.fullName ||
    (student.user as any)?.advisor?.fullName;
  const cleanAdvisorText = cleanAdvisor
    ? String(cleanAdvisor).replace(/\s*\(\s*Danışman\s*\)/gi, "").trim()
    : "Atanmamış";
  const displayEmail = formatDisplayEmail(student.user.email);

  return (
    <div className="p-6">
      <div className="flex items-start gap-5">
        {/* Avatar */}
        <div className="relative flex-shrink-0">
          <GenderAvatar
            avatarUrl={student.user.avatarUrl}
            gender={student.profile?.gender}
            name={student.user.fullName}
            size="xl"
            className="ring-2 ring-slate-100"
          />
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-slate-900">
                  {student.user.fullName}
                </h2>
                <ProgramBadge program={student.program} showIcon size="sm" />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs">
                {student.user.phone && (
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                    <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    {student.user.phone}
                  </span>
                )}
                <>
                  <span className="text-slate-300">·</span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                    <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    {displayEmail ? (
                      displayEmail
                    ) : (
                      <span className="italic text-slate-400">E-posta girilmedi</span>
                    )}
                  </span>
                </>
                <span className="text-slate-300">·</span>
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  Danışman:{" "}
                  <strong className="text-brand-700">{cleanAdvisorText}</strong>
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Kayıt Tarihi: {formatDate(student.createdAt)}
              </p>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-2 mr-8">
              {student.user.phone && (
                <a
                  href={`https://wa.me/90${cleanWaPhone}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition-colors shadow-xs"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </a>
              )}
              {displayEmail && (
                <button
                  type="button"
                  onClick={() => setShowEmailModal(true)}
                  className="flex items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-800 transition-colors shadow-xs"
                >
                  <Mail className="h-4 w-4 text-sky-300" />
                  Mail Gönder
                </button>
              )}
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors shadow-xs"
              >
                <Printer className="h-4 w-4" />
                Yazdır
              </button>
            </div>
          </div>

          {showEmailModal && (
            <EmailComposeModal
              recipientName={student.user.fullName}
              recipientEmail={student.user.email}
              programLabel={PROGRAM_LABELS[student.program]}
              studentId={student.id}
              onClose={() => setShowEmailModal(false)}
            />
          )}

          {/* WAT progress stepper */}
          {isWat && (
            <div className="mt-4">
              <div className="flex items-center gap-1">
                {WAT_STEPS.map((s, i) => {
                  const isDone = s.step <= currentStep;
                  const isNext = s.step === currentStep + 1;
                  const isClickable = isNext && !isPending;
                  return (
                    <div key={s.step} className="flex items-center">
                      {i > 0 && (
                        <div
                          className={cn(
                            "h-px w-8 flex-shrink-0",
                            isDone ? "bg-brand-500" : "bg-slate-200",
                          )}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => handleStepClick(s.step)}
                        disabled={!isClickable}
                        title={
                          isClickable
                            ? `"${s.label}" adımına geç`
                            : s.label
                        }
                        className={cn(
                          "flex flex-col items-center gap-1 group",
                          isClickable && "cursor-pointer",
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold transition-all",
                            isDone
                              ? "border-brand-600 bg-brand-600 text-white"
                              : isNext
                                ? "border-brand-300 bg-white text-brand-400 group-hover:border-brand-500"
                                : "border-slate-200 bg-white text-slate-300",
                          )}
                        >
                          {isDone ? "✓" : s.step}
                        </div>
                        <span
                          className={cn(
                            "text-[9px] font-medium leading-tight text-center max-w-[56px]",
                            isDone
                              ? "text-brand-700"
                              : isNext
                                ? "text-brand-400"
                                : "text-slate-300",
                          )}
                        >
                          {s.label}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
