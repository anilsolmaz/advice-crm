// app/(portal)/ds160/page.tsx
import { requireStudent } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { Ds160FormSection, type Ds160PrefillData } from "@/components/portal/dashboard/Ds160FormSection";
import { toEnglishUpper } from "@/lib/utils/text";
import Link from "next/link";
import { FileCheck, ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function StudentDs160Page() {
  const user = await requireStudent();

  const enrollments = await prisma.student.findMany({
    where: { userId: user.id },
    orderBy: [{ isActive: "desc" }, { termYear: "desc" }, { createdAt: "desc" }],
    include: {
      user: true,
      profile: true,
      watDetail: true,
    },
  });

  const watStudent = enrollments.find((e) => e.program === "WORK_AND_TRAVEL") || null;

  if (!watStudent) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
        <FileCheck className="h-10 w-10 text-slate-300 mx-auto" />
        <h1 className="text-lg font-bold text-slate-900">
          DS-160 Formu Yalnızca Work &amp; Travel Katılımcıları İçindir
        </h1>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Aktif bir Work &amp; Travel kaydınız bulunmadığından bu ekran şu an kullanılamamaktadır.
        </p>
        <Link
          href="/anasayfa"
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-900 px-4 py-2 text-xs font-bold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Anasayfaya Dön
        </Link>
      </div>
    );
  }

  const nameParts = toEnglishUpper(watStudent.user.fullName || "").trim().split(/\s+/);
  const surname = nameParts.length > 1 ? nameParts[nameParts.length - 1] : "";
  const givenNames = nameParts.length > 1 ? nameParts.slice(0, -1).join(" ") : nameParts[0] || "";
  const prefs = (watStudent.profile?.preferences as Record<string, any>) || {};

  const prefill: Ds160PrefillData = {
    surname,
    givenNames,
    maritalStatus: watStudent.profile?.maritalStatus || "SINGLE",
    homeAddress: watStudent.profile?.addressLine1 || "",
    homePhone: watStudent.user.phone || "",
    passportNumber: watStudent.profile?.passportNumber || "",
    passportIssuingAuthority: (prefs.passportAuthority as string) || "",
    fatherFullName: watStudent.profile?.fatherName || "",
    motherFullName: watStudent.profile?.motherName || "",
    currentUniversity: watStudent.profile?.universityName || "",
    currentMajor: watStudent.profile?.fieldOfStudy || "",
    usContactName: watStudent.watDetail?.employerName || watStudent.watDetail?.sponsorName || "",
    usContactCityState: watStudent.watDetail?.employerState || "",
    intendedArrivalDate: watStudent.watDetail?.jobStartDate
      ? watStudent.watDetail.jobStartDate.toISOString().slice(0, 10)
      : "",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            ABD Vizesi DS-160 Bilgi Formum
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Formu doldurduktan sonra danışmanınız resmi CEAC başvurusunu tamamlar ve onay/barkod numaranızı buraya işler.
          </p>
        </div>
        <Link
          href="/programim"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Program Detayına Dön
        </Link>
      </div>

      <Ds160FormSection
        studentId={watStudent.id}
        initialStatus={watStudent.watDetail?.ds160Status}
        initialConfirmationNo={watStudent.watDetail?.ds160ConfirmationNo}
        initialSevisId={watStudent.watDetail?.sevisId}
        initialData={(watStudent.watDetail?.ds160Data as Record<string, any>) || null}
        prefill={prefill}
      />
    </div>
  );
}
