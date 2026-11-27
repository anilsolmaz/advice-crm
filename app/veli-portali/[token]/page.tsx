// app/veli-portali/[token]/page.tsx
// Public tokenized mobile-first Parent Portal for Yaz Okulları & Geziler
// (SMS OTP deferred to later phase per user instruction)
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SUMMER_DOCS } from "@/lib/summer/constants";
import { ParentPortalClient } from "./ParentPortalClient";

export const dynamic = "force-dynamic";

export default async function ParentPortalPage({
  params,
}: {
  params: { token: string };
}) {
  const guardian = await prisma.guardian.findUnique({
    where: { portalToken: params.token },
    include: {
      registrations: {
        include: {
          program: true,
          group: true,
          formSubmissions: { orderBy: { updatedAt: "desc" }, take: 1 },
          student: {
            include: {
              user: true,
              contracts: { orderBy: { createdAt: "desc" }, take: 1 },
              documents: true,
              payments: {
                include: { installments: { orderBy: { sequence: "asc" } } },
              },
            },
          },
        },
        take: 1,
      },
    },
  });

  const reg = guardian?.registrations[0];
  if (!guardian || !reg) {
    notFound();
  }

  const insts = reg.student.payments.flatMap((p) =>
    p.installments.map((i) => ({
      id: i.id,
      sequence: i.sequence,
      amount: Number(i.amount),
      currency: i.currency,
      dueDate: i.dueDate.toISOString(),
      status: i.status,
      isPaid: i.isPaid,
    })),
  );

  const docs = SUMMER_DOCS.map((sd) => {
    const existing = reg.student.documents.find((d) => d.type === sd.type);
    return {
      type: sd.type,
      label: sd.label,
      status: (existing?.verificationStatus as any) || "MISSING",
      rejectionReason: existing?.rejectionReason ?? null,
    };
  });

  const contract = reg.student.contracts[0];
  const formSub = reg.formSubmissions[0];

  return (
    <ParentPortalClient
      portalToken={params.token}
      registrationId={reg.id}
      studentId={reg.studentId}
      studentName={reg.student.user.fullName}
      guardianName={guardian.fullName}
      programName={reg.program.name}
      programPlace={reg.program.place}
      programDates={reg.program.dateRangeText}
      programStartDate={reg.program.startDate.toISOString()}
      totalAmount={Number(reg.totalAmount)}
      currency={reg.currency}
      contractSigned={contract?.status === "SIGNED"}
      contractSignedBy={contract?.signedByName ?? null}
      formSubmittedAt={
        formSub?.submittedAt ? formSub.submittedAt.toISOString() : null
      }
      initialForm={(formSub?.data as Record<string, string>) || null}
      installments={insts}
      docs={docs}
    />
  );
}
