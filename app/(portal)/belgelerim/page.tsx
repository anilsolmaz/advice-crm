// app/(portal)/belgelerim/page.tsx
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireStudent } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { InteractiveDocumentGrid } from "@/components/portal/documents/InteractiveDocumentGrid";
import { PROGRAM_REQUIRED_DOCS } from "@/lib/portal/programConfig";
import { PROGRAM_LABELS } from "@/types/crm";

export const dynamic = "force-dynamic";

export default async function StudentDocumentsPage() {
  const authUser = await requireStudent();

  const enrollments = await prisma.student.findMany({
    where: { userId: authUser.id },
    orderBy: [{ isActive: "desc" }, { termYear: "desc" }, { createdAt: "desc" }],
    include: {
      documents: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (enrollments.length === 0) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-700">
        Öğrenci kaydınız bulunamadı.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Belgelerim</h1>
          <p className="text-xs text-slate-500 mt-1">
            Programınız için gerekli evrakları buradan veya Anasayfa üzerinden tek tıkla yükleyip onay durumlarını takip edebilirsiniz.
          </p>
        </div>
        <Link
          href="/anasayfa#evraklarim"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Anasayfaya Dön
        </Link>
      </div>

      <div className="space-y-6">
        {enrollments.map((enrollment) => {
          const requiredDocs =
            PROGRAM_REQUIRED_DOCS[enrollment.program] ||
            PROGRAM_REQUIRED_DOCS.WORK_AND_TRAVEL;
          return (
            <InteractiveDocumentGrid
              key={enrollment.id}
              studentId={enrollment.id}
              programLabel={`${PROGRAM_LABELS[enrollment.program] || enrollment.program} ${enrollment.termYear}`}
              requiredDocs={requiredDocs}
              uploadedDocs={enrollment.documents.map((d) => ({
                id: d.id,
                type: d.type,
                fileName: d.fileName,
                fileUrl: d.fileUrl,
                verificationStatus: d.verificationStatus as any,
                rejectionReason: d.rejectionReason,
              }))}
            />
          );
        })}
      </div>
    </div>
  );
}
