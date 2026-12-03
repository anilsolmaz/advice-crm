// components/crm/leads/LeadTable.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  PhoneCall,
  CalendarClock,
  MessageCircle,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  ListFilter,
  Trash2,
  Download,
  Undo2,
  X,
  PhoneForwarded,
} from "lucide-react";
import type { CRMLeadRow, LeadStatus, Program } from "@/types/crm";
import {
  LEAD_STATUS_LABELS,
  PROGRAM_LABELS,
  LEAD_SOURCE_LABELS,
} from "@/types/crm";
import { LeadDetailModal } from "./LeadDetailModal";
import { ProgramBadge } from "@/components/crm/common/ProgramBadge";
import {
  updateLeadStatus,
  markLeadCalled,
  bulkUpdateLeadStatus,
  bulkMarkLeadsCalled,
  deleteLead,
  bulkDeleteLeads,
  convertLeadToStudent,
  revertRegisteredLead,
  postponeLeadFollowUp,
} from "@/actions/crm/leads";
import { formatDate } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";

const LEAD_STATUSES: LeadStatus[] = [
  "INTERESTED",
  "CONSIDERING_NEXT_YEAR",
  "UNINTERESTED",
  "NOT_CONSIDERING",
  "REGISTERED",
];

const BULK_STATUSES: LeadStatus[] = [
  "INTERESTED",
  "CONSIDERING_NEXT_YEAR",
  "UNINTERESTED",
  "NOT_CONSIDERING",
];

const OUTCOME_LABELS_TR: Record<string, string> = {
  REACHED: "Ulaşıldı",
  BUSY: "Meşgul",
  UNREACHABLE: "Ulaşılamadı",
  INTERESTED: "İlgileniyor",
  UNINTERESTED: "İlgilenmiyor",
  CONSIDERING_NEXT_YEAR: "Sonraki Sene",
  NOT_CONSIDERING: "Düşünmüyor",
  REGISTERED: "Kayıt Oldu",
};

type CallTab = "ALL" | "TODAY" | "OVERDUE" | "NEVER_CALLED" | "CALLED";

type ConfirmModalState =
  | { type: "CONVERT"; lead: CRMLeadRow }
  | { type: "REVERT"; lead: CRMLeadRow; newStatus: LeadStatus }
  | { type: "DELETE_SINGLE"; lead: CRMLeadRow }
  | { type: "DELETE_BULK"; count: number }
  | null;

interface Props {
  leads: CRMLeadRow[];
  program?: Program;
  advisors?: { id: string; fullName: string }[];
  onOpenLead?: (leadId: string) => void;
  initialCallTab?: CallTab;
  initialSearch?: string;
}

export function LeadTable({
  leads,
  program,
  advisors = [],
  onOpenLead,
  initialCallTab = "ALL",
  initialSearch = "",
}: Props) {
  const router = useRouter();
  const [callTab, setCallTab] = useState<CallTab>(initialCallTab);
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<LeadStatus | "ALL">("ALL");
  const [advisorFilter, setAdvisorFilter] = useState<string>("ALL");
  const [sponsorFilter, setSponsorFilter] = useState<string>("ALL");
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const [cityFilter, setCityFilter] = useState<string>("ALL");
  const [visaFilter, setVisaFilter] = useState<string>("ALL");
  const [activeModalLead, setActiveModalLead] = useState<CRMLeadRow | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<LeadStatus>("UNINTERESTED");
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState>(null);
  const [deleteLinkedStudent, setDeleteLinkedStudent] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function showToastMsg(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
  );

  function isOverdue(lead: CRMLeadRow) {
    if (!lead.followUpAt || lead.status === "REGISTERED") return false;
    return new Date(lead.followUpAt) < startOfToday;
  }

  function isToday(lead: CRMLeadRow) {
    if (!lead.followUpAt) return false;
    const d = new Date(lead.followUpAt);
    return d >= startOfToday && d <= endOfToday;
  }

  const cities = Array.from(
    new Set(leads.map((l) => l.city).filter(Boolean)),
  ) as string[];
  const visaStatuses = Array.from(
    new Set(leads.map((l) => l.visaStatus).filter(Boolean)),
  ) as string[];

  const filtered = leads.filter((lead) => {
    if (callTab === "TODAY" && !isToday(lead)) return false;
    if (callTab === "OVERDUE" && !isOverdue(lead)) return false;
    if (callTab === "NEVER_CALLED" && (lead.callCount ?? 0) > 0) return false;
    if (callTab === "CALLED" && (lead.callCount ?? 0) === 0) return false;

    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      lead.fullName.toLowerCase().includes(q) ||
      lead.email.toLowerCase().includes(q) ||
      lead.phone.includes(search) ||
      (lead.city && lead.city.toLowerCase().includes(q));
    if (!matchesSearch) return false;

    if (statusFilter !== "ALL" && lead.status !== statusFilter) return false;
    if (advisorFilter !== "ALL" && lead.advisorId !== advisorFilter) return false;
    if (sponsorFilter !== "ALL" && lead.sponsor !== sponsorFilter) return false;
    if (sourceFilter !== "ALL" && lead.source !== sourceFilter) return false;
    if (cityFilter !== "ALL" && lead.city !== cityFilter) return false;
    if (visaFilter !== "ALL" && lead.visaStatus !== visaFilter) return false;

    return true;
  });

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((l) => selectedIds.has(l.id));

  function toggleSelectAll() {
    if (allFilteredSelected) {
      const next = new Set(selectedIds);
      filtered.forEach((l) => next.delete(l.id));
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      filtered.forEach((l) => next.add(l.id));
      setSelectedIds(next);
    }
  }

  function toggleSelectRow(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  }

  function handleOpen(lead: CRMLeadRow) {
    setActiveModalLead(lead);
    onOpenLead?.(lead.id);
  }

  function handleStatusSelectChange(lead: CRMLeadRow, nextStatus: LeadStatus) {
    if (nextStatus === lead.status) return;

    if (lead.status === "REGISTERED") {
      setDeleteLinkedStudent(false);
      setConfirmModal({ type: "REVERT", lead, newStatus: nextStatus });
      return;
    }

    if (nextStatus === "REGISTERED") {
      setConfirmModal({ type: "CONVERT", lead });
      return;
    }

    startTransition(async () => {
      const res = await updateLeadStatus(lead.id, nextStatus);
      if (res.success) {
        showToastMsg(
          `${lead.fullName} durumu "${LEAD_STATUS_LABELS[nextStatus]}" olarak güncellendi.`,
        );
        router.refresh();
      } else {
        alert(res.error);
      }
    });
  }

  function handleQuickMarkCalled(lead: CRMLeadRow) {
    startTransition(async () => {
      const res = await markLeadCalled(lead.id);
      if (res.success) {
        showToastMsg(`${lead.fullName} "Arandı – Görüşüldü" olarak işaretlendi.`);
        router.refresh();
      } else {
        alert(res.error);
      }
    });
  }

  function handlePostpone(leadId: string, days: number) {
    startTransition(async () => {
      await postponeLeadFollowUp(leadId, days);
      router.refresh();
    });
  }

  function handleBulkStatusApply() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    startTransition(async () => {
      const res = await bulkUpdateLeadStatus(ids, bulkStatus);
      if (res.success) {
        setSelectedIds(new Set());
        showToastMsg(
          `${ids.length} adayın durumu "${LEAD_STATUS_LABELS[bulkStatus]}" olarak güncellendi.`,
        );
        router.refresh();
      } else {
        alert(res.error);
      }
    });
  }

  function handleBulkMarkCalled() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    startTransition(async () => {
      const res = await bulkMarkLeadsCalled(ids);
      if (res.success) {
        setSelectedIds(new Set());
        showToastMsg(`${ids.length} aday "Arandı – Görüşüldü" olarak işaretlendi.`);
        router.refresh();
      } else {
        alert(res.error);
      }
    });
  }

  function executeConfirmModal() {
    if (!confirmModal) return;

    if (confirmModal.type === "CONVERT") {
      const lead = confirmModal.lead;
      startTransition(async () => {
        const res = await convertLeadToStudent(lead.id);
        setConfirmModal(null);
        if (res.success) {
          if (res.tempPassword) {
            setToast(
              `${lead.fullName} Kayıtlı Öğrenciye dönüştürüldü. Geçici Giriş Şifresi: ${res.tempPassword}`,
            );
          } else {
            showToastMsg(`${lead.fullName} Kayıtlı Öğrenciye dönüştürüldü.`);
          }
          router.refresh();
        } else {
          alert(res.error);
        }
      });
    } else if (confirmModal.type === "REVERT") {
      const { lead, newStatus } = confirmModal;
      startTransition(async () => {
        const res = await revertRegisteredLead(
          lead.id,
          newStatus,
          deleteLinkedStudent,
        );
        setConfirmModal(null);
        setDeleteLinkedStudent(false);
        if (res.success) {
          showToastMsg(
            `${lead.fullName} durumu "${LEAD_STATUS_LABELS[newStatus]}" olarak güncellendi.`,
          );
          router.refresh();
        } else {
          alert(res.error);
        }
      });
    } else if (confirmModal.type === "DELETE_SINGLE") {
      const lead = confirmModal.lead;
      startTransition(async () => {
        const res = await deleteLead(lead.id);
        setConfirmModal(null);
        if (res.success) {
          const next = new Set(selectedIds);
          next.delete(lead.id);
          setSelectedIds(next);
          showToastMsg(`${lead.fullName} aday listesinden silindi.`);
          router.refresh();
        } else {
          alert(res.error);
        }
      });
    } else if (confirmModal.type === "DELETE_BULK") {
      const ids = Array.from(selectedIds);
      startTransition(async () => {
        const res = await bulkDeleteLeads(ids);
        setConfirmModal(null);
        if (res.success) {
          setSelectedIds(new Set());
          showToastMsg(`${ids.length} aday toplu olarak silindi.`);
          router.refresh();
        } else {
          alert(res.error);
        }
      });
    }
  }

  async function handleExportExcel() {
    const targetRows =
      selectedIds.size > 0
        ? filtered.filter((l) => selectedIds.has(l.id))
        : filtered;

    if (targetRows.length === 0) {
      alert("Dışa aktarılacak aday bulunamadı.");
      return;
    }

    setIsExporting(true);
    try {
      const res = await fetch("/api/leads/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: program
            ? `${PROGRAM_LABELS[program]} — Aday (Lead) Listesi (${targetRows.length} Kayıt)`
            : `Advice Aday (Lead) Listesi (${targetRows.length} Kayıt)`,
          rows: targetRows.map((r) => ({
            fullName: r.fullName,
            email: r.email && !r.email.includes("@advice.internal") ? r.email : "",
            phone: r.phone && r.phone !== "Belirtilmedi" ? r.phone : "",
            programLabel: PROGRAM_LABELS[r.program] || r.program,
            statusLabel: LEAD_STATUS_LABELS[r.status] || r.status,
            sourceLabel: LEAD_SOURCE_LABELS[r.source] || r.source,
            city: r.city || "",
            advisorName: r.advisorName || "",
            sponsor: r.sponsor || "",
            visaStatus: r.visaStatus || "",
            callCount: r.callCount ?? 0,
            lastCallOutcome: r.lastCallOutcome
              ? OUTCOME_LABELS_TR[r.lastCallOutcome] || r.lastCallOutcome
              : "",
            followUpAt: r.followUpAt ? formatDate(r.followUpAt) : "",
            createdAt: r.createdAt ? formatDate(r.createdAt) : "",
            notes: r.notes || "",
          })),
        }),
      });

      if (!res.ok) {
        alert("Excel dosyası oluşturulamadı.");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const dateTag = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `Advice_Adaylar_${dateTag}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  }

  function getWhatsAppUrl(phone: string, fullName: string) {
    const digits = phone.replace(/\D/g, "");
    const intl = digits.startsWith("0")
      ? "90" + digits.slice(1)
      : digits.startsWith("90")
      ? digits
      : "90" + digits;
    const msg = encodeURIComponent(
      `Merhaba ${fullName}, Advice Yurtdışı Eğitim'den ulaşıyorum. Başvurunuz hakkında görüşmek için müsait misiniz?`,
    );
    return `https://wa.me/${intl}?text=${msg}`;
  }

  return (
    <div className="space-y-3">
      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          {toast}
        </div>
      )}

      {/* ── FLOATING BULK ACTION BAR ────────────────────────────────────────── */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-900 px-4 py-3 text-white shadow-md">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="rounded-lg bg-sky-500/20 px-2.5 py-1 font-extrabold text-sky-300">
              {selectedIds.size} aday seçildi
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-slate-300 underline hover:text-white"
            >
              Seçimi Temizle
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as LeadStatus)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 font-semibold text-white"
            >
              {BULK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {LEAD_STATUS_LABELS[s]}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={isPending}
              onClick={handleBulkStatusApply}
              className="rounded-xl bg-brand-600 px-3.5 py-1.5 font-bold text-white hover:bg-brand-500 disabled:opacity-50"
            >
              Durumu Uygula
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={handleBulkMarkCalled}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <PhoneForwarded className="h-3.5 w-3.5" />
              Arandı İşaretle
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                setConfirmModal({ type: "DELETE_BULK", count: selectedIds.size })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 font-bold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Seçilenleri Sil ({selectedIds.size})
            </button>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {/* ── 5 CALL TRACKING TABS ────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50/80 px-4 py-3">
          <button
            type="button"
            onClick={() => setCallTab("ALL")}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all",
              callTab === "ALL"
                ? "bg-brand-900 text-white shadow-sm"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100",
            )}
          >
            <span>Tüm Adaylar</span>
            <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[10px] text-slate-800">
              {leads.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCallTab("TODAY")}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all",
              callTab === "TODAY"
                ? "bg-brand-700 text-white shadow-sm"
                : "bg-white text-brand-700 border border-brand-200 hover:bg-brand-50",
            )}
          >
            <PhoneCall className="h-3.5 w-3.5" />
            <span>Bugün Aranacaklar</span>
            <span className="rounded-full bg-brand-100 px-1.5 py-0.5 text-[10px] text-brand-900">
              {leads.filter(isToday).length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCallTab("OVERDUE")}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all",
              callTab === "OVERDUE"
                ? "bg-rose-600 text-white shadow-sm"
                : "bg-white text-rose-700 border border-rose-200 hover:bg-rose-50",
            )}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Takibi Geçmiş (Overdue)</span>
            <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-800 font-black">
              {leads.filter(isOverdue).length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCallTab("NEVER_CALLED")}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all",
              callTab === "NEVER_CALLED"
                ? "bg-amber-600 text-white shadow-sm"
                : "bg-white text-amber-800 border border-amber-200 hover:bg-amber-50",
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Hiç Aranmamış / Yeni Data</span>
            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-900">
              {leads.filter((l) => (l.callCount ?? 0) === 0).length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCallTab("CALLED")}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all",
              callTab === "CALLED"
                ? "bg-emerald-700 text-white shadow-sm"
                : "bg-white text-emerald-800 border border-emerald-200 hover:bg-emerald-50",
            )}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Arandı – Görüşüldü</span>
            <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-900">
              {leads.filter((l) => (l.callCount ?? 0) > 0).length}
            </span>
          </button>
        </div>

        {/* ── RICH FILTER BAR ─────────────────────────────────────────────── */}
        <div className="space-y-3 border-b border-slate-100 p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="İsim, e-posta, telefon veya şehir ara…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs sm:text-sm focus:border-brand-700 focus:outline-none"
              />
            </div>

            {advisors.length > 0 && (
              <select
                value={advisorFilter}
                onChange={(e) => setAdvisorFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">Tüm Danışmanlar</option>
                {advisors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fullName}
                  </option>
                ))}
              </select>
            )}

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="ALL">Tüm Kaynaklar</option>
              {Object.entries(LEAD_SOURCE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>

            {cities.length > 0 && (
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">Tüm Şehirler</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}

            {visaStatuses.length > 0 && (
              <select
                value={visaFilter}
                onChange={(e) => setVisaFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">Vize Durumu (Tümü)</option>
                {visaStatuses.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              {isExporting
                ? "Hazırlanıyor…"
                : selectedIds.size > 0
                ? `Seçili ${selectedIds.size} Adayı Excel İndir`
                : "Excel İndir (.xlsx)"}
            </button>

            <span className="ml-auto text-xs font-bold text-slate-500">
              {filtered.length} kayıt
            </span>
          </div>

          {/* Status pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <ListFilter className="h-3.5 w-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => setStatusFilter("ALL")}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                statusFilter === "ALL"
                  ? "border-brand-900 bg-brand-900 text-white"
                  : "border-slate-200 text-slate-500 hover:border-slate-300",
              )}
            >
              Tümü
            </button>
            {LEAD_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  statusFilter === s
                    ? "border-brand-900 bg-brand-900 text-white"
                    : "border-slate-200 text-slate-500 hover:border-slate-300",
                )}
              >
                {LEAD_STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </div>

        {/* ── TABLE ───────────────────────────────────────────────────────── */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="w-10 px-4 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                    aria-label="Tümünü Seç"
                    className="h-4 w-4 rounded border-slate-300 text-brand-900 focus:ring-brand-900"
                  />
                </th>
                {[
                  "Ad Soyad & Şehir",
                  "İletişim",
                  "Program & Sponsor",
                  "Takip (Follow-Up) & Çağrı",
                  "Durum",
                  "Danışman",
                  "Hızlı Aksiyon",
                ].map((col) => (
                  <th
                    key={col}
                    className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    Seçili kriterlere uygun aday bulunamadı.
                  </td>
                </tr>
              )}
              {filtered.map((lead) => {
                const overdue = isOverdue(lead);
                const today = isToday(lead);
                const isSelected = selectedIds.has(lead.id);
                return (
                  <tr
                    key={lead.id}
                    className={cn(
                      "group transition-colors hover:bg-slate-50/90",
                      overdue && "bg-rose-50/40",
                      isSelected && "bg-brand-50/60",
                      isPending && "opacity-60",
                    )}
                  >
                    {/* Checkbox */}
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectRow(lead.id)}
                        aria-label={`${lead.fullName} seç`}
                        className="h-4 w-4 rounded border-slate-300 text-brand-900 focus:ring-brand-900"
                      />
                    </td>

                    {/* Name & City */}
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleOpen(lead)}
                        className="font-bold text-slate-900 hover:text-brand-800 hover:underline text-left block"
                      >
                        {lead.fullName}
                      </button>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span>{lead.city || "Şehir Belirtilmedi"}</span>
                        <span>·</span>
                        <span>{LEAD_SOURCE_LABELS[lead.source]}</span>
                      </div>
                    </td>

                    {/* Contact */}
                    <td className="px-4 py-3">
                      <div className="text-xs font-semibold text-slate-800">
                        {lead.phone && lead.phone !== "Belirtilmedi" ? (
                          lead.phone
                        ) : (
                          <span className="text-slate-400 font-normal">Telefon yok</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[160px]">
                        {lead.email && !lead.email.includes("@advice.internal") ? (
                          lead.email
                        ) : (
                          <span className="text-slate-400 font-normal">E-posta yok</span>
                        )}
                      </div>
                    </td>

                    {/* Program & Vize */}
                    <td className="px-4 py-3">
                      <ProgramBadge program={lead.program} showIcon />
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                        {lead.visaStatus && (
                          <span className="rounded bg-brand-50 px-1.5 py-0.5 font-medium text-brand-700">
                            Vize: {lead.visaStatus}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Follow-Up & Call Tracking */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {lead.followUpAt ? (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-bold",
                              overdue
                                ? "bg-rose-600 text-white"
                                : today
                                ? "bg-brand-100 text-brand-800"
                                : "bg-slate-100 text-slate-700",
                            )}
                          >
                            <CalendarClock className="h-3 w-3" />
                            {formatDate(lead.followUpAt)}
                            {overdue && " (GECİKTİ)"}
                            {today && " (BUGÜN)"}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Takip tarihi yok
                          </span>
                        )}

                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-400">Ertele:</span>
                          {[1, 3, 7].map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => handlePostpone(lead.id, d)}
                              disabled={isPending}
                              className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-brand-900 hover:text-white hover:border-brand-900 transition-colors"
                              title={`Takip tarihini ${d} gün ertele`}
                            >
                              +{d}G
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                        <span>
                          Arama:{" "}
                          <strong className="text-slate-700">
                            {lead.callCount ?? 0} kez
                          </strong>
                        </span>
                        {lead.lastCallOutcome && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                            Son:{" "}
                            {OUTCOME_LABELS_TR[lead.lastCallOutcome] ||
                              lead.lastCallOutcome}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3">
                      <select
                        value={lead.status}
                        onChange={(e) =>
                          handleStatusSelectChange(
                            lead,
                            e.target.value as LeadStatus,
                          )
                        }
                        disabled={isPending}
                        className={cn(
                          "rounded-lg border py-1 pl-2 pr-6 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-brand-300 disabled:opacity-50",
                          lead.status === "REGISTERED"
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-slate-200 bg-white text-slate-800",
                        )}
                      >
                        {LEAD_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {LEAD_STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Advisor */}
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {lead.advisorName || "Atanmamış"}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickMarkCalled(lead)}
                          disabled={isPending}
                          title="Arandı – Görüşüldü olarak işaretle"
                          className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-100 transition-colors"
                        >
                          <PhoneCall className="h-3.5 w-3.5" />
                          Arandı
                        </button>

                        {lead.phone && lead.phone !== "Belirtilmedi" ? (
                          <a
                            href={getWhatsAppUrl(lead.phone, lead.fullName)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 px-2 py-1.5 text-xs font-bold transition-colors"
                            title="WhatsApp Yaz"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WP
                          </a>
                        ) : null}

                        {lead.status !== "REGISTERED" && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmModal({ type: "CONVERT", lead })
                            }
                            disabled={isPending}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-2xs"
                          >
                            Kesin Kayıt
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setConfirmModal({ type: "DELETE_SINGLE", lead })
                          }
                          disabled={isPending}
                          title="Adayı Sil"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                {confirmModal.type === "CONVERT" ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Kesin Kayıt Onayı — Emin misiniz?
                  </>
                ) : confirmModal.type === "REVERT" ? (
                  <>
                    <Undo2 className="h-4 w-4 text-amber-600" />
                    Kayıtlı Aday Durum Değişikliği
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4 text-rose-600" />
                    Aday Silme Onayı
                  </>
                )}
              </h3>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-slate-600">
              {confirmModal.type === "CONVERT" && (
                <p>
                  <strong className="text-slate-900">
                    {confirmModal.lead.fullName}
                  </strong>{" "}
                  adlı adayı <strong>Kayıtlı Öğrenciye</strong> dönüştürmek
                  istediğinize emin misiniz? Bu işlem öğrenci için portal hesabı ve
                  program kaydı oluşturacaktır.
                </p>
              )}

              {confirmModal.type === "REVERT" && (
                <>
                  <p>
                    <strong className="text-slate-900">
                      {confirmModal.lead.fullName}
                    </strong>{" "}
                    şu anda <strong>Kayıtlı Öğrenci</strong> durumunda. Durumunu{" "}
                    <strong>
                      {LEAD_STATUS_LABELS[confirmModal.newStatus]}
                    </strong>{" "}
                    olarak değiştirmek istediğinize emin misiniz?
                  </p>
                  <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deleteLinkedStudent}
                      onChange={(e) => setDeleteLinkedStudent(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-amber-400 text-amber-600"
                    />
                    <span>
                      İlişkili öğrenci kaydını da &ldquo;Kayıtlı Öğrenciler&rdquo;
                      listesinden kaldır (yanlışlıkla kesin kayıt yapıldıysa
                      işaretleyin)
                    </span>
                  </label>
                </>
              )}

              {confirmModal.type === "DELETE_SINGLE" && (
                <p>
                  <strong className="text-slate-900">
                    {confirmModal.lead.fullName}
                  </strong>{" "}
                  adlı adayı ve tüm arama geçmişini silmek istediğinize emin
                  misiniz? Bu işlem geri alınamaz.
                </p>
              )}

              {confirmModal.type === "DELETE_BULK" && (
                <p>
                  Seçili{" "}
                  <strong className="text-slate-900">
                    {confirmModal.count} adayı
                  </strong>{" "}
                  kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri
                  alınamaz.
                </p>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setConfirmModal(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
                >
                  İptal
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={executeConfirmModal}
                  className={cn(
                    "rounded-xl px-4 py-2 font-bold text-white disabled:opacity-50",
                    confirmModal.type === "CONVERT"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : confirmModal.type === "REVERT"
                      ? "bg-amber-600 hover:bg-amber-700"
                      : "bg-rose-600 hover:bg-rose-700",
                  )}
                >
                  {isPending
                    ? "İşleniyor…"
                    : confirmModal.type === "CONVERT"
                    ? "Evet, Kesin Kayıt Yap"
                    : confirmModal.type === "REVERT"
                    ? "Evet, Durumu Güncelle"
                    : "Evet, Kalıcı Olarak Sil"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lead Detail & Full Edit Modal */}
      {activeModalLead && (
        <LeadDetailModal
          lead={leads.find((l) => l.id === activeModalLead.id) ?? activeModalLead}
          advisors={advisors}
          onClose={() => setActiveModalLead(null)}
        />
      )}
    </div>
  );
}
