// components/portal/cv/StudentCvBuilder.tsx
"use client";

import { useState, useTransition } from "react";
import {
  FileSpreadsheet,
  Printer,
  Save,
  CheckCircle2,
  AlertCircle,
  Upload,
  User,
  Eye,
  Edit3,
  Info,
} from "lucide-react";
import {
  saveStudentCvForm,
  type StudentCvPayload,
  type CvWorkExperienceItem,
  type CvLanguageItem,
} from "@/actions/portal/cv";
import { toEnglishAscii, toEnglishUpper } from "@/lib/utils/text";

interface Props {
  studentId: string;
  fullName: string;
  email: string;
  termYear: number;
  initialData: StudentCvPayload;
  defaultPreview?: boolean;
}

const EMPTY_EXP: CvWorkExperienceItem = {
  companyName: "",
  cityCountry: "",
  jobTitle: "",
  supervisor: "",
  startDate: "",
  endDate: "",
  duties: "",
};

function padExperiences(list: CvWorkExperienceItem[]): CvWorkExperienceItem[] {
  const out = [...list.slice(0, 3)];
  while (out.length < 3) out.push({ ...EMPTY_EXP });
  return out;
}

function padLanguages(list: CvLanguageItem[]): CvLanguageItem[] {
  const out = [...list.slice(0, 3)];
  if (out.length === 0) out.push({ language: "ENGLISH", level: "INTERMEDIATE" });
  if (out.length === 1) out.push({ language: "TURKISH", level: "NATIVE" });
  while (out.length < 3) out.push({ language: "", level: "" });
  return out;
}

export function StudentCvBuilder({
  studentId,
  fullName,
  email,
  termYear,
  initialData,
  defaultPreview = false,
}: Props) {
  const [mode, setMode] = useState<"EDIT" | "PREVIEW">(
    defaultPreview ? "PREVIEW" : "EDIT",
  );
  const [form, setForm] = useState<StudentCvPayload>({
    ...initialData,
    workExperiences: padExperiences(initialData.workExperiences || []),
    languages: padLanguages(initialData.languages || []),
  });

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  function setUpper<K extends keyof StudentCvPayload>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: toEnglishUpper(value) }));
  }

  function setAscii<K extends keyof StudentCvPayload>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: toEnglishAscii(value) }));
  }

  function updateExp(
    idx: number,
    field: keyof CvWorkExperienceItem,
    value: string,
  ) {
    setForm((prev) => {
      const next = [...prev.workExperiences];
      next[idx] = {
        ...next[idx],
        [field]:
          field === "duties"
            ? toEnglishAscii(value)
            : field === "startDate" || field === "endDate"
            ? value
            : toEnglishUpper(value),
      };
      return { ...prev, workExperiences: next };
    });
  }

  function updateLang(idx: number, field: keyof CvLanguageItem, value: string) {
    setForm((prev) => {
      const next = [...prev.languages];
      next[idx] = { ...next[idx], [field]: toEnglishUpper(value) };
      return { ...prev, languages: next };
    });
  }

  async function handlePhotoUpload(file: File) {
    setUploadingPhoto(true);
    setStatusMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("studentId", studentId);
      fd.append("type", "PHOTO");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Fotoğraf yüklenemedi.");
      }
      setForm((prev) => ({ ...prev, avatarUrl: json.fileUrl }));
      setStatusMsg({
        type: "success",
        text: "Fotoğraf yüklendi. Formu kaydettiğinizde CV'nize işlenecektir.",
      });
    } catch (err: any) {
      setStatusMsg({
        type: "error",
        text: err.message || "Fotoğraf yüklenirken hata oluştu.",
      });
    } finally {
      setUploadingPhoto(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    startTransition(async () => {
      const res = await saveStudentCvForm(studentId, form);
      if (res.success) {
        setStatusMsg({
          type: "success",
          text: "İngilizce CV bilgileriniz kaydedildi ve Zorunlu Belgeler alanındaki CV kaydınız güncellendi!",
        });
      } else {
        setStatusMsg({
          type: "error",
          text: res.error || "CV kaydedilirken hata oluştu.",
        });
      }
    });
  }

  const todayFormatted = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="space-y-5">
      {/* Top Toolbar (Hidden on Print) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs print:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">
              Work &amp; Travel İngilizce CV / Başvuru Formu
            </h1>
            <p className="text-xs text-slate-500">
              Lütfen tüm alanları İngilizce olarak doldurunuz. İş deneyiminiz 3&apos;ten azsa boş bırakabilirsiniz.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode(mode === "EDIT" ? "PREVIEW" : "EDIT")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            {mode === "EDIT" ? (
              <>
                <Eye className="h-4 w-4 text-blue-600" />
                CV Önizle &amp; PDF İndir
              </>
            ) : (
              <>
                <Edit3 className="h-4 w-4 text-blue-600" />
                Formu Düzenle
              </>
            )}
          </button>

          {mode === "PREVIEW" && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f172a] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e3a8a]"
            >
              <Printer className="h-4 w-4 text-sky-400" />
              Yazdır / PDF Kaydet
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold print:hidden ${
            statusMsg.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {statusMsg.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {mode === "PREVIEW" ? (
        /* PRINTABLE PREVIEW VIEW MATCHING SWT APPLICATION FORM */
        <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-md print:shadow-none print:rounded-none border border-slate-200 print:border-none p-8 print:p-5 space-y-5 font-sans text-xs">
          <div className="flex items-start justify-between gap-6 border-b-2 border-[#0f172a] pb-4">
            <div className="space-y-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/advice-logo.svg"
                alt="Advice Yurtdışı Eğitim"
                className="h-9 w-auto object-contain mb-1.5"
              />
              <p className="text-[10px] font-mono font-bold tracking-widest text-[#1e3a8a] uppercase">
                WORK &amp; TRAVEL USA · {termYear} SEASON
              </p>
              <h2 className="text-xl font-extrabold tracking-tight text-[#0f172a]">
                WORK &amp; TRAVEL — STUDENT APPLICATION FORM
              </h2>
              <p className="text-[11px] text-slate-500">
                Date: <strong className="text-slate-800">{todayFormatted}</strong>
              </p>
            </div>

            <div className="h-28 w-24 rounded-xl border-2 border-slate-300 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
              {form.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.avatarUrl}
                  alt={fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-center text-slate-400 p-2">
                  <User className="h-7 w-7 mx-auto mb-1" />
                  <span className="text-[9px] font-bold uppercase block">PHOTO</span>
                </div>
              )}
            </div>
          </div>

          <PreviewSection title="CONTACT">
            <div className="grid grid-cols-2 gap-2">
              <PreviewCell label="FULL NAME" value={toEnglishUpper(fullName)} />
              <PreviewCell label="MOBILE PHONE" value={form.phone} />
              <PreviewCell label="E-MAIL" value={email} />
              <PreviewCell label="WHATSAPP / SKYPE ID" value={form.whatsappSkypeId} />
            </div>
          </PreviewSection>

          <PreviewSection title="PERSONAL INFORMATION">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <PreviewCell label="GENDER" value={form.gender} />
              <PreviewCell label="DATE OF BIRTH" value={form.dateOfBirth} />
              <PreviewCell label="NATIONALITY" value={form.nationality} />
              <PreviewCell label="PLACE OF BIRTH" value={form.placeOfBirth} />
              <PreviewCell label="CITY" value={form.city} />
              <PreviewCell label="COUNTRY" value={form.country} />
              <PreviewCell label="DISTRICT" value={form.district} />
              <PreviewCell label="ZIP CODE" value={form.postalCode} />
              <PreviewCell label="DO YOU SMOKE?" value={form.smokes} />
              <PreviewCell label="CAN YOU SWIM?" value={form.canSwim} />
              <PreviewCell label="DRIVER'S LICENCE?" value={form.hasDriversLicense} />
              <div className="col-span-2 sm:col-span-3">
                <PreviewCell label="FULL ADDRESS" value={form.addressLine1} />
              </div>
            </div>
          </PreviewSection>

          <PreviewSection title="PROGRAM INFORMATION">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <PreviewCell label="AVAILABLE FROM" value={form.availableFrom} />
              <PreviewCell label="AVAILABLE UNTIL" value={form.availableUntil} />
              <PreviewCell label="LENGTH OF STAY" value={form.lengthOfStay} />
              <PreviewCell label="DESIRED POSITION" value={form.desiredPosition} />
              <PreviewCell label="DESIRED LOCATION" value={form.desiredLocation} />
            </div>
          </PreviewSection>

          <PreviewSection title="WORK EXPERIENCE">
            {form.workExperiences.some((e) => e.companyName || e.jobTitle) ? (
              <div className="space-y-2">
                {form.workExperiences.map((exp, idx) =>
                  exp.companyName || exp.jobTitle || exp.duties ? (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 p-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2"
                    >
                      <PreviewCell
                        label={`EXPERIENCE ${idx + 1} · COMPANY NAME`}
                        value={exp.companyName}
                      />
                      <PreviewCell label="CITY / COUNTRY" value={exp.cityCountry} />
                      <PreviewCell label="JOB TITLE" value={exp.jobTitle} />
                      <PreviewCell label="EMPLOYER / SUPERVISOR" value={exp.supervisor} />
                      <PreviewCell label="START DATE" value={exp.startDate} />
                      <PreviewCell label="END DATE" value={exp.endDate} />
                      <div className="col-span-2 sm:col-span-3">
                        <PreviewCell label="DUTIES" value={exp.duties} />
                      </div>
                    </div>
                  ) : null,
                )}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 italic">No prior work experience entered.</p>
            )}
          </PreviewSection>

          <PreviewSection title="EDUCATION">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <PreviewCell label="UNIVERSITY" value={form.universityName} />
              <PreviewCell label="FACULTY / MAJOR" value={form.fieldOfStudy} />
              <PreviewCell label="YEAR OF STUDY" value={form.yearOfStudy} />
              <PreviewCell label="GPA" value={form.universityGpa} />
              <PreviewCell label="EXPECTED GRADUATION" value={form.expectedGraduation} />
              <PreviewCell label="UNIVERSITY HOLIDAY START" value={form.holidayStart} />
              <PreviewCell label="UNIVERSITY HOLIDAY END" value={form.holidayEnd} />
            </div>
          </PreviewSection>

          <PreviewSection title="LANGUAGES & COMPUTER SKILLS">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {form.languages.map((l, i) => (
                <PreviewCell
                  key={i}
                  label={`LANGUAGE ${i + 1}`}
                  value={l.language ? `${l.language}${l.level ? ` (${l.level})` : ""}` : "—"}
                />
              ))}
              <div className="col-span-2 sm:col-span-3">
                <PreviewCell label="COMPUTER SKILLS" value={form.computerSkills} />
              </div>
            </div>
          </PreviewSection>

          <PreviewSection title="ABOUT YOU">
            <div className="space-y-2">
              <PreviewCell label="PERSONALITY & CHARACTERISTICS" value={form.personality} />
              <PreviewCell label="HOBBIES & INTERESTS" value={form.hobbies} />
              <PreviewCell label="WHY SHOULD A US EMPLOYER HIRE YOU?" value={form.whyHireMe} />
            </div>
          </PreviewSection>
        </div>
      ) : (
        /* EDITABLE FORM MATCHING ALL SECTIONS OF SWT APPLICATION FORM */
        <form onSubmit={handleSubmit} className="space-y-6 text-xs">
          <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
            <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
            <p>
              <strong>İngilizce Karakter Formatı:</strong> Tüm alanlar ABD işveren ve sponsor standartları gereği otomatik olarak İngilizce karakterlere dönüştürülür. Lütfen cevaplarınızı İngilizce yazınız.
            </p>
          </div>

          {/* Photo & Contact */}
          <FormSection title="1. PHOTO & CONTACT">
            <div className="flex flex-col sm:flex-row gap-5 items-start">
              <div className="flex flex-col items-center gap-2 shrink-0">
                <div className="h-28 w-24 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 overflow-hidden flex items-center justify-center">
                  {form.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.avatarUrl}
                      alt={fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-8 w-8 text-slate-300" />
                  )}
                </div>
                <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1e3a8a]">
                  <Upload className="h-3 w-3 text-sky-400" />
                  <span>{uploadingPhoto ? "Yükleniyor…" : "Fotoğraf Yükle"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handlePhotoUpload(f);
                    }}
                  />
                </label>
              </div>

              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">FULL NAME</label>
                  <input
                    type="text"
                    value={toEnglishUpper(fullName)}
                    disabled
                    className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-slate-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">MOBILE PHONE *</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+90 532 000 00 00"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">E-MAIL</label>
                  <input
                    type="email"
                    value={email}
                    disabled
                    className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-slate-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    WHATSAPP / SKYPE ID
                  </label>
                  <input
                    type="text"
                    value={form.whatsappSkypeId}
                    onChange={(e) => setAscii("whatsappSkypeId", e.target.value)}
                    placeholder="+90 532 ... / live:username"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>
            </div>
          </FormSection>

          {/* Personal Information */}
          <FormSection title="2. PERSONAL INFORMATION">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="mb-1 block font-bold text-slate-700">GENDER</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                >
                  <option value="">Select</option>
                  <option value="FEMALE">FEMALE</option>
                  <option value="MALE">MALE</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">DATE OF BIRTH</label>
                <input
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">NATIONALITY</label>
                <input
                  type="text"
                  value={form.nationality}
                  onChange={(e) => setUpper("nationality", e.target.value)}
                  placeholder="TURKISH"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">PLACE OF BIRTH</label>
                <input
                  type="text"
                  value={form.placeOfBirth}
                  onChange={(e) => setUpper("placeOfBirth", e.target.value)}
                  placeholder="ISTANBUL"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">CITY</label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setUpper("city", e.target.value)}
                  placeholder="ISTANBUL"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">COUNTRY</label>
                <input
                  type="text"
                  value={form.country}
                  onChange={(e) => setUpper("country", e.target.value)}
                  placeholder="TURKEY"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">DISTRICT</label>
                <input
                  type="text"
                  value={form.district}
                  onChange={(e) => setUpper("district", e.target.value)}
                  placeholder="KADIKOY"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">ZIP CODE</label>
                <input
                  type="text"
                  value={form.postalCode}
                  onChange={(e) => setUpper("postalCode", e.target.value)}
                  placeholder="34710"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block font-bold text-slate-700">FULL ADDRESS</label>
                <input
                  type="text"
                  value={form.addressLine1}
                  onChange={(e) => setUpper("addressLine1", e.target.value)}
                  placeholder="CAFERAGA MAH. MODA CAD. NO:12"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">DO YOU SMOKE?</label>
                <select
                  value={form.smokes}
                  onChange={(e) => setForm({ ...form, smokes: e.target.value as any })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                >
                  <option value="">Select</option>
                  <option value="NO">No</option>
                  <option value="YES">Yes</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">CAN YOU SWIM?</label>
                <select
                  value={form.canSwim}
                  onChange={(e) => setForm({ ...form, canSwim: e.target.value as any })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                >
                  <option value="">Select</option>
                  <option value="YES">Yes</option>
                  <option value="NO">No</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">DRIVER&apos;S LICENCE?</label>
                <select
                  value={form.hasDriversLicense}
                  onChange={(e) =>
                    setForm({ ...form, hasDriversLicense: e.target.value as any })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                >
                  <option value="">Select</option>
                  <option value="YES">Yes</option>
                  <option value="NO">No</option>
                </select>
              </div>
            </div>
          </FormSection>

          {/* Program Information */}
          <FormSection title="3. PROGRAM INFORMATION">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="mb-1 block font-bold text-slate-700">AVAILABLE FROM</label>
                <input
                  type="date"
                  value={form.availableFrom}
                  onChange={(e) => setForm({ ...form, availableFrom: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">AVAILABLE UNTIL</label>
                <input
                  type="date"
                  value={form.availableUntil}
                  onChange={(e) => setForm({ ...form, availableUntil: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  LENGTH OF STAY (e.g. 90 DAYS)
                </label>
                <input
                  type="text"
                  value={form.lengthOfStay}
                  onChange={(e) => setUpper("lengthOfStay", e.target.value)}
                  placeholder="90 DAYS"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-bold text-slate-700">DESIRED POSITION</label>
                <input
                  type="text"
                  value={form.desiredPosition}
                  onChange={(e) => setUpper("desiredPosition", e.target.value)}
                  placeholder="LIFEGUARD / HOSPITALITY / CASHIER / SERVER"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">DESIRED LOCATION</label>
                <input
                  type="text"
                  value={form.desiredLocation}
                  onChange={(e) => setUpper("desiredLocation", e.target.value)}
                  placeholder="EAST COAST / CALIFORNIA / ANY"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
            </div>
          </FormSection>

          {/* Work Experience 1-3 */}
          <FormSection title="4. WORK EXPERIENCE (Leave blank if fewer than 3 jobs)">
            <div className="space-y-4">
              {form.workExperiences.map((exp, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                >
                  <h4 className="text-xs font-extrabold uppercase text-[#1e3a8a]">
                    Experience {idx + 1}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="mb-1 block font-bold text-slate-700">COMPANY NAME</label>
                      <input
                        type="text"
                        value={exp.companyName}
                        onChange={(e) => updateExp(idx, "companyName", e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 uppercase"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-slate-700">CITY / COUNTRY</label>
                      <input
                        type="text"
                        value={exp.cityCountry}
                        onChange={(e) => updateExp(idx, "cityCountry", e.target.value)}
                        placeholder="ISTANBUL / TURKEY"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 uppercase"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-slate-700">JOB TITLE</label>
                      <input
                        type="text"
                        value={exp.jobTitle}
                        onChange={(e) => updateExp(idx, "jobTitle", e.target.value)}
                        placeholder="BARISTA / WAITER"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 uppercase"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-slate-700">
                        EMPLOYER / SUPERVISOR
                      </label>
                      <input
                        type="text"
                        value={exp.supervisor}
                        onChange={(e) => updateExp(idx, "supervisor", e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 uppercase"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-slate-700">START DATE</label>
                      <input
                        type="date"
                        value={exp.startDate}
                        onChange={(e) => updateExp(idx, "startDate", e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-slate-700">END DATE</label>
                      <input
                        type="date"
                        value={exp.endDate}
                        onChange={(e) => updateExp(idx, "endDate", e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block font-bold text-slate-700">
                        DUTIES (What did you do in this position? Write 3–5 short sentences in English)
                      </label>
                      <textarea
                        rows={2}
                        value={exp.duties}
                        onChange={(e) => updateExp(idx, "duties", e.target.value)}
                        placeholder="Welcomed customers, handled cash register and POS transactions, prepared orders..."
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </FormSection>

          {/* Education */}
          <FormSection title="5. EDUCATION">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="mb-1 block font-bold text-slate-700">UNIVERSITY</label>
                <input
                  type="text"
                  value={form.universityName}
                  onChange={(e) => setUpper("universityName", e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">FACULTY / MAJOR</label>
                <input
                  type="text"
                  value={form.fieldOfStudy}
                  onChange={(e) => setUpper("fieldOfStudy", e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">YEAR OF STUDY</label>
                <input
                  type="text"
                  value={form.yearOfStudy}
                  onChange={(e) => setUpper("yearOfStudy", e.target.value)}
                  placeholder="2ND YEAR / 3RD YEAR"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">GPA</label>
                <input
                  type="text"
                  value={form.universityGpa}
                  onChange={(e) => setForm({ ...form, universityGpa: e.target.value })}
                  placeholder="3.20"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  EXPECTED GRADUATION
                </label>
                <input
                  type="text"
                  value={form.expectedGraduation}
                  onChange={(e) => setUpper("expectedGraduation", e.target.value)}
                  placeholder="JUNE 2027"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  UNIVERSITY HOLIDAY START
                </label>
                <input
                  type="date"
                  value={form.holidayStart}
                  onChange={(e) => setForm({ ...form, holidayStart: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  UNIVERSITY HOLIDAY END
                </label>
                <input
                  type="date"
                  value={form.holidayEnd}
                  onChange={(e) => setForm({ ...form, holidayEnd: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>
          </FormSection>

          {/* Languages & Computer Skills */}
          <FormSection title="6. LANGUAGES & COMPUTER SKILLS">
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {form.languages.map((lang, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                  >
                    <label className="block font-bold text-slate-700">
                      LANGUAGE {idx + 1}
                    </label>
                    <input
                      type="text"
                      value={lang.language}
                      onChange={(e) => updateLang(idx, "language", e.target.value)}
                      placeholder={idx === 0 ? "ENGLISH" : idx === 1 ? "TURKISH" : "GERMAN"}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 uppercase"
                    />
                    <input
                      type="text"
                      value={lang.level}
                      onChange={(e) => updateLang(idx, "level", e.target.value)}
                      placeholder="INTERMEDIATE / UPPER-INTERMEDIATE / NATIVE"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 uppercase"
                    />
                  </div>
                ))}
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  COMPUTER SKILLS (e.g. Word, Excel, POS systems)
                </label>
                <input
                  type="text"
                  value={form.computerSkills}
                  onChange={(e) => setAscii("computerSkills", e.target.value)}
                  placeholder="MS Word, Excel, PowerPoint, POS Systems"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>
          </FormSection>

          {/* About You */}
          <FormSection title="7. ABOUT YOU">
            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  PERSONALITY &amp; CHARACTERISTICS (Skills, strengths, talents)
                </label>
                <textarea
                  rows={2}
                  value={form.personality}
                  onChange={(e) => setAscii("personality", e.target.value)}
                  placeholder="Friendly, punctual, strong communication skills, quick learner..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  HOBBIES &amp; INTERESTS
                </label>
                <textarea
                  rows={2}
                  value={form.hobbies}
                  onChange={(e) => setAscii("hobbies", e.target.value)}
                  placeholder="Swimming, photography, volleyball, traveling..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  WHY SHOULD A US EMPLOYER HIRE YOU? (What makes you a good employee?)
                </label>
                <textarea
                  rows={3}
                  value={form.whyHireMe}
                  onChange={(e) => setAscii("whyHireMe", e.target.value)}
                  placeholder="I am energetic, reliable, and eager to provide great customer service..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>
          </FormSection>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setMode("PREVIEW")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Eye className="h-4 w-4 text-blue-600" />
              CV Önizle
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f172a] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#1e3a8a] disabled:opacity-50"
            >
              <Save className="h-4 w-4 text-sky-400" />
              {isPending ? "Kaydediliyor…" : "CV Formunu Kaydet & Danışmana Gönder"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function FormSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      <h2 className="bg-[#0f172a] text-white px-3.5 py-2 rounded-lg text-xs font-bold tracking-wider uppercase">
        {title}
      </h2>
      {children}
    </div>
  );
}

function PreviewSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <h3 className="bg-[#0f172a] text-white px-3 py-1.5 rounded-md text-[11px] font-bold tracking-wider uppercase">
        {title}
      </h3>
      {children}
    </div>
  );
}

function PreviewCell({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded border border-slate-200 bg-slate-50/60 px-2.5 py-1.5">
      <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <span className="mt-0.5 block font-semibold text-slate-900 whitespace-pre-wrap">
        {value && value.trim() ? value : "—"}
      </span>
    </div>
  );
}
