// components/crm/students/wat/WatVisaTab.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Stamp, Save, CheckCircle2, Calendar, MapPin, Users } from "lucide-react";
import { updateWatVisaDetails } from "@/actions/crm/students";
import { formatDateTime } from "@/lib/utils/date";

function toDateInput(d: any) {
  if (!d) return "";
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export const WAT_VISA_STATUS_OPTIONS = [
  { value: "WAITING_APPOINTMENT", label: "Randevu bekleniyor" },
  { value: "APPOINTMENT_SCHEDULED", label: "Randevu alındı" },
  { value: "VISA_APPROVED", label: "Vize onaylandı" },
  { value: "VISA_DENIED", label: "Vize reddedildi" },
  { value: "ADMIN_PROCESSING", label: "İdari işlem (221g)" },
] as const;

export function WatVisaTab({ student }: { student: any }) {
  const router = useRouter();
  const wat = student.watDetail || {};
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);

  const [visaStatus, setVisaStatus] = useState<string>(
    wat.visaStatus || (wat.visaApproved ? "VISA_APPROVED" : "WAITING_APPOINTMENT"),
  );
  const [interview1, setInterview1] = useState(toDateInput(wat.visaInterviewDate));
  const [interview2, setInterview2] = useState(toDateInput(wat.secondVisaInterviewDate));
  const [interview3, setInterview3] = useState(toDateInput(wat.thirdVisaInterviewDate));
  const [isGroupInterview, setIsGroupInterview] = useState<boolean>(
    Boolean(wat.isGroupInterview),
  );
  const [visaCity, setVisaCity] = useState<string>(wat.visaCity || "İstanbul");

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    startTransition(async () => {
      const res = await updateWatVisaDetails(student.id, {
        visaStatus,
        visaInterviewDate: interview1 || null,
        secondVisaInterviewDate: interview2 || null,
        thirdVisaInterviewDate: interview3 || null,
        isGroupInterview,
        visaCity: visaCity || null,
      });
      if (res.success) {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
        router.refresh();
      }
    });
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden"
    >
      {/* Header matching CIEE Visa Details */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
            <Stamp className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-brand-900">
              Vize Detayları (J-1 Mülakat &amp; Durum)
            </h3>
            <p className="text-xs text-slate-500">
              Vize onaylandığında veya mülakat tarihi girildiğinde öğrencinin aşaması otomatik güncellenir.
            </p>
          </div>
        </div>

        {saved && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Kaydedildi
          </span>
        )}
      </div>

      <div className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left Column */}
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Vize Durumu <span className="text-rose-500">*</span>
              </label>
              <select
                value={visaStatus}
                onChange={(e) => setVisaStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-brand-700 focus:outline-none"
              >
                {WAT_VISA_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                Vize Randevu Şehri (Konsolosluk)
              </label>
              <div className="flex gap-2">
                {["İstanbul", "Ankara"].map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setVisaCity(city)}
                    className={`flex-1 rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                      visaCity === city
                        ? "border-brand-700 bg-brand-700 text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isGroupInterview}
                onChange={(e) => setIsGroupInterview(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-700"
              />
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Users className="h-4 w-4 text-brand-600" />
                Grup Mülakatı (Group Interview)
              </div>
            </label>
          </div>

          {/* Right Column: 1st, 2nd, 3rd Interview Dates */}
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Calendar className="h-3.5 w-3.5 text-brand-600" />
                Vize Mülakat Tarihi (1. Randevu)
              </label>
              <input
                type="date"
                value={interview1}
                onChange={(e) => setInterview1(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                2. Vize Mülakat Tarihi (Varsa)
              </label>
              <input
                type="date"
                value={interview2}
                onChange={(e) => setInterview2(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                3. Vize Mülakat Tarihi (Varsa)
              </label>
              <input
                type="date"
                value={interview3}
                onChange={(e) => setInterview3(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-700 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Last Modified Metadata & Save */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <p className="text-xs font-semibold text-slate-600">
            {wat.visaLastModifiedBy ? (
              <>
                Son düzenleyen:{" "}
                <span className="font-bold text-slate-900">
                  {wat.visaLastModifiedBy}
                </span>
                {wat.visaLastModifiedAt && (
                  <span className="text-slate-500">
                    , {formatDateTime(wat.visaLastModifiedAt)}
                  </span>
                )}
              </>
            ) : (
              <span className="text-slate-400">
                Henüz vize detayı güncellenmedi.
              </span>
            )}
          </p>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50 transition-colors shadow-sm"
          >
            <Save className="h-4 w-4 text-sky-400" />
            {isPending ? "Kaydediliyor…" : "Vize Detaylarını Kaydet"}
          </button>
        </div>
      </div>
    </form>
  );
}
