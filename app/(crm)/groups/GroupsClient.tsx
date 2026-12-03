"use client";

import { useState } from "react";
import Link from "next/link";
import {
  UsersRound,
  Download,
  Search,
  AlertTriangle,
  ExternalLink,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import { formatDate } from "@/lib/utils/date";
import type { Program } from "@/types/crm";
import { PROGRAM_LABELS } from "@/types/crm";

export type GroupViewMode = "WAT" | "SUMMER" | "ACADEMY" | "LANGUAGE";

export interface GroupStudentRow {
  id: string;
  fullName: string;
  program: Program;
  groupName: string;
  guardianName: string;
  sponsor: string;
  targetCountry: string;
  schoolName: string;
  stage: string | null;
  inVisaProcess: boolean;
  dateOfBirth: string | null;
  passportNumber: string | null;
  ukviLink: string | null;
  appointmentDate: string | null;
  notes: string | null;
  city: string;
  isGroupInterview?: boolean;
  visaStatus: string;
  totalDocs: number;
  approvedDocs: number;
  guardianPhone: string;
}

const WAT_VISA_LABELS: Record<string, string> = {
  WAITING_APPOINTMENT: "Randevu Bekliyor",
  APPOINTMENT_SCHEDULED: "Randevu Alındı",
  VISA_APPROVED: "Vize Onaylandı",
  VISA_DENIED: "Vize Reddedildi",
  ADMIN_PROCESSING: "İdari İşlem (221g)",
};

const GENERAL_VISA_LABELS: Record<string, string> = {
  NOT_STARTED: "Başlanmadı",
  PREPARING: "Hazırlanıyor",
  APPLIED: "Başvuru Yapıldı",
  APPOINTMENT_SCHEDULED: "Randevu Alındı",
  VISA_PROCESS: "Vize Sürecinde",
  ACCEPTED: "Kabul Aldı",
  APPROVED: "Vize Onaylandı",
  VISA_APPROVED: "Vize Onaylandı",
  REJECTED: "Vize Reddedildi",
  VISA_DENIED: "Vize Reddedildi",
  PENDING: "Bekliyor",
};

const STAGE_LABELS: Record<string, string> = {
  SHORTLISTING: "Okul Seçimi",
  APPLYING: "Başvuru Süreci",
  OFFER_RECEIVED: "Kabul / Teklif",
  VISA: "Vize Süreci",
  NEW_INQUIRY: "İlk Kayıt",
  CONTACTED: "İletişim Kuruldu",
  QUOTED: "Teklif Verildi",
  ENROLLED: "Okula Kayıtlı",
  STUDYING: "Eğitimde",
  COMPLETED: "Tamamlandı",
};

export default function GroupsClient({
  rows,
  initialMode = "WAT",
  watOnlyMode = false,
}: {
  rows: GroupStudentRow[];
  initialMode?: GroupViewMode;
  watOnlyMode?: boolean;
}) {
  const [viewMode, setViewMode] = useState<GroupViewMode>(initialMode);
  const [groupFilter, setGroupFilter] = useState("ALL");
  const [cityFilter, setCityFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [onlyWarnings, setOnlyWarnings] = useState(false);
  const [onlyVisaProcess, setOnlyVisaProcess] = useState(false);

  const watRows = rows.filter((r) => r.program === "WORK_AND_TRAVEL");
  const summerRows = rows.filter(
    (r) => r.program === "SUMMER_CAMP" || r.program === "VISA_CONSULTING",
  );
  const academyRows = rows.filter((r) => r.program === "ACADEMY");
  const languageRows = rows.filter((r) => r.program === "LANGUAGE_SCHOOL");

  const filteredWat = watRows.filter((r) => {
    if (cityFilter !== "ALL" && r.city !== cityFilter) return false;
    const q = search.toLowerCase();
    if (
      q &&
      !r.fullName.toLowerCase().includes(q) &&
      !r.sponsor.toLowerCase().includes(q) &&
      !r.city.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const groups = Array.from(new Set(summerRows.map((r) => r.groupName)));

  function hasWarning(r: GroupStudentRow) {
    if (!r.passportNumber) return true;
    if (r.totalDocs === 0) return true;
    if (r.appointmentDate) {
      const diffDays =
        (new Date(r.appointmentDate).getTime() - Date.now()) /
        (1000 * 60 * 60 * 24);
      if (diffDays >= 0 && diffDays <= 7) return true;
    }
    return false;
  }

  const filteredSummer = summerRows.filter((r) => {
    if (groupFilter !== "ALL" && r.groupName !== groupFilter) return false;
    if (onlyWarnings && !hasWarning(r)) return false;
    const q = search.toLowerCase();
    if (
      q &&
      !r.fullName.toLowerCase().includes(q) &&
      !r.city.toLowerCase().includes(q) &&
      !(r.passportNumber && r.passportNumber.toLowerCase().includes(q))
    ) {
      return false;
    }
    return true;
  });

  const activeProgRows =
    viewMode === "ACADEMY" ? academyRows : languageRows;

  const filteredProgRows = activeProgRows.filter((r) => {
    if (onlyVisaProcess && !r.inVisaProcess) return false;
    const q = search.toLowerCase();
    if (
      q &&
      !r.fullName.toLowerCase().includes(q) &&
      !r.targetCountry.toLowerCase().includes(q) &&
      !r.schoolName.toLowerCase().includes(q) &&
      !(r.passportNumber && r.passportNumber.toLowerCase().includes(q))
    ) {
      return false;
    }
    return true;
  });

  function exportCsv() {
    let headers: string[] = [];
    let lines: string[] = [];

    if (viewMode === "WAT") {
      headers = [
        "Öğrenci",
        "Sponsor",
        "Mülakat Tarihi",
        "Randevu Şehri",
        "Grup Mülakatı",
        "Vize Durumu",
      ];
      lines = filteredWat.map((r) =>
        [
          r.fullName,
          r.sponsor,
          r.appointmentDate ? formatDate(r.appointmentDate) : "Belirlenmedi",
          r.city,
          r.isGroupInterview ? "Evet (Grup)" : "Bireysel",
          WAT_VISA_LABELS[r.visaStatus] || r.visaStatus,
        ].join(","),
      );
    } else if (viewMode === "ACADEMY" || viewMode === "LANGUAGE") {
      headers = [
        "Öğrenci",
        "Program",
        "Ülke",
        "Okul / Üniversite",
        "Pasaport No",
        "Aşama",
        "Vize / Randevu Tarihi",
        "Vize Durumu",
        "Evrak",
        "Notlar",
      ];
      lines = filteredProgRows.map((r) =>
        [
          r.fullName,
          PROGRAM_LABELS[r.program],
          r.targetCountry,
          r.schoolName.replace(/,/g, " "),
          r.passportNumber || "EKSİK",
          r.stage ? STAGE_LABELS[r.stage] || r.stage : "—",
          r.appointmentDate ? formatDate(r.appointmentDate) : "Belirlenmedi",
          GENERAL_VISA_LABELS[r.visaStatus] || r.visaStatus,
          `${r.approvedDocs}/${r.totalDocs}`,
          (r.notes || "").replace(/,/g, " "),
        ].join(","),
      );
    } else {
      headers = [
        "Grup",
        "Öğrenci İsmi",
        "Velisi",
        "Sponsor",
        "Doğum Tarihi",
        "Pasaport No",
        "UKVI Link",
        "Randevu Tarihi",
        "Açıklama",
        "Şehir",
        "Vize / Evrak Durumu",
        "Veli Telefon",
      ];
      lines = filteredSummer.map((r) =>
        [
          r.groupName,
          r.fullName,
          r.guardianName,
          r.sponsor,
          r.dateOfBirth ? formatDate(r.dateOfBirth) : "",
          r.passportNumber || "EKSİK",
          r.ukviLink || "",
          r.appointmentDate ? formatDate(r.appointmentDate) : "",
          (r.notes || "").replace(/,/g, " "),
          r.city,
          `${r.visaStatus} (${r.approvedDocs}/${r.totalDocs} Evrak)`,
          r.guardianPhone,
        ].join(","),
      );
    }

    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" +
      [headers.join(","), ...lines].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `advice-${viewMode.toLowerCase()}-vize-listesi.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const headerTitle =
    viewMode === "WAT"
      ? "Work & Travel — Grup Vize & Mülakat Takibi"
      : viewMode === "SUMMER"
      ? "Yaz Okulları — Grup Görünümü & UKVI Takip Tablosu"
      : viewMode === "ACADEMY"
      ? "Akademi — Vize & Mülakat Takibi"
      : "Dil Okulları — Vize & Mülakat Takibi";

  const headerDesc =
    viewMode === "WAT"
      ? "WAT öğrencilerinin sponsor, mülakat tarihi, randevu şehri (Ankara / İstanbul), grup mülakatı ve vize durumu listesi."
      : viewMode === "SUMMER"
      ? "Yaz okulu grupları, UKVI vize başvuru linkleri, pasaport numaraları, randevu tarihleri ve veli iletişim bilgileri."
      : viewMode === "ACADEMY"
      ? "Akademik program öğrencilerinin hedef ülke, üniversite, aşama ve vize süreç takibi."
      : "Dil okulu öğrencilerinin hedef ülke, okul, vize statüsü ve evrak takibi.";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-900 flex items-center gap-2">
            <UsersRound className="h-6 w-6 text-brand-700" />
            {headerTitle}
          </h1>
          <p className="text-sm text-slate-500 mt-1">{headerDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!watOnlyMode && (
            <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-2xs gap-1">
              <button
                type="button"
                onClick={() => setViewMode("WAT")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  viewMode === "WAT"
                    ? "bg-brand-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Work &amp; Travel ({watRows.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode("SUMMER")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  viewMode === "SUMMER"
                    ? "bg-brand-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Yaz Okulu / UKVI ({summerRows.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode("ACADEMY")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  viewMode === "ACADEMY"
                    ? "bg-brand-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Akademi ({academyRows.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode("LANGUAGE")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  viewMode === "LANGUAGE"
                    ? "bg-brand-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Dil Okulları ({languageRows.length})
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={exportCsv}
            className="flex items-center gap-2 rounded-xl bg-brand-900 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-brand-800"
          >
            <Download className="h-4 w-4 text-sky-400" />
            CSV Dışa Aktar
          </button>
        </div>
      </div>

      {viewMode === "WAT" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Öğrenci adı, sponsor veya şehir ara…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs sm:text-sm"
              />
            </div>
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
            >
              <option value="ALL">Tüm Konsolosluk Şehirleri</option>
              <option value="İstanbul">İstanbul</option>
              <option value="Ankara">Ankara</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Öğrenci</th>
                    <th className="px-4 py-3">Sponsor</th>
                    <th className="px-4 py-3">Mülakat Tarihi</th>
                    <th className="px-4 py-3">Randevu Şehri</th>
                    <th className="px-4 py-3">Grup Mülakatı</th>
                    <th className="px-4 py-3">Vize Durumu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredWat.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        Kayıtlı Work &amp; Travel öğrencisi bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    filteredWat.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-slate-900">
                          <Link
                            href={`/students/${r.id}`}
                            className="hover:text-brand-600 hover:underline"
                          >
                            {r.fullName}
                          </Link>
                        </td>
                        <td className="px-4 py-3 font-semibold text-brand-700">
                          {r.sponsor}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-700">
                          {r.appointmentDate ? formatDate(r.appointmentDate) : "Belirlenmedi"}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800">
                          {r.city}
                        </td>
                        <td className="px-4 py-3">
                          {r.isGroupInterview ? (
                            <span className="rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-[10px] font-bold text-brand-700">
                              Evet (Grup)
                            </span>
                          ) : (
                            <span className="text-slate-400">Bireysel</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              r.visaStatus === "VISA_APPROVED"
                                ? "bg-emerald-100 text-emerald-800"
                                : r.visaStatus === "VISA_DENIED"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {WAT_VISA_LABELS[r.visaStatus] || r.visaStatus}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : viewMode === "ACADEMY" || viewMode === "LANGUAGE" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Öğrenci adı, ülke, okul veya pasaport no ara…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs sm:text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => setOnlyVisaProcess((v) => !v)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                onlyVisaProcess
                  ? "border-brand-900 bg-brand-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              Sadece Vize Sürecindekiler ({activeProgRows.filter((r) => r.inVisaProcess).length})
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Öğrenci</th>
                    <th className="px-4 py-3">Hedef Ülke &amp; Kurum</th>
                    <th className="px-4 py-3">Pasaport No</th>
                    <th className="px-4 py-3">Program Aşaması</th>
                    <th className="px-4 py-3">Vize / Randevu Tarihi</th>
                    <th className="px-4 py-3">Vize Durumu</th>
                    <th className="px-4 py-3">Evrak</th>
                    <th className="px-4 py-3">Notlar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProgRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-400">
                        {viewMode === "ACADEMY"
                          ? "Bu filtreye uygun Akademi öğrencisi bulunamadı."
                          : "Bu filtreye uygun Dil Okulu öğrencisi bulunamadı."}
                      </td>
                    </tr>
                  ) : (
                    filteredProgRows.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <Link
                            href={`/students/${r.id}`}
                            className="font-bold text-slate-900 hover:text-brand-600 hover:underline block"
                          >
                            {r.fullName}
                          </Link>
                          <span className="text-[10px] text-slate-500">
                            {r.city}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-bold text-slate-800 block">
                            {r.targetCountry}
                          </span>
                          <span className="text-[11px] text-slate-500 truncate max-w-[200px] block">
                            {r.schoolName}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {r.passportNumber ? (
                            <span className="font-bold text-slate-900">
                              {r.passportNumber}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              <AlertTriangle className="h-3 w-3" /> EKSİK
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {r.stage ? STAGE_LABELS[r.stage] || r.stage : "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {r.appointmentDate ? (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-purple-50 px-2 py-1 font-bold text-purple-800">
                              <Calendar className="h-3 w-3" />
                              {formatDate(r.appointmentDate)}
                            </span>
                          ) : (
                            <span className="text-slate-400">Belirlenmedi</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              r.visaStatus === "APPROVED" ||
                              r.visaStatus === "VISA_APPROVED"
                                ? "bg-emerald-100 text-emerald-800"
                                : r.visaStatus === "REJECTED" ||
                                  r.visaStatus === "VISA_DENIED"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {GENERAL_VISA_LABELS[r.visaStatus] || r.visaStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-700">
                          {r.approvedDocs}/{r.totalDocs} Evrak
                        </td>
                        <td className="px-4 py-3 text-slate-600 max-w-[180px] truncate">
                          {r.notes || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Öğrenci adı, pasaport no veya şehir ara…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 py-2 pl-10 pr-4 text-xs sm:text-sm"
              />
            </div>

            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800"
            >
              <option value="ALL">Tüm Gruplar ({summerRows.length})</option>
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyWarnings((v) => !v)}
              className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                onlyWarnings
                  ? "border-rose-600 bg-rose-600 text-white"
                  : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Eksik Pasaport / Yaklaşan Randevu Uyarıları
            </button>
          </div>

          {/* 11-Column Group Table */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-brand-900 text-white">
                    {[
                      "Öğrenci İsmi & Grup",
                      "Velisi",
                      "Sponsor",
                      "Doğum Tarihi",
                      "Pasaport No",
                      "UKVI Link",
                      "Randevu Tarihi",
                      "Açıklama",
                      "Şehir",
                      "Vize / Evrak Durumu",
                      "Veli Telefon",
                    ].map((col) => (
                      <th
                        key={col}
                        className="px-3.5 py-3 text-left text-[10px] font-bold uppercase tracking-wider whitespace-nowrap"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSummer.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-10 text-center text-slate-400">
                        Kayıtlı Yaz Okulu / Vize öğrencisi bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    filteredSummer.map((r) => {
                      const warn = hasWarning(r);
                      return (
                        <tr
                          key={r.id}
                          className={`hover:bg-slate-50 transition-colors ${
                            warn ? "bg-amber-50/40" : ""
                          }`}
                        >
                          <td className="px-3.5 py-3">
                            <Link
                              href={`/students/${r.id}`}
                              className="font-bold text-slate-900 hover:text-brand-800 hover:underline block"
                            >
                              {r.fullName}
                            </Link>
                            <span className="text-[10px] font-semibold text-brand-700">
                              {r.groupName} · {PROGRAM_LABELS[r.program]}
                            </span>
                          </td>
                          <td className="px-3.5 py-3 font-medium text-slate-700">
                            {r.guardianName}
                          </td>
                          <td className="px-3.5 py-3 font-semibold text-slate-800">
                            {r.sponsor}
                          </td>
                          <td className="px-3.5 py-3 text-slate-600 whitespace-nowrap">
                            {r.dateOfBirth ? formatDate(r.dateOfBirth) : "—"}
                          </td>
                          <td className="px-3.5 py-3 font-mono">
                            {r.passportNumber ? (
                              <span className="font-bold text-slate-900">
                                {r.passportNumber}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                <AlertTriangle className="h-3 w-3" /> EKSİK
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            {r.ukviLink ? (
                              <a
                                href={r.ukviLink}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-1 font-bold text-brand-700 hover:bg-brand-100"
                              >
                                UKVI Form <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <span className="text-slate-400">Girilmedi</span>
                            )}
                          </td>
                          <td className="px-3.5 py-3 whitespace-nowrap">
                            {r.appointmentDate ? (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-purple-50 px-2 py-1 font-bold text-purple-800">
                                <Calendar className="h-3 w-3" />
                                {formatDate(r.appointmentDate)}
                              </span>
                            ) : (
                              <span className="text-slate-400">Bekleniyor</span>
                            )}
                          </td>
                          <td className="px-3.5 py-3 text-slate-600 max-w-[180px] truncate">
                            {r.notes || "—"}
                          </td>
                          <td className="px-3.5 py-3 font-medium text-slate-700">
                            {r.city}
                          </td>
                          <td className="px-3.5 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                r.visaStatus === "APPROVED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              {r.visaStatus} ({r.approvedDocs}/{r.totalDocs} Evrak)
                            </span>
                          </td>
                          <td className="px-3.5 py-3 font-mono font-semibold text-slate-700 whitespace-nowrap">
                            {r.guardianPhone}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
