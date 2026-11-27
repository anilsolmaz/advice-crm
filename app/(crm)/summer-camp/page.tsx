// app/(crm)/summer-camp/page.tsx
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { decryptSensitive } from "@/lib/security/encryption";
import { SUMMER_DOCS } from "@/lib/summer/constants";
import { SummerWorkspaceClient } from "@/components/crm/summer/SummerWorkspaceClient";
import type {
  SummerProgramDTO,
  SummerAddonDTO,
  SchoolGroupDTO,
  SummerRegistrationDTO,
} from "@/components/crm/summer/types";

export const dynamic = "force-dynamic";

export default async function SummerCampPage({
  searchParams,
}: {
  searchParams?: { reg?: string; group?: string; tab?: string };
}) {
  await requireStaff();

  const [programsRaw, addonsRaw, groupsRaw, regsRaw] = await Promise.all([
    prisma.summerProgram.findMany({
      where: { isActive: true },
      include: { addons: true },
      orderBy: { startDate: "asc" },
    }),
    prisma.summerAddon.findMany({
      where: { isActive: true },
      include: { programs: true },
      orderBy: { name: "asc" },
    }),
    prisma.schoolGroup.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.summerRegistration.findMany({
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
            payments: {
              include: { installments: { orderBy: { sequence: "asc" } } },
            },
            activityLogs: { orderBy: { createdAt: "desc" }, take: 30 },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const programs: SummerProgramDTO[] = programsRaw.map((p) => ({
    id: p.id,
    kind: p.kind,
    name: p.name,
    place: p.place,
    country: p.country,
    ageRange: p.ageRange,
    dateRangeText: p.dateRangeText,
    startDate: p.startDate.toISOString(),
    currency: p.currency,
    individualPrice: Number(p.individualPrice),
    groupPrice: Number(p.groupPrice),
    capacity: p.capacity,
    includedItems: p.includedItems,
    addonIds: p.addons.map((a) => a.addonId),
  }));

  const addons: SummerAddonDTO[] = addonsRaw.map((a) => ({
    id: a.id,
    name: a.name,
    currency: a.currency,
    price: Number(a.price),
    includedItems: a.includedItems,
    programIds: a.programs.map((p) => p.programId),
  }));

  const groups: SchoolGroupDTO[] = groupsRaw.map((g) => ({
    id: g.id,
    institutionName: g.institutionName,
    city: g.city,
    institutionType: g.institutionType,
    teacherName: g.teacherName,
    teacherPhone: g.teacherPhone,
    programId: g.programId,
    includedAddonIds: g.includedAddonIds,
    capacity: g.capacity,
    freeRatioRule: g.freeRatioRule,
    flightInfo: g.flightInfo,
    visaDocDeadline: g.visaDocDeadline ? g.visaDocDeadline.toISOString() : null,
  }));

  const registrations: SummerRegistrationDTO[] = regsRaw.map((r) => {
    const insts = r.student.payments.flatMap((p) =>
      p.installments.map((i) => ({
        id: i.id,
        sequence: i.sequence,
        amount: Number(i.amount),
        currency: i.currency,
        dueDate: i.dueDate.toISOString(),
        status: i.status,
        isPaid: i.isPaid,
        paidAt: i.paidAt ? i.paidAt.toISOString() : null,
        paymentMethod: i.paymentMethod,
        notifiedAt: i.notifiedAt ? i.notifiedAt.toISOString() : null,
      })),
    );

    const docs = SUMMER_DOCS.map((sd) => {
      const existing = r.student.documents.find((d) => d.type === sd.type);
      return {
        id: existing?.id ?? null,
        type: sd.type,
        label: sd.label,
        short: sd.short,
        isUkvi: sd.isUkvi,
        status: (existing?.verificationStatus as any) || "MISSING",
        fileName: existing?.fileName ?? null,
        fileUrl: existing?.fileUrl ?? null,
        rejectionReason: existing?.rejectionReason ?? null,
        uploadedToUkvi: Boolean(existing?.uploadedToUkvi),
      };
    });

    const contract = r.student.contracts[0];
    const formSub = r.formSubmissions[0];
    const formData = (formSub?.data as Record<string, string>) || null;

    return {
      id: r.id,
      studentId: r.studentId,
      type: r.type === "GROUP" ? "GROUP" : "INDIVIDUAL",
      groupId: r.groupId,
      groupName: r.group?.institutionName ?? null,
      programId: r.programId,
      programName: r.program.name,
      programPlace: r.program.place,
      programDates: r.program.dateRangeText,
      programStartDate: r.program.startDate.toISOString(),
      selectedAddonIds: r.selectedAddonIds,
      studentName: r.student.user.fullName,
      studentAge: r.studentAge,
      studentGrade: r.studentGrade,
      studentSchool: r.studentSchool || r.group?.institutionName || "Bireysel",
      guardianName: r.guardian?.fullName || "—",
      guardianPhone: r.guardian?.phone || r.student.user.phone || "—",
      guardianEmail: r.guardian?.email ?? null,
      portalToken: r.guardian?.portalToken ?? null,
      totalAmount: Number(r.totalAmount),
      currency: r.currency,
      ukviLink: r.ukviLink,
      ukviGwf: r.ukviGwf,
      ukviStatus: r.ukviStatus,
      ukviAppointmentDate: r.ukviAppointmentDate
        ? r.ukviAppointmentDate.toISOString().slice(0, 10)
        : null,
      ukviNote: r.ukviNote,
      shirtSize: r.shirtSize,
      healthNotes: r.healthNotes,
      tcPlain: formData?.tc || decryptSensitive(r.student.profile?.nationalId) || "",
      passportPlain:
        formData?.pno || decryptSensitive(r.student.profile?.passportNumber) || "",
      passportExpiry:
        formData?.pbit ||
        (r.student.profile?.passportExpiry
          ? r.student.profile.passportExpiry.toISOString().slice(0, 10)
          : null),
      dateOfBirth:
        formData?.dtarih ||
        (r.student.profile?.dateOfBirth
          ? r.student.profile.dateOfBirth.toISOString().slice(0, 10)
          : null),
      contract: {
        id: contract?.id ?? null,
        status: (contract?.status as any) || "NOT_SENT",
        sentAt: contract?.sentAt ? contract.sentAt.toISOString() : null,
        signedAt: contract?.signedAt ? contract.signedAt.toISOString() : null,
        signedByName: contract?.signedByName ?? null,
      },
      installments: insts,
      docs,
      form: formData,
      formSubmittedAt: formSub?.submittedAt
        ? formSub.submittedAt.toISOString()
        : null,
      logs: r.student.activityLogs.map((l) => ({
        id: l.id,
        ts: l.createdAt.toISOString(),
        by: l.actorName || "Sistem",
        text: l.description ? `${l.title} · ${l.description}` : l.title,
      })),
    };
  });

  return (
    <SummerWorkspaceClient
      programs={programs}
      addons={addons}
      groups={groups}
      registrations={registrations}
      initialRegId={searchParams?.reg}
      initialGroupId={searchParams?.group}
      initialTab={searchParams?.tab}
    />
  );
}
