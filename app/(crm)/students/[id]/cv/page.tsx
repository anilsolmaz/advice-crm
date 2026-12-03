// app/(crm)/students/[id]/cv/page.tsx
// Official Work & Travel Executive Resume / English CV
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { requireStaff, canStaffAccessStudent } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ArrowLeft, FileDown } from "lucide-react";
import { PrintButton } from "@/components/crm/shared/PrintButton";
import { buildCvDataFromStudent } from "@/lib/cv/buildCvData";
import { ExecutiveCvPreview } from "@/components/cv/ExecutiveCvPreview";

export const dynamic = "force-dynamic";

interface Props {
  params: {
    id: string;
  };
}

export default async function StudentResumePage({ params }: Props) {
  const user = await requireStaff();

  const student = await prisma.student.findUnique({
    where: { id: params.id },
    include: {
      user: true,
      profile: true,
      watDetail: true,
    },
  });

  if (!student) {
    notFound();
  }

  if (!canStaffAccessStudent(user, student)) {
    redirect("/students");
  }

  const cvData = buildCvDataFromStudent(student);

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 print:p-0 print:bg-white text-slate-800">
      {/* Screen-only Toolbar */}
      <div className="max-w-[840px] mx-auto mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/students/${student.id}`}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Öğrenci Profiline Dön
        </Link>

        <div className="flex items-center gap-2">
          <a
            href={`/api/students/${student.id}/cv-pdf`}
            download
            className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 transition-colors shadow-sm"
          >
            <FileDown className="h-4 w-4 text-sky-400" />
            PDF İndir (A4)
          </a>
          <PrintButton label="Yazdır" />
        </div>
      </div>

      <ExecutiveCvPreview data={cvData} />
    </div>
  );
}
