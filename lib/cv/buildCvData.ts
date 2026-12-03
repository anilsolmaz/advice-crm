// lib/cv/buildCvData.ts
import type { ExecutiveCvData } from "@/lib/cv/types";
import { formatYearOfStudy, toEnglishAscii, toEnglishUpper } from "@/lib/utils/text";

function toDateInput(d?: Date | string | null): string {
  if (!d) return "";
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export function buildCvDataFromStudent(student: {
  id: string;
  termYear: number;
  user: {
    fullName: string;
    email: string;
    phone: string | null;
    avatarUrl: string | null;
  };
  profile: {
    gender: string | null;
    dateOfBirth: Date;
    nationality: string;
    placeOfBirth: string;
    city: string | null;
    country: string;
    district: string | null;
    postalCode: string | null;
    addressLine1: string | null;
    universityName: string | null;
    fieldOfStudy: string | null;
    universityGpa: any;
    workExperience: any;
    preferences: any;
  } | null;
  watDetail: {
    smokes: boolean | null;
    canSwim: boolean | null;
    hasDriversLicense: boolean | null;
    jobStartDate: Date | null;
    jobEndDate: Date | null;
    jobTitle: string | null;
    employerState: string | null;
    englishLevel: string | null;
  } | null;
}): ExecutiveCvData {
  const p = student.profile;
  const wat = student.watDetail;
  const prefs = (p?.preferences as Record<string, any>) || {};
  const rawExp = Array.isArray(p?.workExperience) ? (p.workExperience as any[]) : [];

  const workExperiences = rawExp
    .slice(0, 3)
    .map((exp: any) => ({
      companyName: toEnglishUpper(exp.companyName || exp.company || ""),
      cityCountry: toEnglishUpper(exp.cityCountry || ""),
      jobTitle: toEnglishUpper(exp.jobTitle || exp.role || ""),
      supervisor: toEnglishUpper(exp.supervisor || ""),
      startDate: String(exp.startDate || ""),
      endDate: String(exp.endDate || ""),
      duties: toEnglishAscii(exp.duties || ""),
    }))
    .filter(
      (exp) =>
        exp.companyName ||
        exp.jobTitle ||
        exp.duties ||
        exp.cityCountry ||
        exp.supervisor,
    );

  const rawLangs = Array.isArray(prefs.languages) ? (prefs.languages as any[]) : [];
  const languages =
    rawLangs.length > 0
      ? rawLangs
          .map((l: any) => ({
            language: toEnglishUpper(l.language || ""),
            level: toEnglishUpper(l.level || ""),
          }))
          .filter((l) => l.language)
      : [
          {
            language: "ENGLISH",
            level: toEnglishUpper(wat?.englishLevel || "INTERMEDIATE"),
          },
          { language: "TURKISH", level: "NATIVE" },
        ];

  const rawGender = toEnglishUpper(p?.gender || "");
  const gender =
    rawGender === "KADIN"
      ? "FEMALE"
      : rawGender === "ERKEK"
      ? "MALE"
      : rawGender;

  return {
    studentId: student.id,
    fullName: toEnglishUpper(student.user.fullName),
    email: student.user.email,
    termYear: student.termYear,
    phone: student.user.phone || "",
    whatsappSkypeId: toEnglishAscii(
      prefs.whatsappSkypeId || student.user.phone || "",
    ),
    avatarUrl: student.user.avatarUrl || null,
    gender,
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
    desiredLocation: toEnglishUpper(
      wat?.employerState || prefs.desiredLocation || "",
    ),
    lengthOfStay: toEnglishUpper(prefs.lengthOfStay || "90 DAYS"),
    workExperiences,
    universityName: toEnglishUpper(p?.universityName || ""),
    fieldOfStudy: toEnglishUpper(p?.fieldOfStudy || ""),
    yearOfStudy: formatYearOfStudy(prefs.yearOfStudy || ""),
    universityGpa: p?.universityGpa ? p.universityGpa.toString() : "",
    expectedGraduation: toEnglishUpper(prefs.expectedGraduation || ""),
    holidayStart: String(prefs.holidayStart || ""),
    holidayEnd: String(prefs.holidayEnd || ""),
    languages,
    computerSkills: toEnglishAscii(prefs.computerSkills || ""),
    personality: toEnglishAscii(prefs.personality || ""),
    hobbies: toEnglishAscii(prefs.hobbies || ""),
    whyHireMe: toEnglishAscii(prefs.whyHireMe || ""),
    generatedDate: new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
  };
}
