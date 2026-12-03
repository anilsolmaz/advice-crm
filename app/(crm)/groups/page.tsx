// app/(crm)/groups/page.tsx
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { isWatOnlyMode } from "@/lib/config/features";
import GroupsClient, {
  type GroupStudentRow,
  type GroupViewMode,
} from "./GroupsClient";

export const dynamic = "force-dynamic";

export default async function GroupsPage({
  searchParams,
}: {
  searchParams?: { program?: string };
}) {
  await requireStaff();

  const rawStudents = await prisma.student.findMany({
    include: {
      user: true,
      profile: true,
      watDetail: true,
      academyDetail: true,
      languageDetail: true,
      summerCampDetail: true,
      visaDetail: true,
      academicApplications: {
        orderBy: { priority: "asc" },
        take: 3,
      },
      documents: true,
      lead: true,
    },
    orderBy: [{ groupName: "asc" }, { createdAt: "desc" }],
  });

  const rows: GroupStudentRow[] = rawStudents.map((s) => {
    const primaryApp = s.academicApplications[0] ?? null;
    const appointmentDate =
      s.summerCampDetail?.visaAppointmentDate ||
      s.visaDetail?.appointmentDate ||
      s.watDetail?.visaInterviewDate ||
      primaryApp?.visaDeadline ||
      null;

    const ukviLink =
      s.summerCampDetail?.ukviLink || s.visaDetail?.ukviLink || null;

    const visaStatus =
      s.program === "WORK_AND_TRAVEL"
        ? s.watDetail?.visaStatus ||
          (s.watDetail?.visaApproved ? "VISA_APPROVED" : "WAITING_APPOINTMENT")
        : s.program === "LANGUAGE_SCHOOL"
        ? s.languageDetail?.visaStatus ||
          s.visaDetail?.decisionStatus ||
          "NOT_STARTED"
        : s.program === "ACADEMY"
        ? s.visaDetail?.decisionStatus ||
          primaryApp?.status ||
          s.academyDetail?.applicationStatus ||
          "PREPARING"
        : s.summerCampDetail?.visaStatus ||
          s.visaDetail?.decisionStatus ||
          "PENDING";

    const approvedDocs = s.documents.filter(
      (d) => d.verificationStatus === "APPROVED",
    ).length;

    const targetCountry =
      s.academyDetail?.targetCountry ||
      primaryApp?.country ||
      s.languageDetail?.targetCountry ||
      s.summerCampDetail?.targetCountry ||
      s.visaDetail?.destinationCountry ||
      (s.program === "WORK_AND_TRAVEL" ? "ABD" : "—");

    const schoolName =
      s.academyDetail?.targetUniversity ||
      primaryApp?.institutionName ||
      s.languageDetail?.schoolName ||
      s.summerCampDetail?.campName ||
      "—";

    const stage =
      s.academyDetail?.leadStage ||
      s.languageDetail?.stage ||
      s.watDetail?.currentStage ||
      null;

    const inVisaProcess =
      s.program === "ACADEMY"
        ? Boolean(
            s.visaDetail ||
              s.academicApplications.some(
                (a) =>
                  a.visaDeadline ||
                  a.status === "VISA_PROCESS" ||
                  a.status === "ACCEPTED",
              ) ||
              s.academyDetail?.leadStage === "VISA" ||
              (s.academyDetail?.applicationStatus || "")
                .toUpperCase()
                .includes("VISA"),
          )
        : s.program === "LANGUAGE_SCHOOL"
        ? Boolean(
            s.languageDetail?.stage === "VISA" ||
              (s.languageDetail?.visaStatus &&
                s.languageDetail.visaStatus !== "NOT_STARTED") ||
              s.visaDetail,
          )
        : true;

    return {
      id: s.id,
      fullName: s.user.fullName,
      program: s.program,
      groupName: s.groupName || "Bireysel / Genel Grup",
      guardianName:
        s.summerCampDetail?.guardianName ||
        s.profile?.emergencyContactName ||
        s.profile?.fatherName ||
        "—",
      sponsor:
        s.watDetail?.sponsorName ||
        s.summerCampDetail?.campProvider ||
        "—",
      targetCountry,
      schoolName,
      stage,
      inVisaProcess,
      dateOfBirth: s.profile?.dateOfBirth
        ? s.profile.dateOfBirth.toISOString()
        : null,
      passportNumber: s.profile?.passportNumber || null,
      ukviLink,
      appointmentDate: appointmentDate ? appointmentDate.toISOString() : null,
      notes:
        s.summerCampDetail?.notes ||
        s.visaDetail?.notes ||
        s.watDetail?.notes ||
        s.academyDetail?.notes ||
        s.languageDetail?.notes ||
        null,
      city: s.watDetail?.visaCity || s.profile?.city || s.lead?.city || "İstanbul",
      isGroupInterview: Boolean(s.watDetail?.isGroupInterview),
      visaStatus,
      totalDocs: s.documents.length,
      approvedDocs,
      guardianPhone:
        s.summerCampDetail?.guardianPhone ||
        s.profile?.emergencyContactPhone ||
        s.user.phone ||
        "—",
    };
  });

  const watOnly = isWatOnlyMode();
  const progParam = searchParams?.program?.toLowerCase();
  const initialMode: GroupViewMode = watOnly
    ? "WAT"
    : progParam === "summer"
    ? "SUMMER"
    : progParam === "academy"
    ? "ACADEMY"
    : progParam === "language"
    ? "LANGUAGE"
    : "WAT";

  return <GroupsClient rows={rows} initialMode={initialMode} watOnlyMode={watOnly} />;
}
