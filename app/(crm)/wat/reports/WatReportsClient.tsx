// app/(crm)/wat/reports/WatReportsClient.tsx
"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  BarChart3,
  Download,
  Filter,
  RotateCcw,
  Users,
  Briefcase,
  Stamp,
  AlertTriangle,
  ArrowRightCircle,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface WatReportStudent {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  termYear: number;
  isActive: boolean;
  isDeferred: boolean;
  advisorName: string;
  gender: string;
  age: number | null;
  smokes: boolean | null;
  canSwim: boolean | null;
  universityName: string;
  yearOfStudy: string;
  gpa: number | null;
  fieldOfStudy: string;
  hasStudentCert: boolean;
  englishLevel: string;
  visitedUsBefore: boolean | null;
  previousVisaRefusal: boolean | null;
  sponsorName: string;
  employerName: string;
  jobTitle: string;
  employerState: string;
  jobStartDate: string;
  jobEndDate: string;
  visaCity: string;
  visaStatus: string;
  visaInterviewDate: string;
  isGroupInterview: boolean;
}

type PresetKey =
  | "ALL"
  | "PLACED"
  | "UNPLACED"
  | "VISA_APPROVED"
  | "VISA_DENIED"
  | "DEFERRED";

const VISA_LABELS: Record<string, string> = {
  WAITING_APPOINTMENT: "Randevu Bekliyor",
  APPOINTMENT_SCHEDULED: "Randevu Alındı",
  VISA_APPROVED: "Vize Onaylandı",
  VISA_DENIED: "Vize Reddedildi",
  ADMIN_PROCESSING: "İdari İşlem (221g)",
};

export function WatReportsClient({
  students,
}: {
  students: WatReportStudent[];
}) {
  const [preset, setPreset] = useState<PresetKey>("ALL");
  const [season, setSeason] = useState("ALL");
  const [gender, setGender] = useState("ALL");
  const [minAge, setMinAge] = useState("");
  const [maxAge, setMaxAge] = useState("");
  const [smokes, setSmokes] = useState("ALL");
  const [canSwim, setCanSwim] = useState("ALL");
  const [university, setUniversity] = useState("");
  const [fieldOfStudy, setFieldOfStudy] = useState("");
  const [yearOfStudy, setYearOfStudy] = useState("ALL");
  const [minGpa, setMinGpa] = useState("");
  const [hasStudentCert, setHasStudentCert] = useState("ALL");
  const [englishLevel, setEnglishLevel] = useState("ALL");
  const [visitedUsBefore, setVisitedUsBefore] = useState("ALL");
  const [previousVisaRefusal, setPreviousVisaRefusal] = useState("ALL");
  const [employer, setEmployer] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [visaCity, setVisaCity] = useState("ALL");
  const [visaStatus, setVisaStatus] = useState("ALL");
  const [advisor, setAdvisor] = useState("ALL");
  const [exporting, setExporting] = useState(false);

  const uniqueSeasons = Array.from(new Set(students.map((s) => s.termYear))).sort(
    (a, b) => b - a,
  );
  const uniqueAdvisors = Array.from(
    new Set(students.map((s) => s.advisorName).filter(Boolean)),
  ).sort();

  const filtered = useMemo(() => {
    return students.filter((s) => {
      if (preset === "PLACED" && !s.employerName) return false;
      if (preset === "UNPLACED" && !!s.employerName) return false;
      if (preset === "VISA_APPROVED" && s.visaStatus !== "VISA_APPROVED") return false;
      if (preset === "VISA_DENIED" && s.visaStatus !== "VISA_DENIED") return false;
      if (preset === "DEFERRED" && !s.isDeferred) return false;

      if (season !== "ALL" && String(s.termYear) !== season) return false;
      if (gender !== "ALL" && s.gender !== gender) return false;
      if (minAge && (s.age === null || s.age < Number(minAge))) return false;
      if (maxAge && (s.age === null || s.age > Number(maxAge))) return false;
      if (smokes === "YES" && s.smokes !== true) return false;
      if (smokes === "NO" && s.smokes !== false) return false;
      if (canSwim === "YES" && s.canSwim !== true) return false;
      if (canSwim === "NO" && s.canSwim !== false) return false;
      if (
        university &&
        !s.universityName.toLowerCase().includes(university.toLowerCase())
      ) {
        return false;
      }
      if (
        fieldOfStudy &&
        !s.fieldOfStudy.toLowerCase().includes(fieldOfStudy.toLowerCase())
      ) {
        return false;
      }
      if (yearOfStudy !== "ALL" && s.yearOfStudy !== yearOfStudy) return false;
      if (minGpa && (s.gpa === null || s.gpa < Number(minGpa))) return false;
      if (hasStudentCert === "YES" && !s.hasStudentCert) return false;
      if (hasStudentCert === "NO" && s.hasStudentCert) return false;
      if (englishLevel !== "ALL") {
        if (englishLevel === "B2_PLUS") {
          if (!["B2", "C1", "C2"].includes(s.englishLevel)) return false;
        } else if (s.englishLevel !== englishLevel) {
          return false;
        }
      }
      if (visitedUsBefore === "YES" && s.visitedUsBefore !== true) return false;
      if (visitedUsBefore === "NO" && s.visitedUsBefore !== false) return false;
      if (previousVisaRefusal === "YES" && s.previousVisaRefusal !== true) return false;
      if (previousVisaRefusal === "NO" && s.previousVisaRefusal !== false) return false;
      if (
        employer &&
        !s.employerName.toLowerCase().includes(employer.toLowerCase()) &&
        !s.jobTitle.toLowerCase().includes(employer.toLowerCase())
      ) {
        return false;
      }
      if (
        stateFilter &&
        !s.employerState.toLowerCase().includes(stateFilter.toLowerCase())
      ) {
        return false;
      }
      if (visaCity !== "ALL" && s.visaCity !== visaCity) return false;
      if (visaStatus !== "ALL" && s.visaStatus !== visaStatus) return false;
      if (advisor !== "ALL" && s.advisorName !== advisor) return false;
      return true;
    });
  }, [
    students,
    preset,
    season,
    gender,
    minAge,
    maxAge,
    smokes,
    canSwim,
    university,
    fieldOfStudy,
    yearOfStudy,
    minGpa,
    hasStudentCert,
    englishLevel,
    visitedUsBefore,
    previousVisaRefusal,
    employer,
    stateFilter,
    visaCity,
    visaStatus,
    advisor,
  ]);

  function resetAll() {
    setPreset("ALL");
    setSeason("ALL");
    setGender("ALL");
    setMinAge("");
    setMaxAge("");
    setSmokes("ALL");
    setCanSwim("ALL");
    setUniversity("");
    setFieldOfStudy("");
    setYearOfStudy("ALL");
    setMinGpa("");
    setHasStudentCert("ALL");
    setEnglishLevel("ALL");
    setVisitedUsBefore("ALL");
    setPreviousVisaRefusal("ALL");
    setEmployer("");
    setStateFilter("");
    setVisaCity("ALL");
    setVisaStatus("ALL");
    setAdvisor("ALL");
  }

  async function handleDownloadExcel() {
    setExporting(true);
    try {
      const res = await fetch("/api/wat/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Advice WAT Raporu (${filtered.length} Öğrenci)`,
          rows: filtered,
        }),
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Advice_WAT_Ogrenci_Listesi_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  const presetCounts = {
    ALL: students.length,
    PLACED: students.filter((s) => !!s.employerName).length,
    UNPLACED: students.filter((s) => !s.employerName).length,
    VISA_APPROVED: students.filter((s) => s.visaStatus === "VISA_APPROVED").length,
    VISA_DENIED: students.filter((s) => s.visaStatus === "VISA_DENIED").length,
    DEFERRED: students.filter((s) => s.isDeferred).length,
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-brand-900 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-brand-700" />
            Work &amp; Travel — Raporlama, Çoklu Filtreleme &amp; Excel
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Hazır listeleri veya birden fazla filtreyi birlikte kullanarak özel listeler oluşturun ve tek tıkla .xlsx Excel olarak indirin.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Filtreleri Sıfırla
          </button>
          <button
            type="button"
            disabled={exporting || filtered.length === 0}
            onClick={handleDownloadExcel}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 shadow-sm"
          >
            <Download className="h-4 w-4" />
            {exporting
              ? "Excel Hazırlanıyor…"
              : `Excel İndir (.xlsx) · ${filtered.length} Kayıt`}
          </button>
        </div>
      </div>

      {/* 7.1 Hazır Listeler */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { key: "ALL" as const, label: "Tüm Öğrenciler", icon: Users, color: "text-slate-700" },
          { key: "PLACED" as const, label: "İşe Girenler", icon: Briefcase, color: "text-emerald-700" },
          { key: "UNPLACED" as const, label: "İşi Olmayanlar", icon: Briefcase, color: "text-amber-700" },
          { key: "VISA_APPROVED" as const, label: "Vize Alanlar", icon: Stamp, color: "text-brand-700" },
          { key: "VISA_DENIED" as const, label: "Vize Reddi Alanlar", icon: AlertTriangle, color: "text-rose-700" },
          { key: "DEFERRED" as const, label: "Seneye Erteleyenler", icon: ArrowRightCircle, color: "text-purple-700" },
        ].map((item) => {
          const Icon = item.icon;
          const active = preset === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setPreset(item.key)}
              className={cn(
                "rounded-xl border p-3 text-left transition-all",
                active
                  ? "border-brand-700 bg-brand-50/70 ring-1 ring-brand-700/20 shadow-xs"
                  : "border-slate-200 bg-white hover:border-slate-300",
              )}
            >
              <div className="flex items-center justify-between">
                <Icon className={cn("h-4 w-4", item.color)} />
                <span className="text-lg font-extrabold text-slate-900">
                  {presetCounts[item.key]}
                </span>
              </div>
              <p className="mt-1 text-[11px] font-bold text-slate-700 truncate">
                {item.label}
              </p>
            </button>
          );
        })}
      </div>

      {/* 7.2 Birleşik Filtre Paneli */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
          <Filter className="h-3.5 w-3.5 text-brand-700" />
          Detaylı Birleşik Filtreler (Örn: Yüzme biliyor + İngilizce B2+ + İstanbul randevulu)
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
          <SelectFilter
            label="Sezon"
            value={season}
            onChange={setSeason}
            options={[
              ["ALL", "Tüm Sezonlar"],
              ...uniqueSeasons.map((y): [string, string] => [String(y), `${y} Sezonu`]),
            ]}
          />
          <SelectFilter
            label="Cinsiyet"
            value={gender}
            onChange={setGender}
            options={[
              ["ALL", "Tümü"],
              ["Kadın", "Kadın"],
              ["Erkek", "Erkek"],
            ]}
          />
          <SelectFilter
            label="Yüzme Biliyor mu?"
            value={canSwim}
            onChange={setCanSwim}
            options={[
              ["ALL", "Tümü"],
              ["YES", "Evet (Biliyor)"],
              ["NO", "Hayır"],
            ]}
          />
          <SelectFilter
            label="Sigara"
            value={smokes}
            onChange={setSmokes}
            options={[
              ["ALL", "Tümü"],
              ["NO", "Kullanmıyor"],
              ["YES", "Kullanıyor"],
            ]}
          />
          <SelectFilter
            label="İngilizce Seviyesi"
            value={englishLevel}
            onChange={setEnglishLevel}
            options={[
              ["ALL", "Tümü"],
              ["B2_PLUS", "B2 ve Üstü"],
              ["A2", "A2"],
              ["B1", "B1"],
              ["B2", "B2"],
              ["C1", "C1"],
              ["C2", "C2"],
            ]}
          />
          <SelectFilter
            label="Öğrenci Belgesi"
            value={hasStudentCert}
            onChange={setHasStudentCert}
            options={[
              ["ALL", "Tümü"],
              ["YES", "Yüklenmiş"],
              ["NO", "Eksik"],
            ]}
          />

          <TextFilter
            label="Üniversite"
            value={university}
            onChange={setUniversity}
            placeholder="İTÜ, ODTÜ, Ege..."
          />
          <TextFilter
            label="Bölüm (Fakülte)"
            value={fieldOfStudy}
            onChange={setFieldOfStudy}
            placeholder="Turizm, Gastronomi..."
          />
          <SelectFilter
            label="Sınıf"
            value={yearOfStudy}
            onChange={setYearOfStudy}
            options={[
              ["ALL", "Tümü"],
              ["Hazırlık", "Hazırlık"],
              ["1. Sınıf", "1. Sınıf"],
              ["2. Sınıf", "2. Sınıf"],
              ["3. Sınıf", "3. Sınıf"],
              ["4. Sınıf", "4. Sınıf"],
            ]}
          />
          <TextFilter
            label="Min. GPA"
            value={minGpa}
            onChange={setMinGpa}
            placeholder="2.50"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <TextFilter label="Min Yaş" value={minAge} onChange={setMinAge} placeholder="18" />
            <TextFilter label="Max Yaş" value={maxAge} onChange={setMaxAge} placeholder="25" />
          </div>
          <SelectFilter
            label="Danışman"
            value={advisor}
            onChange={setAdvisor}
            options={[
              ["ALL", "Tümü"],
              ...uniqueAdvisors.map((a): [string, string] => [a, a]),
            ]}
          />

          <TextFilter
            label="İş / İşveren"
            value={employer}
            onChange={setEmployer}
            placeholder="Lifeguard, Resort..."
          />
          <TextFilter
            label="Eyalet / Lokasyon"
            value={stateFilter}
            onChange={setStateFilter}
            placeholder="VA, FL, WI..."
          />
          <SelectFilter
            label="Randevu Şehri"
            value={visaCity}
            onChange={setVisaCity}
            options={[
              ["ALL", "Tümü"],
              ["İstanbul", "İstanbul"],
              ["Ankara", "Ankara"],
            ]}
          />
          <SelectFilter
            label="Vize Durumu"
            value={visaStatus}
            onChange={setVisaStatus}
            options={[
              ["ALL", "Tümü"],
              ...Object.entries(VISA_LABELS).map(([k, v]): [string, string] => [k, v]),
            ]}
          />
          <SelectFilter
            label="Önceki ABD / WAT"
            value={visitedUsBefore}
            onChange={setVisitedUsBefore}
            options={[
              ["ALL", "Tümü"],
              ["YES", "Daha Önce Katıldı"],
              ["NO", "İlk Kez"],
            ]}
          />
          <SelectFilter
            label="Önceki Vize Reddi"
            value={previousVisaRefusal}
            onChange={setPreviousVisaRefusal}
            options={[
              ["ALL", "Tümü"],
              ["YES", "Red Geçmişi Var"],
              ["NO", "Yok"],
            ]}
          />
        </div>
      </div>

      {/* Results Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Öğrenci</th>
                <th className="px-3 py-3">Sezon</th>
                <th className="px-3 py-3">Üniversite / Bölüm</th>
                <th className="px-3 py-3">Dil &amp; Yüzme</th>
                <th className="px-3 py-3">Sponsor / İş</th>
                <th className="px-3 py-3">Vize &amp; Şehir</th>
                <th className="px-3 py-3">Danışman</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Seçili filtre kriterlerine uyan öğrenci bulunamadı.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/students/${s.id}`}
                        className="font-bold text-slate-900 hover:text-brand-600 hover:underline"
                      >
                        {s.fullName}
                      </Link>
                      <p className="text-[11px] text-slate-400">
                        {s.gender || "—"} · {s.age ? `${s.age} yaş` : "—"} · {s.phone || s.email}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-sky-700">
                      {s.termYear}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-slate-800 truncate max-w-[200px]">
                        {s.universityName || "—"}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate max-w-[200px]">
                        {s.fieldOfStudy || "—"} {s.gpa ? `· GPA ${s.gpa}` : ""}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="rounded bg-brand-50 px-1.5 py-0.5 font-bold text-brand-700">
                        {s.englishLevel || "—"}
                      </span>
                      <span className="ml-1.5 text-slate-500">
                        {s.canSwim === true
                          ? "Yüzme ✓"
                          : s.canSwim === false
                          ? "Yüzme ✗"
                          : ""}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-slate-800">
                        {s.employerName || (
                          <span className="text-amber-600">İş bekliyor</span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {s.sponsorName || "—"} {s.employerState ? `· ${s.employerState}` : ""}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold text-slate-800">
                        {VISA_LABELS[s.visaStatus] || s.visaStatus}
                      </span>
                      <p className="text-[11px] text-slate-500">
                        {s.visaCity || "—"} {s.visaInterviewDate ? `· ${s.visaInterviewDate}` : ""}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 font-medium">
                      {s.advisorName}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SelectFilter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <div>
      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

function TextFilter({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
      />
    </div>
  );
}
