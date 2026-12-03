"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  GraduationCap,
  ChevronRight,
  Eye,
  Phone,
  Mail,
  CheckCircle2,
  Clock,
  CalendarRange,
  ArrowRightCircle,
  Plus,
  BarChart3,
  Trash2,
} from "lucide-react";
import type { Program } from "@prisma/client";
import { PROGRAM_LABELS } from "@/types/crm";
import { ProgramBadge } from "@/components/crm/common/ProgramBadge";
import { formatDate } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";
import { StudentModal } from "./modal/StudentModal";
import { createWatSeason, deferStudentToSeason } from "@/actions/crm/seasons";
import { deleteStudent } from "@/actions/crm/students";

export interface StudentTableRowData {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  program: Program;
  termYear?: number;
  enrollmentLabel?: string | null;
  isActive: boolean;
  advisorName: string | null;
  universityName: string | null;
  paymentSummary?: {
    total: number;
    paid: number;
    currency: string;
    isFullyPaid: boolean;
  };
  createdAt: Date;
  // Full detail relations for modal view
  fullDetail?: any;
}

interface Props {
  students: StudentTableRowData[];
  programFilter?: Program;
  seasons?: { id: string; name: string; year: number; isDefault: boolean }[];
  isAdmin?: boolean;
}

export function StudentTable({
  students,
  programFilter,
  seasons = [],
  isAdmin = false,
}: Props) {
  const router = useRouter();
  const isWat = programFilter === "WORK_AND_TRAVEL";
  const defaultSeasonYear =
    seasons.find((s) => s.isDefault)?.year ??
    seasons[0]?.year ??
    null;

  const studentYears = Array.from(
    new Set(
      students.map((s) => s.termYear).filter((y): y is number => typeof y === "number"),
    ),
  ).sort((a, b) => b - a);
  const resolvedDefaultYear =
    defaultSeasonYear && students.some((s) => s.termYear === defaultSeasonYear)
      ? defaultSeasonYear
      : studentYears[0] ?? defaultSeasonYear;

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [seasonFilter, setSeasonFilter] = useState<string>(
    isWat && resolvedDefaultYear ? String(resolvedDefaultYear) : "ALL",
  );
  const [advisorFilter, setAdvisorFilter] = useState<string>("ALL");
  const [sponsorFilter, setSponsorFilter] = useState<string>("ALL");
  const [placementFilter, setPlacementFilter] = useState<string>("ALL");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);

  const uniqueAdvisors = Array.from(new Set(students.map((s) => s.advisorName).filter(Boolean))) as string[];
  const uniqueSponsors = Array.from(
    new Set(students.map((s) => s.fullDetail?.watDetail?.sponsorName).filter(Boolean))
  ) as string[];
  const uniqueYears = Array.from(
    new Set([
      ...seasons.map((s) => s.year),
      ...students.map((s) => s.termYear).filter((y): y is number => typeof y === "number"),
    ]),
  ).sort((a, b) => b - a);

  function handleAddSeason() {
    const nextYear = (uniqueYears[0] || new Date().getFullYear()) + 1;
    const input = window.prompt(
      "Oluşturulacak yeni WAT sezonu yılını girin (örn. 2027):",
      String(nextYear),
    );
    if (!input) return;
    const yr = Number(input);
    if (!Number.isInteger(yr) || yr < 2024 || yr > 2035) {
      alert("Geçerli bir yıl giriniz.");
      return;
    }
    startTransition(async () => {
      const res = await createWatSeason(yr, false);
      if (res.success) {
        setSeasonFilter(String(yr));
        setToast(`${yr} Sezonu oluşturuldu.`);
        router.refresh();
      } else {
        alert(res.error);
      }
    });
  }

  function handleDeferStudent(student: StudentTableRowData) {
    const targetYear = (student.termYear || new Date().getFullYear()) + 1;
    if (
      !window.confirm(
        `${student.fullName} adlı öğrenciyi ${targetYear} sezonuna aktarmak (ertelemek) istiyor musunuz? Mevcut sezon kaydı silinmeden arşivlenecektir.`,
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await deferStudentToSeason(student.id, targetYear);
      if (res.success) {
        setToast(`${student.fullName}, ${targetYear} sezonuna aktarıldı.`);
        setTimeout(() => setToast(null), 3500);
        router.refresh();
      } else {
        alert(res.error);
      }
    });
  }

  function handleDeleteStudent(student: StudentTableRowData) {
    if (
      !window.confirm(
        `"${student.fullName}" adlı kayıtlı öğrenciyi ve bu programa ait tüm belgelerini/ödemelerini silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`,
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await deleteStudent(student.id);
      if (res.success) {
        if (selectedStudentId === student.id) {
          setSelectedStudentId(null);
        }
        setToast(`${student.fullName} kayıtlı öğrencilerden silindi.`);
        setTimeout(() => setToast(null), 3500);
        router.refresh();
      } else {
        alert(res.error);
      }
    });
  }

  const selectedStudentDetail = selectedStudentId
    ? students.find((s) => s.id === selectedStudentId)?.fullDetail ?? null
    : null;

  const filtered = students
    .filter((s) => {
      const matchesSearch =
        s.fullName.toLowerCase().includes(search.toLowerCase()) ||
        s.email.toLowerCase().includes(search.toLowerCase()) ||
        (s.phone && s.phone.includes(search)) ||
        (s.universityName && s.universityName.toLowerCase().includes(search.toLowerCase()));

      const matchesStatus =
        activeFilter === "ALL" ||
        (activeFilter === "ACTIVE" && s.isActive) ||
        (activeFilter === "INACTIVE" && !s.isActive);

      const matchesSeason =
        !isWat ||
        seasonFilter === "ALL" ||
        String(s.termYear ?? "") === seasonFilter;

      const matchesAdvisor = advisorFilter === "ALL" || s.advisorName === advisorFilter;
      const studentSponsor = s.fullDetail?.watDetail?.sponsorName;
      const matchesSponsor = sponsorFilter === "ALL" || studentSponsor === sponsorFilter;

      const hasJob = !!s.fullDetail?.watDetail?.employerName;
      const matchesPlacement =
        !isWat ||
        placementFilter === "ALL" ||
        (placementFilter === "PLACED" && hasJob) ||
        (placementFilter === "PENDING" && !hasJob);

      const matchesProg = !programFilter || s.program === programFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesSeason &&
        matchesAdvisor &&
        matchesSponsor &&
        matchesPlacement &&
        matchesProg
      );
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="space-y-3">
      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {toast}
        </div>
      )}

      {/* ── WAT Season Selector Strip ─────────────────────────────────────── */}
      {isWat && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 shadow-2xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
              <CalendarRange className="h-3.5 w-3.5 text-sky-600" />
              Sezon:
            </span>
            {uniqueYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSeasonFilter(String(yr))}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-bold transition-colors",
                  seasonFilter === String(yr)
                    ? "bg-brand-900 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                )}
              >
                {yr} Sezonu
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSeasonFilter("ALL")}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                seasonFilter === "ALL"
                  ? "bg-brand-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200",
              )}
            >
              Tüm Sezonlar
            </button>
            {isAdmin && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleAddSeason}
                className="ml-1 inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-brand-400 hover:text-brand-700"
              >
                <Plus className="h-3 w-3" /> Yeni Sezon
              </button>
            )}
          </div>

          <Link
            href="/wat/reports"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Raporlama &amp; Excel
          </Link>
        </div>
      )}

      {/* ── Toolbar ────────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
        {/* Search */}
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="İsim, e-posta, telefon veya üniversite ara…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 py-1.5 pl-9 pr-3 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
        </div>

        {/* Filter buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-slate-50/50 p-0.5">
            <button
              onClick={() => setActiveFilter("ALL")}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                activeFilter === "ALL"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              )}
            >
              Tümü ({filtered.length})
            </button>
            <button
              onClick={() => setActiveFilter("ACTIVE")}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                activeFilter === "ACTIVE"
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              )}
            >
              Aktifler
            </button>
            <button
              onClick={() => setActiveFilter("INACTIVE")}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                activeFilter === "INACTIVE"
                  ? "bg-white text-rose-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              )}
            >
              Pasifler
            </button>
          </div>

          {uniqueAdvisors.length > 0 && (
            <select
              value={advisorFilter}
              onChange={(e) => setAdvisorFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">Tüm Danışmanlar</option>
              {uniqueAdvisors.map((adv) => (
                <option key={adv} value={adv}>
                  {adv}
                </option>
              ))}
            </select>
          )}

          {isWat && uniqueSponsors.length > 0 && (
            <select
              value={sponsorFilter}
              onChange={(e) => setSponsorFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">Tüm Sponsorlar</option>
              {uniqueSponsors.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          )}

          {isWat && (
            <select
              value={placementFilter}
              onChange={(e) => setPlacementFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">İş Durumu: Tümü</option>
              <option value="PLACED">İşe Yerleşti</option>
              <option value="PENDING">İş Bekliyor</option>
            </select>
          )}
        </div>
      </div>

      {/* ── Table ──────────────────────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/75">
              <tr>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Öğrenci Bilgisi</th>
                {!isWat && (
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Program</th>
                )}
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {isWat ? "Üniversite & İş / Sponsor" : "Üniversite / Hedef"}
                </th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Danışman</th>
                {!isWat && (
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Ödeme Durumu</th>
                )}
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Kayıt Tarihi</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={isWat ? 5 : 7} className="py-12 text-center text-sm text-slate-400">
                    Bu filtreye uygun kayıtlı öğrenci bulunamadı.
                  </td>
                </tr>
              ) : (
                filtered.map((student) => {
                  const wat = student.fullDetail?.watDetail;
                  return (
                    <tr key={student.id} className="group hover:bg-slate-50/80 transition-colors">
                      {/* Name & Contact */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-900 to-brand-700 text-white font-bold text-xs shadow-sm">
                            {student.fullName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/students/${student.id}`}
                                className="font-semibold text-slate-900 hover:text-brand-600 hover:underline"
                              >
                                {student.fullName}
                              </Link>
                              {isWat && student.termYear && (
                                <span className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">
                                  {student.termYear}
                                </span>
                              )}
                              {!student.isActive && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                  Pasif
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5">
                              <span className="flex items-center gap-1">
                                <Mail className="h-3 w-3" /> {student.email}
                              </span>
                              {student.phone && (
                                <span className="flex items-center gap-1">
                                  <Phone className="h-3 w-3" /> {student.phone}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Program (hidden in WAT-only view) */}
                      {!isWat && (
                        <td className="px-4 py-3">
                          <ProgramBadge program={student.program} showIcon />
                        </td>
                      )}

                      {/* University / WAT Sponsor & Job */}
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {student.universityName ? (
                          <div className="flex items-center gap-1.5 font-medium text-slate-800">
                            <GraduationCap className="h-3.5 w-3.5 text-brand-500 shrink-0" />
                            <span className="truncate max-w-[200px]">{student.universityName}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Üniversite girilmedi</span>
                        )}
                        {isWat && (
                          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                            {wat?.sponsorName && (
                              <span className="rounded bg-brand-50 border border-brand-200 px-1.5 py-0.5 text-[10px] font-bold text-brand-700">
                                {wat.sponsorName}
                              </span>
                            )}
                            {wat?.employerName ? (
                              <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 truncate max-w-[180px]">
                                {wat.employerName}
                              </span>
                            ) : (
                              <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                                İş Bekliyor
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Advisor */}
                      <td className="px-4 py-3 text-xs font-medium text-slate-700">
                        {student.advisorName || <span className="text-slate-400 italic">Atanmadı</span>}
                      </td>

                      {/* Payment Status (Removed for WAT per P1.3) */}
                      {!isWat && (
                        <td className="px-4 py-3">
                          {student.paymentSummary ? (
                            <div className="space-y-1">
                              <div className="flex items-center gap-1 text-xs font-semibold text-slate-900">
                                {student.paymentSummary.isFullyPaid ? (
                                  <span className="flex items-center gap-1 text-emerald-600">
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Tamamlandı
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1 text-amber-600">
                                    <Clock className="h-3.5 w-3.5" />
                                    {student.paymentSummary.paid} / {student.paymentSummary.total} {student.paymentSummary.currency}
                                  </span>
                                )}
                              </div>
                              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full bg-emerald-500 rounded-full"
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      (student.paymentSummary.paid / (student.paymentSummary.total || 1)) * 100
                                    )}%`,
                                  }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Plan Oluşturulmadı</span>
                          )}
                        </td>
                      )}

                      {/* Registered Date */}
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(student.createdAt)}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isWat && student.isActive && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleDeferStudent(student)}
                              title="Sonraki sezona aktar (ertele)"
                              className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 transition-colors flex items-center gap-1"
                            >
                              <ArrowRightCircle className="h-3.5 w-3.5" />
                              Ertele
                            </button>
                          )}
                          {student.fullDetail && (
                            <button
                              type="button"
                              onClick={() => setSelectedStudentId(student.id)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-brand-600 transition-colors flex items-center gap-1"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Hızlı Bakış
                            </button>
                          )}
                          <Link
                            href={`/students/${student.id}`}
                            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 transition-colors flex items-center gap-1"
                          >
                            Detay
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDeleteStudent(student)}
                            title="Öğrenciyi Sil"
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 disabled:opacity-50 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Look Modal */}
      {selectedStudentDetail && (
        <StudentModal
          {...selectedStudentDetail}
          onClose={() => setSelectedStudentId(null)}
        />
      )}
    </div>
  );
}

