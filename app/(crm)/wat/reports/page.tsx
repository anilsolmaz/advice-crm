// app/(crm)/wat/reports/page.tsx
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { WatReportsClient, type WatReportStudent } from "./WatReportsClient";

export const dynamic = "force-dynamic";

export default async function WatReportsPage() {
  const user = await requireStaff();
  const isAdvisor = user.role === "ADVISOR";

  const students = await prisma.student.findMany({
    where: {
      program: "WORK_AND_TRAVEL",
      ...(isAdvisor ? { advisorId: user.id } : {}),
    },
    include: {
      user: true,
      advisor: { select: { fullName: true } },
      profile: true,
      watDetail: true,
      documents: { select: { type: true, verificationStatus: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const rows: WatReportStudent[] = students.map((s) => {
    const p = s.profile;
    const w = s.watDetail;
    const prefs = (p?.preferences as Record<string, any>) || {};
    const dob = p?.dateOfBirth ? new Date(p.dateOfBirth) : null;
    const age = dob
      ? Math.floor((Date.now() - dob.getTime()) / (365.25 * 86400000))
      : null;

    const hasStudentCert = s.documents.some(
      (d) =>
        d.type === "STUDENT_CERTIFICATE" &&
        d.verificationStatus !== "REVISION_REQUESTED",
    );

    const visaStatus =
      w?.visaStatus || (w?.visaApproved ? "VISA_APPROVED" : "WAITING_APPOINTMENT");

    const isDeferred =
      !s.isActive &&
      Boolean(s.enrollmentLabel?.toLowerCase().includes("ertelendi"));

    return {
      id: s.id,
      fullName: s.user.fullName,
      email: s.user.email,
      phone: s.user.phone || "",
      termYear: s.termYear,
      isActive: s.isActive,
      isDeferred,
      advisorName: s.advisor?.fullName || "Atanmadı",
      gender: p?.gender || "",
      age,
      smokes: w?.smokes ?? null,
      canSwim: w?.canSwim ?? null,
      universityName: p?.universityName || "",
      yearOfStudy: prefs.yearOfStudy || "",
      gpa: p?.universityGpa ? Number(p.universityGpa) : null,
      fieldOfStudy: p?.fieldOfStudy || "",
      hasStudentCert,
      englishLevel: w?.englishLevel || "",
      visitedUsBefore: w?.visitedUsBefore ?? null,
      previousVisaRefusal: w?.previousVisaRefusal ?? null,
      sponsorName: w?.sponsorName || "",
      employerName: w?.employerName || "",
      jobTitle: w?.jobTitle || "",
      employerState: w?.employerState || "",
      jobStartDate: w?.jobStartDate ? w.jobStartDate.toISOString().slice(0, 10) : "",
      jobEndDate: w?.jobEndDate ? w.jobEndDate.toISOString().slice(0, 10) : "",
      visaCity: w?.visaCity || "",
      visaStatus,
      visaInterviewDate: w?.visaInterviewDate
        ? w.visaInterviewDate.toISOString().slice(0, 10)
        : "",
      isGroupInterview: Boolean(w?.isGroupInterview),
    };
  });

  return <WatReportsClient students={rows} />;
}
