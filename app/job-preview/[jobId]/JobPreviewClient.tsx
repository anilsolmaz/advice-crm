// app/job-preview/[jobId]/JobPreviewClient.tsx
"use client";

import { useState, useTransition } from "react";
import {
  Briefcase,
  Calendar,
  Home,
  DollarSign,
  Utensils,
  Bus,
  Shirt,
  Users,
  CheckCircle2,
  MapPin,
  Plane,
  Sparkles,
  Info,
  Building2,
  Send,
  AlertCircle,
} from "lucide-react";
import { submitPublicJobInterest } from "@/actions/crm/jobs";
import { formatDate } from "@/lib/utils/date";

interface Props {
  job: {
    id: string;
    sponsor: string;
    program: string;
    jobCategory: string;
    jobTitle: string;
    placementType: string;
    location: string;
    state: string | null;
    arrivalAirport: string | null;
    hourlyWage: string;
    avgWorkingHours: number;
    accommodationCost: string | null;
    accommodationDeposit: string | null;
    food: string | null;
    transportation: string | null;
    workApparel: string | null;
    position: string | null;
    genderPreference: string;
    jobStartDate: string;
    jobEndDate: string;
    earlyLeaveInfo: string | null;
    numPlacements: number;
    filledPlacements: number;
    bonus: string | null;
    additionalInfo: string | null;
    imageUrls: string[];
  };
}

export default function JobPreviewClient({ job }: Props) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const weeklyEstGross = (
    Number(job.hourlyWage || 0) * (job.avgWorkingHours || 0)
  ).toFixed(0);
  const remaining = Math.max(0, job.numPlacements - job.filledPlacements);

  function handleInterestSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await submitPublicJobInterest(job.id, {
        fullName,
        email,
        phone,
        note,
      });
      if (res.success) {
        setSubmitted(true);
      } else {
        setErrorMsg(res.error || "Başvurunuz iletilirken hata oluştu.");
      }
    });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Top Branding */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/advice-logo.svg"
              alt="Advice Yurtdışı Eğitim"
              className="h-9 w-auto object-contain"
            />
            <div className="h-6 w-px bg-slate-200" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 border border-brand-100 px-3 py-1 text-xs font-bold text-brand-700">
              Work &amp; Travel İş Fırsatı Tanıtımı
            </span>
          </div>
          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
            Kalan Kontenjan: {remaining} / {job.numPlacements}
          </span>
        </div>

        {/* Job Details Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                <Building2 className="h-3.5 w-3.5 text-slate-500" />
                {job.sponsor} Sponsorluğunda
              </span>
              <span className="inline-flex items-center rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 border border-brand-100">
                {job.jobCategory}
              </span>
              <span className="inline-flex items-center rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 border border-slate-200">
                {job.placementType}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {job.jobTitle}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-600">
              <span className="flex items-center gap-1.5 font-medium">
                <MapPin className="h-4 w-4 text-rose-500 shrink-0" />
                {job.location} {job.state ? `(${job.state})` : ""}
              </span>
              {job.arrivalAirport && (
                <span className="flex items-center gap-1.5 text-slate-500 border-l border-slate-200 pl-4">
                  <Plane className="h-4 w-4 text-sky-500 shrink-0" />
                  Varış Havalimanı: <strong className="text-slate-800 font-medium">{job.arrivalAirport}</strong>
                </span>
              )}
            </div>
          </div>

          {/* Image Gallery if available */}
          {job.imageUrls && job.imageUrls.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {job.imageUrls.map((url, idx) => (
                <div
                  key={idx}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 h-40"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`${job.jobTitle} ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Wage & Hours Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl border border-emerald-100 bg-gradient-to-br from-emerald-50/70 via-emerald-50/30 to-slate-50/50 p-4 sm:p-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                Saatlik Ücret
              </p>
              <p className="mt-1 text-2xl sm:text-3xl font-black text-emerald-700">
                ${job.hourlyWage}{" "}
                <span className="text-xs font-semibold text-emerald-600">/ saat</span>
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Haftalık Çalışma Saati
              </p>
              <p className="mt-1 text-xl sm:text-2xl font-bold text-slate-800">
                Ort. {job.avgWorkingHours}{" "}
                <span className="text-xs font-medium text-slate-500">saat / hafta</span>
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Tahmini Haftalık Brüt Gelir
              </p>
              <p className="mt-1 text-xl sm:text-2xl font-bold text-slate-800">
                ~${weeklyEstGross}{" "}
                <span className="text-xs font-medium text-slate-500">/ hafta</span>
              </p>
            </div>
          </div>

          {/* Detailed Job Parameters Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <DetailTile icon={Briefcase} label="Pozisyon" value={job.position || job.jobTitle} />
            <DetailTile
              icon={Calendar}
              label="Çalışma Tarihleri"
              value={`${formatDate(job.jobStartDate)} – ${formatDate(job.jobEndDate)}`}
            />
            <DetailTile
              icon={Home}
              label="Konaklama Ücreti"
              value={job.accommodationCost ? `$${job.accommodationCost} / hafta` : "İşveren Sağlamıyor"}
            />
            <DetailTile
              icon={DollarSign}
              label="Konaklama Depozitosu"
              value={job.accommodationDeposit ? `$${job.accommodationDeposit}` : "Depozito Yok"}
            />
            <DetailTile icon={Utensils} label="Yemek Olanakları" value={job.food || "Belirtilmedi"} />
            <DetailTile icon={Bus} label="Ulaşım Olanakları" value={job.transportation || "Belirtilmedi"} />
            <DetailTile icon={Shirt} label="İş Kıyafeti" value={job.workApparel || "Belirtilmedi"} />
            <DetailTile
              icon={Users}
              label="Cinsiyet & Erken Ayrılış"
              value={`${job.genderPreference} · ${job.earlyLeaveInfo || "Standart"}`}
            />
          </div>

          {(job.bonus || job.additionalInfo) && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs">
              {job.bonus && (
                <div className="flex items-start gap-2 text-emerald-800 font-medium">
                  <Sparkles className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-bold text-emerald-900">Sezon Sonu Bonusu:</strong>{" "}
                    {job.bonus}
                  </span>
                </div>
              )}
              {job.additionalInfo && (
                <div className="flex items-start gap-2 text-slate-700">
                  <Info className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{job.additionalInfo}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Public Interest Form (No quota mutation) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Bu İşle İlgileniyorum / Bilgi Almak İstiyorum
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Henüz ADVICE kaydınız yoksa iletişim bilgilerinizi bırakın; danışmanlarımız bu iş ve Work &amp; Travel süreci için sizi arasın.
            </p>
          </div>

          {submitted ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 flex items-start gap-3 text-emerald-900 text-xs">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-sm">İlgi Bildiriminiz Alındı!</p>
                <p>
                  Bilgileriniz ADVICE Yurtdışı Eğitim danışman ekibine iletildi. En kısa sürede sizinle iletişime geçilecektir.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleInterestSubmit} className="space-y-4 text-xs">
              {errorMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700 font-semibold">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Ad Soyad *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Adınız Soyadınız"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">E-posta *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ornek@email.com"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Telefon *</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0532 000 00 00"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Kısa Not (Üniversite, bölüm veya sormak istedikleriniz)
                </label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Örn: 2. sınıf öğrencisiyim, Haziran başı çıkış için bilgi almak istiyorum."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-6 py-2.5 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                >
                  <Send className="h-4 w-4 text-sky-400" />
                  {isPending ? "Gönderiliyor…" : "Bilgi Talep Et"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailTile({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 mb-1">
        <Icon className="h-3.5 w-3.5 text-slate-400" />
        {label}
      </div>
      <p className="text-xs sm:text-sm font-bold text-slate-900">{value}</p>
    </div>
  );
}
