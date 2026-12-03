// app/(crm)/students/[id]/cv/page.tsx
// Official Printable Work & Travel Student Application Form / English CV
// Aligned with Advice SWT_Student_Application_Form.docx
import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils/date";
import { ArrowLeft, User } from "lucide-react";
import { PrintButton } from "@/components/crm/shared/PrintButton";

export const dynamic = "force-dynamic";

interface Props {
  params: {
    id: string;
  };
}

export default async function StudentResumePage({ params }: Props) {
  await requireStaff();

  const student = await prisma.student.findUnique({
    where: { id: params.id },
    include: {
      user: true,
      profile: true,
      watDetail: true,
      academyDetail: true,
    },
  });

  if (!student) {
    notFound();
  }

  const p = student.profile;
  const wat = student.watDetail;
  const prefs = (p?.preferences as Record<string, any>) || {};
  const workExp = Array.isArray(p?.workExperience)
    ? (p?.workExperience as any[])
    : [];
  const languages = Array.isArray(prefs.languages)
    ? (prefs.languages as Array<{ language?: string; level?: string }>)
    : [
        { language: "English", level: wat?.englishLevel || "Intermediate" },
        { language: "Turkish", level: "Native" },
      ];

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 print:p-0 print:bg-white text-slate-800">
      {/* Screen-only Toolbar */}
      <div className="max-w-4xl mx-auto mb-5 flex items-center justify-between print:hidden">
        <Link
          href={`/students/${student.id}`}
          className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors shadow-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Öğrenci Profiline Dön
        </Link>

        <PrintButton label="Yazdır / PDF Olarak Kaydet" />
      </div>

      {/* A4 Printable SWT Application Form / Resume */}
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-xl print:shadow-none print:rounded-none border border-slate-200 print:border-none p-8 print:p-6 space-y-5 font-sans text-xs">
        {/* Header Band matching SWT_Student_Application_Form */}
        <div className="flex items-start justify-between gap-6 border-b-2 border-[#0f172a] pb-5">
          <div className="space-y-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/advice-logo.svg"
              alt="Advice Yurtdışı Eğitim"
              className="h-9 w-auto object-contain mb-2"
            />
            <p className="text-[10px] font-mono font-bold tracking-widest text-[#1e3a8a] uppercase">
              WORK &amp; TRAVEL USA · {student.termYear} SEASON
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0f172a]">
              STUDENT APPLICATION FORM &amp; RESUME
            </h1>
            <p className="text-[11px] text-slate-500">
              Applicant: <strong className="text-slate-900">{student.user.fullName}</strong> · Ref: ADV-{student.id.slice(0, 8).toUpperCase()}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="h-28 w-24 rounded-xl border-2 border-slate-300 bg-slate-50 overflow-hidden flex items-center justify-center">
              {student.user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={student.user.avatarUrl}
                  alt={student.user.fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-center text-slate-400 p-2">
                  <User className="h-8 w-8 mx-auto mb-1" />
                  <span className="text-[9px] font-bold uppercase block">PHOTO</span>
                </div>
              )}
            </div>
            <span className="text-[10px] font-mono text-slate-500">
              Date: {formatDate(new Date())}
            </span>
          </div>
        </div>

        {/* CONTACT */}
        <Section title="CONTACT">
          <div className="grid grid-cols-2 gap-2">
            <Cell label="FULL NAME" value={student.user.fullName} />
            <Cell label="MOBILE PHONE" value={student.user.phone} />
            <Cell label="E-MAIL" value={student.user.email} />
            <Cell label="WHATSAPP / SKYPE ID" value={prefs.whatsappSkypeId || student.user.phone} />
          </div>
        </Section>

        {/* PERSONAL INFORMATION */}
        <Section title="PERSONAL INFORMATION">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <Cell label="GENDER" value={p?.gender} />
            <Cell
              label="DATE OF BIRTH"
              value={p?.dateOfBirth ? formatDate(p.dateOfBirth) : null}
            />
            <Cell label="NATIONALITY" value={p?.nationality || "Turkish"} />
            <Cell label="PLACE OF BIRTH" value={p?.placeOfBirth} />
            <Cell label="CITY" value={p?.city} />
            <Cell label="COUNTRY" value={p?.country || "Turkey"} />
            <Cell label="DISTRICT" value={p?.district} />
            <Cell label="ZIP CODE" value={p?.postalCode} />
            <Cell
              label="DO YOU SMOKE?"
              value={wat?.smokes === true ? "Yes" : wat?.smokes === false ? "No" : "—"}
            />
            <Cell
              label="CAN YOU SWIM?"
              value={wat?.canSwim === true ? "Yes" : wat?.canSwim === false ? "No" : "—"}
            />
            <Cell
              label="DRIVER'S LICENCE?"
              value={wat?.hasDriversLicense === true ? "Yes" : wat?.hasDriversLicense === false ? "No" : "—"}
            />
            <div className="col-span-2 sm:col-span-3">
              <Cell label="FULL ADDRESS" value={p?.addressLine1} />
            </div>
          </div>
        </Section>

        {/* PROGRAM INFORMATION */}
        <Section title="PROGRAM INFORMATION">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <Cell
              label="AVAILABLE FROM"
              value={wat?.jobStartDate ? formatDate(wat.jobStartDate) : null}
            />
            <Cell
              label="AVAILABLE UNTIL"
              value={wat?.jobEndDate ? formatDate(wat.jobEndDate) : null}
            />
            <Cell label="LENGTH OF STAY" value={prefs.lengthOfStay} />
            <Cell label="DESIRED POSITION" value={wat?.jobTitle || prefs.desiredPosition} />
            <Cell label="DESIRED LOCATION" value={wat?.employerState || prefs.desiredLocation} />
            <Cell
              label="PREVIOUS US / WAT EXPERIENCE"
              value={
                wat?.visitedUsBefore
                  ? wat.previousUsEmployer || "Yes"
                  : "No"
              }
            />
          </div>
        </Section>

        {/* WORK EXPERIENCE */}
        <Section title="WORK EXPERIENCE">
          {workExp.length > 0 ? (
            <div className="space-y-2">
              {workExp.slice(0, 3).map((exp: any, i: number) => (
                <div
                  key={i}
                  className="rounded-lg border border-slate-200 p-3 grid grid-cols-2 sm:grid-cols-3 gap-2"
                >
                  <Cell label={`EXPERIENCE ${i + 1} · COMPANY NAME`} value={exp.companyName || exp.company} />
                  <Cell label="CITY / COUNTRY" value={exp.cityCountry} />
                  <Cell label="JOB TITLE" value={exp.jobTitle || exp.role} />
                  <Cell label="EMPLOYER / SUPERVISOR" value={exp.supervisor} />
                  <Cell label="START DATE" value={exp.startDate} />
                  <Cell label="END DATE" value={exp.endDate} />
                  {exp.duties && (
                    <div className="col-span-2 sm:col-span-3">
                      <Cell label="DUTIES" value={exp.duties} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-slate-400 italic px-1">
              No prior work experience entered yet.
            </p>
          )}
        </Section>

        {/* EDUCATION */}
        <Section title="EDUCATION">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <Cell label="UNIVERSITY" value={p?.universityName} />
            <Cell label="FACULTY / MAJOR" value={p?.fieldOfStudy} />
            <Cell label="YEAR OF STUDY" value={prefs.yearOfStudy} />
            <Cell
              label="GPA"
              value={p?.universityGpa ? `${p.universityGpa.toString()} / 4.00` : null}
            />
            <Cell label="EXPECTED GRADUATION" value={prefs.expectedGraduation} />
            <Cell label="UNIVERSITY HOLIDAY START" value={prefs.holidayStart} />
            <Cell label="UNIVERSITY HOLIDAY END" value={prefs.holidayEnd} />
          </div>
        </Section>

        {/* LANGUAGES & COMPUTER SKILLS */}
        <Section title="LANGUAGES & COMPUTER SKILLS">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[0, 1, 2].map((idx) => {
              const lang = languages[idx];
              return (
                <Cell
                  key={idx}
                  label={`LANGUAGE ${idx + 1}`}
                  value={
                    lang?.language
                      ? `${lang.language}${lang.level ? ` (${lang.level})` : ""}`
                      : null
                  }
                />
              );
            })}
            <div className="col-span-2 sm:col-span-3">
              <Cell label="COMPUTER SKILLS" value={prefs.computerSkills || "MS Office, POS Systems"} />
            </div>
          </div>
        </Section>

        {/* ABOUT YOU */}
        <Section title="ABOUT YOU">
          <div className="space-y-2">
            <Cell label="PERSONALITY & CHARACTERISTICS" value={prefs.personality} />
            <Cell label="HOBBIES & INTERESTS" value={prefs.hobbies} />
            <Cell label="WHY SHOULD A US EMPLOYER HIRE YOU?" value={prefs.whyHireMe} />
          </div>
        </Section>

        {/* Footer */}
        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>Advice Yurtdışı Eğitim &amp; Danışmanlık · Istanbul, Turkey</span>
          <span>info@adviceyed.com · adviceyed.com</span>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h2 className="bg-[#0f172a] text-white px-3 py-1.5 rounded-md text-[11px] font-bold tracking-wider uppercase">
        {title}
      </h2>
      {children}
    </div>
  );
}

function Cell({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded border border-slate-200 bg-slate-50/60 px-2.5 py-1.5">
      <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <span className="mt-0.5 block font-semibold text-slate-900 whitespace-pre-wrap">
        {value || "—"}
      </span>
    </div>
  );
}
