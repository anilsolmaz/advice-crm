// components/crm/accounting/FinancialAuditPanel.tsx
"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Search,
  Download,
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Wallet,
  ClipboardList,
  Activity,
  X,
  ExternalLink,
} from "lucide-react";
import { LocalDateTime } from "@/components/common/LocalDateTime";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/currency";
import { PROGRAM_LABELS } from "@/types/crm";
import {
  FINANCIAL_ACTION_META,
  type FinancialAuditCategory,
  type FinancialAuditMetadata,
  type FinancialAuditRow,
  type FinancialAuditTone,
} from "@/lib/accounting/financialAudit";
import { cn } from "@/lib/utils/cn";

type CategoryFilter = "ALL" | FinancialAuditCategory;
type DatePreset = "ALL" | "TODAY" | "7D" | "30D";

interface Props {
  events: FinancialAuditRow[];
  standalone?: boolean;
}

const TONE_BADGE_CLASSES: Record<FinancialAuditTone, string> = {
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  brand: "bg-brand-50 text-brand-800 border-brand-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  rose: "bg-rose-50 text-rose-700 border-rose-200",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
};

const CATEGORY_FILTER_OPTIONS: Array<{ key: CategoryFilter; label: string }> = [
  { key: "ALL", label: "Tümü" },
  { key: "COLLECTION", label: "Tahsilatlar & Dekontlar" },
  { key: "PLAN", label: "Ödeme Planları" },
  { key: "REVERSAL", label: "Kritik (İptal / Silme)" },
  { key: "ACCOUNTING", label: "Kasa & Defter" },
];

function getRoleBadgeLabel(role: string | null): string {
  if (!role) return "Sistem";
  if (role in ROLE_LABELS) {
    return ROLE_LABELS[role as keyof typeof ROLE_LABELS];
  }
  return role;
}

function getProgramLabel(program: string | null): string | null {
  if (!program) return null;
  if (program in PROGRAM_LABELS) {
    return PROGRAM_LABELS[program as keyof typeof PROGRAM_LABELS];
  }
  return program;
}

function getPrimaryAmountDisplay(meta: FinancialAuditMetadata | null): string | null {
  if (!meta) return null;
  if (
    typeof meta.collectedAmount === "number" &&
    meta.collectedAmount > 0 &&
    meta.collectedCurrency
  ) {
    return `${meta.collectedAmount.toLocaleString("tr-TR")} ${meta.collectedCurrency}`;
  }
  if (typeof meta.amount === "number" && meta.amount > 0 && meta.currency) {
    return `${meta.amount.toLocaleString("tr-TR")} ${meta.currency}`;
  }
  if (typeof meta.newTotal === "number" && meta.newTotal > 0 && meta.currency) {
    return `${meta.newTotal.toLocaleString("tr-TR")} ${meta.currency}`;
  }
  return null;
}

function buildDetailItems(
  meta: FinancialAuditMetadata | null,
): Array<{ label: string; value: string; isLink?: boolean }> {
  if (!meta) return [];
  const items: Array<{ label: string; value: string; isLink?: boolean }> = [];

  if (meta.paymentMethod) {
    items.push({
      label: "Ödeme Kanalı",
      value: PAYMENT_METHOD_LABELS[meta.paymentMethod] || meta.paymentMethod,
    });
  }
  if (typeof meta.collectedAmount === "number" && meta.collectedCurrency) {
    items.push({
      label: "Tahsil Edilen",
      value: `${meta.collectedAmount.toLocaleString("tr-TR")} ${meta.collectedCurrency}`,
    });
  }
  if (typeof meta.amount === "number" && meta.currency) {
    items.push({
      label:
        typeof meta.collectedAmount === "number"
          ? "Plan Karşılığı"
          : "İşlem Tutarı",
      value: `${meta.amount.toLocaleString("tr-TR")} ${meta.currency}`,
    });
  }
  if (
    typeof meta.exchangeRate === "number" &&
    meta.exchangeRate !== 1 &&
    meta.exchangeRate > 0
  ) {
    items.push({
      label: "Uygulanan Kur",
      value: String(meta.exchangeRate),
    });
  }
  if (
    typeof meta.previousTotal === "number" &&
    typeof meta.newTotal === "number"
  ) {
    items.push({
      label: "Plan Toplamı Değişimi",
      value: `${meta.previousTotal.toLocaleString("tr-TR")} ${meta.previousCurrency || ""} → ${meta.newTotal.toLocaleString("tr-TR")} ${meta.currency || ""}`,
    });
  }
  if (typeof meta.installmentCount === "number") {
    items.push({
      label: "Taksit Kalemi Sayısı",
      value: `${meta.installmentCount} kalem`,
    });
  }
  if (typeof meta.removedCount === "number" && meta.removedCount > 0) {
    items.push({
      label: "Kaldırılan Taksit",
      value: `${meta.removedCount} kalem`,
    });
  }
  if (typeof meta.preRegistrationFee === "number" && meta.preRegistrationFee > 0) {
    items.push({
      label: "Ön Kayıt Tutarı",
      value: `${meta.preRegistrationFee.toLocaleString("tr-TR")} ${meta.currency || ""}${
        meta.preRegistrationPaid ? " (Tahsil edildi)" : " (Muhasebe onayı bekliyor)"
      }`,
    });
  }
  if (meta.accountName) {
    items.push({ label: "Hesap / Kasa", value: String(meta.accountName) });
  }
  if (meta.reason) {
    items.push({ label: "İptal / Silme Nedeni", value: String(meta.reason) });
  }
  if (typeof meta.year === "number" && typeof meta.month === "number") {
    items.push({
      label: "Dönem",
      value: `${String(meta.month).padStart(2, "0")}/${meta.year} (${
        meta.isLocked ? "Kilitli" : "Açık"
      })`,
    });
  }
  if (meta.notes) {
    items.push({ label: "Not", value: String(meta.notes) });
  }
  if (meta.receiptUrl && meta.receiptUrl !== "ELDEN_BILDIRIM") {
    items.push({
      label: "Dekont Bağlantısı",
      value: String(meta.receiptUrl),
      isLink: true,
    });
  }

  return items;
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function FinancialAuditPanel({ events, standalone = false }: Props) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL");
  const [actorFilter, setActorFilter] = useState("ALL");
  const [datePreset, setDatePreset] = useState<DatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(50);

  const actorOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of events) {
      const key = ev.actorId || ev.actorName;
      if (!map.has(key)) {
        map.set(key, ev.actorName);
      }
    }
    return Array.from(map.entries())
      .map(([key, name]) => ({ key, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "tr"));
  }, [events]);

  const stats = useMemo(() => {
    const now = new Date();
    const todayStartMs = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    ).getTime();

    let todayCount = 0;
    let collectionCount = 0;
    let planCount = 0;
    let reversalCount = 0;
    let accountingCount = 0;

    for (const ev of events) {
      const ts = new Date(ev.createdAt).getTime();
      if (ts >= todayStartMs) todayCount += 1;
      const meta = FINANCIAL_ACTION_META[ev.actionType];
      if (!meta) continue;
      if (meta.category === "COLLECTION") collectionCount += 1;
      else if (meta.category === "PLAN") planCount += 1;
      else if (meta.category === "REVERSAL") reversalCount += 1;
      else if (meta.category === "ACCOUNTING") accountingCount += 1;
    }

    return {
      total: events.length,
      todayCount,
      collectionAndAccounting: collectionCount + accountingCount,
      planCount,
      reversalCount,
    };
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR");
    const now = new Date();
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    ).getTime();

    let presetStartMs: number | null = null;
    if (datePreset === "TODAY") {
      presetStartMs = todayStart;
    } else if (datePreset === "7D") {
      presetStartMs = todayStart - 6 * 86_400_000;
    } else if (datePreset === "30D") {
      presetStartMs = todayStart - 29 * 86_400_000;
    }

    const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toMs = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

    return events.filter((ev) => {
      const meta = FINANCIAL_ACTION_META[ev.actionType];
      if (categoryFilter !== "ALL") {
        if (!meta || meta.category !== categoryFilter) return false;
      }

      if (actorFilter !== "ALL") {
        const key = ev.actorId || ev.actorName;
        if (key !== actorFilter) return false;
      }

      const evMs = new Date(ev.createdAt).getTime();
      if (presetStartMs !== null && evMs < presetStartMs) return false;
      if (fromMs !== null && !Number.isNaN(fromMs) && evMs < fromMs) return false;
      if (toMs !== null && !Number.isNaN(toMs) && evMs > toMs) return false;

      if (q) {
        const haystack = [
          ev.actorName,
          ev.studentName || "",
          ev.title,
          ev.description || "",
          ev.metadata?.notes ? String(ev.metadata.notes) : "",
          ev.metadata?.reason ? String(ev.metadata.reason) : "",
          meta?.label || ev.actionType,
        ]
          .join(" ")
          .toLocaleLowerCase("tr-TR");
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [events, search, categoryFilter, actorFilter, datePreset, dateFrom, dateTo]);

  const visibleEvents = filteredEvents.slice(0, visibleCount);
  const hasMore = filteredEvents.length > visibleCount;
  const hasActiveFilters =
    Boolean(search.trim()) ||
    categoryFilter !== "ALL" ||
    actorFilter !== "ALL" ||
    datePreset !== "ALL" ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  function resetFilters() {
    setSearch("");
    setCategoryFilter("ALL");
    setActorFilter("ALL");
    setDatePreset("ALL");
    setDateFrom("");
    setDateTo("");
    setVisibleCount(50);
  }

  function handleExportCsv() {
    const header = [
      "Tarih",
      "İşlem Türü",
      "İşlemi Yapan",
      "Rol",
      "Öğrenci / Kapsam",
      "Başlık",
      "Açıklama",
      "Tutar",
    ];
    const lines = [header.map(escapeCsvCell).join(",")];

    for (const ev of filteredEvents) {
      const meta = FINANCIAL_ACTION_META[ev.actionType];
      const amountText = getPrimaryAmountDisplay(ev.metadata) || "";
      const row = [
        new Date(ev.createdAt).toLocaleString("tr-TR"),
        meta?.label || ev.actionType,
        ev.actorName,
        getRoleBadgeLabel(ev.actorRole),
        ev.studentName || "Genel Muhasebe",
        ev.title,
        ev.description || "",
        amountText,
      ];
      lines.push(row.map(escapeCsvCell).join(","));
    }

    const csvContent = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const todayIso = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `finansal-denetim-${todayIso}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Executive Header Banner */}
      <div className="rounded-2xl border border-brand-800 bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 p-5 sm:p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Finansal Denetim
              </h2>
              <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                Yalnızca Tam Yönetici
              </span>
            </div>
            <p className="text-xs sm:text-sm text-brand-200 max-w-2xl">
              Ödeme planları, tahsilatlar, iadeler ve kasa hareketlerinin kişi, tarih ve tutar bazlı tam işlem geçmişi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-emerald-300" />
              CSV İndir
            </button>
            {standalone ? (
              <Link
                href="/accounting"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-brand-900 hover:bg-brand-50 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Muhasebeye Dön
              </Link>
            ) : (
              <Link
                href="/accounting/denetim"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-brand-900 hover:bg-brand-50 transition-colors"
              >
                Tam Sayfa Görünüm
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 4 Clickable Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => {
            setCategoryFilter("ALL");
            setVisibleCount(50);
          }}
          className={cn(
            "rounded-2xl border p-4 text-left transition-all",
            categoryFilter === "ALL"
              ? "border-brand-300 bg-brand-50/70 ring-1 ring-brand-200"
              : "border-slate-200 bg-white hover:border-slate-300",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase text-slate-500">
              Toplam İşlem
            </span>
            <Activity className="h-4 w-4 text-brand-700 shrink-0" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900 font-mono">
            {stats.total}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-slate-500">
            Bugün gerçekleşen: {stats.todayCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategoryFilter((prev) =>
              prev === "COLLECTION" ? "ALL" : "COLLECTION",
            );
            setVisibleCount(50);
          }}
          className={cn(
            "rounded-2xl border p-4 text-left transition-all",
            categoryFilter === "COLLECTION"
              ? "border-emerald-300 bg-emerald-50 ring-1 ring-emerald-200"
              : "border-slate-200 bg-white hover:border-emerald-200",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase text-emerald-800">
              Tahsilat &amp; Kasa
            </span>
            <Wallet className="h-4 w-4 text-emerald-600 shrink-0" />
          </div>
          <p className="mt-2 text-2xl font-black text-emerald-950 font-mono">
            {stats.collectionAndAccounting}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-emerald-700/80">
            Tahsilat, dekont &amp; kasa kaydı
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategoryFilter((prev) => (prev === "PLAN" ? "ALL" : "PLAN"));
            setVisibleCount(50);
          }}
          className={cn(
            "rounded-2xl border p-4 text-left transition-all",
            categoryFilter === "PLAN"
              ? "border-brand-300 bg-brand-50 ring-1 ring-brand-200"
              : "border-slate-200 bg-white hover:border-brand-200",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase text-brand-800">
              Plan İşlemleri
            </span>
            <ClipboardList className="h-4 w-4 text-brand-600 shrink-0" />
          </div>
          <p className="mt-2 text-2xl font-black text-brand-950 font-mono">
            {stats.planCount}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-brand-700/80">
            Plan açma ve güncelleme
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategoryFilter((prev) =>
              prev === "REVERSAL" ? "ALL" : "REVERSAL",
            );
            setVisibleCount(50);
          }}
          className={cn(
            "rounded-2xl border p-4 text-left transition-all",
            categoryFilter === "REVERSAL"
              ? "border-rose-300 bg-rose-50 ring-1 ring-rose-200"
              : "border-rose-200/80 bg-rose-50/40 hover:border-rose-300",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase text-rose-800">
              Kritik İşlemler
            </span>
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
          </div>
          <p className="mt-2 text-2xl font-black text-rose-950 font-mono">
            {stats.reversalCount}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-rose-700/80">
            İptal, silme &amp; geri alma
          </p>
        </button>
      </div>

      {/* Modern Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(50);
              }}
              placeholder="Öğrenci, personel, açıklama veya tutar ara…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-3 py-2 text-xs font-medium text-slate-900 focus:border-brand-500 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={actorFilter}
            onChange={(e) => {
              setActorFilter(e.target.value);
              setVisibleCount(50);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800"
          >
            <option value="ALL">Tüm Kullanıcılar</option>
            {actorOptions.map((a) => (
              <option key={a.key} value={a.key}>
                {a.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(
              [
                { key: "ALL", label: "Tümü" },
                { key: "TODAY", label: "Bugün" },
                { key: "7D", label: "Son 7 Gün" },
                { key: "30D", label: "Son 30 Gün" },
              ] as Array<{ key: DatePreset; label: string }>
            ).map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => {
                  setDatePreset(preset.key);
                  setDateFrom("");
                  setDateTo("");
                  setVisibleCount(50);
                }}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors",
                  datePreset === preset.key
                    ? "bg-brand-900 text-white"
                    : "text-slate-600 hover:bg-white",
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setDatePreset("ALL");
                setVisibleCount(50);
              }}
              aria-label="Başlangıç tarihi"
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            />
            <span className="text-slate-400">–</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setDatePreset("ALL");
                setVisibleCount(50);
              }}
              aria-label="Bitiş tarihi"
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORY_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setCategoryFilter(opt.key);
                  setVisibleCount(50);
                }}
                className={cn(
                  "rounded-full border px-3 py-1 text-[11px] font-bold transition-colors",
                  categoryFilter === opt.key
                    ? "border-brand-900 bg-brand-900 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span>
              Gösterilen:{" "}
              <strong className="text-slate-800">{filteredEvents.length}</strong>{" "}
              kayıt
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-bold text-rose-600 hover:text-rose-700"
              >
                <X className="h-3.5 w-3.5" />
                Filtreleri Temizle
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Audit History Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {visibleEvents.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <ShieldCheck className="mx-auto h-10 w-10 text-slate-300" />
            <p className="text-sm font-bold text-slate-700">
              Seçili kriterlere uygun finansal işlem geçmişi bulunamadı.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-bold text-brand-700 hover:underline"
              >
                Tüm kayıtları göster
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Tarih &amp; Saat</th>
                  <th className="px-4 py-3">İşlem Türü</th>
                  <th className="px-4 py-3">İşlemi Yapan</th>
                  <th className="px-4 py-3">Öğrenci / Kapsam</th>
                  <th className="px-4 py-3">Açıklama &amp; Tutar</th>
                  <th className="px-4 py-3 text-right">Detay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleEvents.map((ev) => {
                  const meta = FINANCIAL_ACTION_META[ev.actionType] || {
                    label: ev.actionType,
                    category: "ACCOUNTING" as FinancialAuditCategory,
                    tone: "slate" as FinancialAuditTone,
                  };
                  const isExpanded = expandedId === ev.id;
                  const amountText = getPrimaryAmountDisplay(ev.metadata);
                  const detailItems = buildDetailItems(ev.metadata);
                  const progLabel = getProgramLabel(ev.studentProgram);

                  return (
                    <Fragment key={ev.id}>
                      <tr
                        onClick={() =>
                          setExpandedId(isExpanded ? null : ev.id)
                        }
                        className={cn(
                          "cursor-pointer transition-colors",
                          isExpanded ? "bg-brand-50/40" : "hover:bg-slate-50/70",
                        )}
                      >
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-slate-600">
                          <LocalDateTime
                            value={ev.createdAt}
                            variant="datetime-short"
                          />
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                              TONE_BADGE_CLASSES[meta.tone],
                            )}
                          >
                            {meta.label}
                          </span>
                        </td>

                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">
                            {ev.actorName}
                          </p>
                          <p className="text-[10px] font-semibold text-slate-500">
                            {getRoleBadgeLabel(ev.actorRole)}
                          </p>
                        </td>

                        <td
                          className="px-4 py-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {ev.studentId && ev.studentName ? (
                            <div>
                              <Link
                                href={`/students/${ev.studentId}`}
                                className="inline-flex items-center gap-1 font-bold text-brand-700 hover:underline"
                              >
                                {ev.studentName}
                                <ExternalLink className="h-3 w-3" />
                              </Link>
                              {progLabel && (
                                <p className="text-[10px] font-semibold text-slate-500">
                                  {progLabel}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                              Genel Muhasebe
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 max-w-md">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900">
                              {ev.title}
                            </span>
                            {amountText && (
                              <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                                {amountText}
                              </span>
                            )}
                          </div>
                          {ev.description && (
                            <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">
                              {ev.description}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedId(isExpanded ? null : ev.id);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                          >
                            {isExpanded ? (
                              <>
                                Gizle <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                Detay <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr key={`${ev.id}-detail`} className="bg-slate-50/80">
                          <td colSpan={6} className="px-5 py-4">
                            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                                <span className="text-xs font-extrabold text-brand-900">
                                  Kayıt Detayı
                                </span>
                                <span className="font-mono text-[10px] text-slate-400">
                                  Referans: {ev.id}
                                </span>
                              </div>

                              {detailItems.length > 0 ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {detailItems.map((item, idx) => (
                                    <div
                                      key={`${item.label}-${idx}`}
                                      className="rounded-lg bg-slate-50 px-3 py-2"
                                    >
                                      <p className="text-[10px] font-bold uppercase text-slate-400">
                                        {item.label}
                                      </p>
                                      {item.isLink ? (
                                        <a
                                          href={item.value}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="mt-0.5 inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
                                        >
                                          Dekontu Aç
                                          <ExternalLink className="h-3 w-3" />
                                        </a>
                                      ) : (
                                        <p className="mt-0.5 text-xs font-semibold text-slate-800 break-words">
                                          {item.value}
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-xs text-slate-500">
                                  Bu işlem için ek ayrıntı kaydı bulunmamaktadır.
                                </p>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {hasMore && (
          <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 50)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-brand-900 hover:bg-slate-50 transition-colors"
            >
              Daha Fazla Göster (+50) · Kalan:{" "}
              {filteredEvents.length - visibleCount}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
