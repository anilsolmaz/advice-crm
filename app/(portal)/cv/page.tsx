// app/(portal)/cv/page.tsx
import { requireStudent } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { StudentCvBuilder } from "@/components/portal/cv/StudentCvBuilder";
import type { StudentCvPayload } from "@/actions/portal/cv";
import { toEnglishUpper } from "@/lib/utils/text";

export const dynamic = "force-dynamic";

function toDateInput(d?: Date | string | null): string {
  if (!d) return "";
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export default async function StudentCvPage({
  searchParams,
}: {
  searchParams?: { preview?: string };
}) {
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

  const student =
    enrollments.find((e) => e.program === "WORK_AND_TRAVEL") || enrollments[0];

  if (!student) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-700">
        Öğrenci kaydınız bulunamadı.
      </div>
    );
  }

  const p = student.profile;
  const wat = student.watDetail;
  const prefs = (p?.preferences as Record<string, any>) || {};
  const rawExp = Array.isArray(p?.workExperience) ? (p?.workExperience as any[]) : [];

  const initialExperiences = rawExp.slice(0, 3).map((exp: any) => ({
    companyName: exp.companyName || exp.company || "",
    cityCountry: exp.cityCountry || "",
    jobTitle: exp.jobTitle || exp.role || "",
    supervisor: exp.supervisor || "",
    startDate: exp.startDate || "",
    endDate: exp.endDate || "",
    duties: exp.duties || "",
  }));

  const rawLangs = Array.isArray(prefs.languages) ? (prefs.languages as any[]) : [];
  const initialLanguages =
    rawLangs.length > 0
      ? rawLangs.map((l: any) => ({
          language: l.language || "",
          level: l.level || "",
        }))
      : [
          { language: "ENGLISH", level: toEnglishUpper(wat?.englishLevel || "INTERMEDIATE") },
          { language: "TURKISH", level: "NATIVE" },
        ];

  const rawGender = toEnglishUpper(p?.gender || "");
  const normalizedGender =
    rawGender === "KADIN"
      ? "FEMALE"
      : rawGender === "ERKEK"
      ? "MALE"
      : rawGender;

  const initialData: StudentCvPayload = {
    phone: student.user.phone || "",
    whatsappSkypeId: prefs.whatsappSkypeId || student.user.phone || "",
    avatarUrl: student.user.avatarUrl || null,
    gender: normalizedGender,
    dateOfBirth: toDateInput(p?.dateOfBirth),
    nationality: toEnglishUpper(p?.nationality || "TURKISH"),
    placeOfBirth: toEnglishUpper(p?.placeOfBirth || ""),
    city: toEnglishUpper(p?.city || ""),
    country: toEnglishUpper(p?.country || "TURKEY"),
    district: toEnglishUpper(p?.district || ""),
    postalCode: toEnglishUpper(p?.postalCode || ""),
    addressLine1: toEnglishUpper(p?.addressLine1 || ""),
    smokes: wat?.smokes === true ? "YES" : wat?.smokes === false ? "NO" : "",
    canSwim: wat?.canSwim === true ? "YES" : wat?.canSwim === false ? "NO" : "",
    hasDriversLicense:
      wat?.hasDriversLicense === true
        ? "YES"
        : wat?.hasDriversLicense === false
        ? "NO"
        : "",
    availableFrom: toDateInput(wat?.jobStartDate),
    availableUntil: toDateInput(wat?.jobEndDate),
    desiredPosition: toEnglishUpper(wat?.jobTitle || prefs.desiredPosition || ""),
    desiredLocation: toEnglishUpper(wat?.employerState || prefs.desiredLocation || ""),
    lengthOfStay: toEnglishUpper(prefs.lengthOfStay || "90 DAYS"),
    workExperiences: initialExperiences,
    universityName: toEnglishUpper(p?.universityName || ""),
    fieldOfStudy: toEnglishUpper(p?.fieldOfStudy || ""),
    yearOfStudy: toEnglishUpper(prefs.yearOfStudy || ""),
    universityGpa: p?.universityGpa ? p.universityGpa.toString() : "",
    expectedGraduation: toEnglishUpper(prefs.expectedGraduation || ""),
    holidayStart: prefs.holidayStart || "",
    holidayEnd: prefs.holidayEnd || "",
    languages: initialLanguages,
    computerSkills: prefs.computerSkills || "",
    personality: prefs.personality || "",
    hobbies: prefs.hobbies || "",
    whyHireMe: prefs.whyHireMe || "",
  };

  return (
    <StudentCvBuilder
      studentId={student.id}
      fullName={student.user.fullName}
      email={student.user.email}
      termYear={student.termYear}
      initialData={initialData}
      defaultPreview={searchParams?.preview === "1"}
    />
  );
}
