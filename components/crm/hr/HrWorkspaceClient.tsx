// components/crm/hr/HrWorkspaceClient.tsx
"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  Coffee,
  Home,
  Building2,
  Play,
  Square,
  CalendarDays,
  BarChart3,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Plus,
} from "lucide-react";
import {
  startWorkShift,
  toggleShiftBreak,
  endWorkShift,
  createLeaveRequest,
  reviewLeaveRequest,
} from "@/actions/crm/hr";

export interface HrAdvisorMetric {
  userId: string;
  fullName: string;
  role: string;
  department: string;
  leadsCount: number;
  callLogsCount: number;
  studentsCount: number;
  monthlyTarget: number;
  conversionRate: number;
  openTasks: number;
  doneTasks: number;
  monthlyHours: number;
  annualEntitlement: number;
  annualUsed: number;
  annualRemaining: number;
}

export interface HrActiveShiftRow {
  id: string;
  userId: string;
  fullName: string;
  workMode: string;
  startedAt: string;
  breakMinutes: number;
  onBreak: boolean;
  startIp: string | null;
}

export interface HrLeaveRow {
  id: string;
  userId: string;
  employeeName: string;
  type: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  status: string;
  reason: string | null;
  reviewerName: string | null;
}

export interface HrBottleneckItem {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  href: string;
  severity: "HIGH" | "MEDIUM";
}

interface Props {
  currentUserId: string;
  isAdmin: boolean;
  myOpenShift: {
    id: string;
    workMode: string;
    startedAt: string;
    breakMinutes: number;
    onBreak: boolean;
  } | null;
  myAnnualBalance: {
    entitlement: number;
    used: number;
    remaining: number;
  };
  activeShifts: HrActiveShiftRow[];
  advisorMetrics: HrAdvisorMetric[];
  leaves: HrLeaveRow[];
  bottlenecks: HrBottleneckItem[];
}

const LEAVE_TYPE_LABELS: Record<string, string> = {
  ANNUAL: "Yıllık İzin",
  SICK: "Sağlık / Rapor",
  EXCUSE: "Mazeret İzni",
  UNPAID: "Ücretsiz İzin",
};

export function HrWorkspaceClient({
  isAdmin,
  myOpenShift,
  myAnnualBalance,
  activeShifts,
  advisorMetrics,
  leaves,
  bottlenecks,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<"shifts" | "leaves" | "performance" | "bottlenecks">("shifts");
  const [toast, setToast] = useState<string | null>(null);

  const [leaveForm, setLeaveForm] = useState({
    type: "ANNUAL" as "ANNUAL" | "SICK" | "EXCUSE" | "UNPAID",
    startDate: "",
    endDate: "",
    daysCount: "1",
    reason: "",
  });

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  function handleStartShift(mode: "OFFICE" | "REMOTE") {
    startTransition(async () => {
      const res = await startWorkShift(mode);
      notify(res.success ? `${mode === "OFFICE" ? "Ofis" : "Evden"} mesaisi başlatıldı.` : res.error || "Hata");
      router.refresh();
    });
  }

  function handleToggleBreak() {
    if (!myOpenShift) return;
    startTransition(async () => {
      await toggleShiftBreak(myOpenShift.id);
      notify(myOpenShift.onBreak ? "Moladan dönüldü." : "Mola başlatıldı.");
      router.refresh();
    });
  }

  function handleEndShift() {
    if (!myOpenShift) return;
    startTransition(async () => {
      await endWorkShift(myOpenShift.id);
      notify("Mesai tamamlandı.");
      router.refresh();
    });
  }

  function handleLeaveSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createLeaveRequest({
        type: leaveForm.type,
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate,
        daysCount: Number(leaveForm.daysCount),
        reason: leaveForm.reason,
      });
      if (res.success) {
        setLeaveForm({ type: "ANNUAL", startDate: "", endDate: "", daysCount: "1", reason: "" });
        notify("İzin talebiniz onaya gönderildi.");
        router.refresh();
      } else {
        notify(res.error || "Talep oluşturulamadı.");
      }
    });
  }

  function handleReviewLeave(id: string, status: "APPROVED" | "REJECTED") {
    startTransition(async () => {
      await reviewLeaveRequest(id, status);
      notify(status === "APPROVED" ? "İzin onaylandı." : "İzin reddedildi.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-brand-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-600">
            EKİP PERFORMANS &amp; İK FAZ 1
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Mesai, İzinler, Danışman Performansı &amp; Tıkanan Süreçler
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Ofis/ev mesai takibi (gece otomatik kapanışlı), kıdeme göre izin bakiyesi, ekip takvimi ve danışman KPI analizi.
          </p>
        </div>

        {/* Live Shift Control Bar */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
          {myOpenShift ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-700">
                <Clock className="h-3.5 w-3.5" />
                {myOpenShift.workMode === "OFFICE" ? "Ofiste" : "Evden"} ·{" "}
                {new Date(myOpenShift.startedAt).toLocaleTimeString("tr-TR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {myOpenShift.onBreak && " (Molada)"}
              </span>
              <button
                type="button"
                disabled={isPending}
                onClick={handleToggleBreak}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                <Coffee className="h-3.5 w-3.5" />
                {myOpenShift.onBreak ? "Molayı Bitir" : "Mola"}
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleEndShift}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                <Square className="h-3.5 w-3.5" />
                Mesaiyi Bitir
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleStartShift("OFFICE")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Building2 className="h-3.5 w-3.5 text-sky-400" />
                Ofis Mesaisi Başlat
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleStartShift("REMOTE")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-700"
              >
                <Home className="h-3.5 w-3.5" />
                Evden Başlat
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Şu An Mesaide</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">
            {activeShifts.length} kişi
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Kalan Yıllık İznim</p>
          <p className="mt-1 text-2xl font-extrabold text-brand-700">
            {myAnnualBalance.remaining} / {myAnnualBalance.entitlement} gün
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Onay Bekleyen İzin</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-600">
            {leaves.filter((l) => l.status === "PENDING").length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Tıkanan Süreçler</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-600">{bottlenecks.length}</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {[
          { id: "shifts", label: "Canlı Mesai & Ekip Durumu", icon: Clock },
          { id: "leaves", label: "İzin Talepleri & Takvim", icon: CalendarDays },
          { id: "performance", label: "Danışman Performans Raporu", icon: BarChart3 },
          {
            id: "bottlenecks",
            label: `Tıkanan Süreçler (${bottlenecks.length})`,
            icon: AlertTriangle,
          },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                tab === t.id
                  ? "bg-brand-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: LIVE SHIFTS */}
      {tab === "shifts" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-slate-900">
            Bugün Aktif Mesaideki Ekip Üyeleri ({activeShifts.length})
          </h2>
          {activeShifts.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              Şu an aktif mesai başlatmış ekip üyesi görünmüyor. Yukarıdan mesainizi başlatabilirsiniz.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeShifts.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">{s.fullName}</p>
                    <p className="text-[11px] text-slate-500">
                      Başlangıç:{" "}
                      {new Date(s.startedAt).toLocaleTimeString("tr-TR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      · Mola: {s.breakMinutes} dk
                    </p>
                    {s.startIp && (
                      <p className="font-mono text-[10px] text-slate-400 mt-0.5">
                        IP: {s.startIp}
                      </p>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      s.onBreak
                        ? "bg-amber-100 text-amber-800"
                        : s.workMode === "OFFICE"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-brand-100 text-brand-700"
                    }`}
                  >
                    {s.onBreak ? "Molada" : s.workMode === "OFFICE" ? "Ofiste" : "Evden"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: LEAVES & TEAM CALENDAR */}
      {tab === "leaves" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900">
              Ekip İzin Takvimi &amp; Talepler
            </h2>
            {leaves.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Henüz izin talebi bulunmuyor.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {leaves.map((l) => (
                  <div
                    key={l.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900">
                          {l.employeeName}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                          {LEAVE_TYPE_LABELS[l.type] || l.type}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            l.status === "APPROVED"
                              ? "bg-emerald-50 text-emerald-700"
                              : l.status === "REJECTED"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {l.status === "APPROVED"
                            ? "Onaylandı"
                            : l.status === "REJECTED"
                              ? "Reddedildi"
                              : "Bekliyor"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {l.startDate} → {l.endDate} ({l.daysCount} gün)
                        {l.reason ? ` · ${l.reason}` : ""}
                      </p>
                    </div>

                    {isAdmin && l.status === "PENDING" && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleReviewLeave(l.id, "APPROVED")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Onayla
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleReviewLeave(l.id, "REJECTED")}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reddet
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleLeaveSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
          >
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-brand-600" />
              Yeni İzin Talebi
            </h3>
            <p className="text-[11px] text-slate-500">
              Kıdeme göre yıllık izin hakkınız: <strong>{myAnnualBalance.entitlement} gün</strong>{" "}
              (Kalan: <strong>{myAnnualBalance.remaining} gün</strong>)
            </p>
            <select
              value={leaveForm.type}
              onChange={(e) =>
                setLeaveForm((p) => ({ ...p, type: e.target.value as typeof leaveForm.type }))
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            >
              <option value="ANNUAL">Yıllık İzin</option>
              <option value="SICK">Sağlık / Rapor</option>
              <option value="EXCUSE">Mazeret İzni</option>
              <option value="UNPAID">Ücretsiz İzin</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Başlangıç *
                </label>
                <input
                  required
                  type="date"
                  value={leaveForm.startDate}
                  onChange={(e) => setLeaveForm((p) => ({ ...p, startDate: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Bitiş *</label>
                <input
                  required
                  type="date"
                  value={leaveForm.endDate}
                  onChange={(e) => setLeaveForm((p) => ({ ...p, endDate: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                İş Günü Sayısı *
              </label>
              <input
                required
                type="number"
                step="0.5"
                min="0.5"
                value={leaveForm.daysCount}
                onChange={(e) => setLeaveForm((p) => ({ ...p, daysCount: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder="Açıklama (opsiyonel)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-xl bg-brand-600 py-2 text-xs font-bold text-white hover:bg-brand-700"
            >
              Talebi Gönder
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: ADVISOR PERFORMANCE REPORT */}
      {tab === "performance" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-400">
                <th className="py-2.5 pr-3">Danışman</th>
                <th className="py-2.5 pr-3">Lead</th>
                <th className="py-2.5 pr-3">Arama Logu</th>
                <th className="py-2.5 pr-3">Kayıt / Hedef</th>
                <th className="py-2.5 pr-3">Dönüşüm</th>
                <th className="py-2.5 pr-3">Görevler (Açık / Biten)</th>
                <th className="py-2.5 pr-3">Bu Ay Mesai</th>
                <th className="py-2.5">Kalan İzin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {advisorMetrics.map((m) => (
                <tr key={m.userId} className="hover:bg-slate-50/80">
                  <td className="py-3 pr-3">
                    <p className="font-bold text-slate-900">{m.fullName}</p>
                    <p className="text-[11px] text-slate-400">{m.department}</p>
                  </td>
                  <td className="py-3 pr-3 font-semibold text-slate-700">{m.leadsCount}</td>
                  <td className="py-3 pr-3 font-semibold text-slate-700">{m.callLogsCount}</td>
                  <td className="py-3 pr-3 font-extrabold text-brand-700">
                    {m.studentsCount} / {m.monthlyTarget}
                  </td>
                  <td className="py-3 pr-3">
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                      %{m.conversionRate}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-slate-700">
                    <span className="font-bold text-amber-700">{m.openTasks}</span> /{" "}
                    <span className="font-bold text-emerald-700">{m.doneTasks}</span>
                  </td>
                  <td className="py-3 pr-3 font-bold text-slate-800">{m.monthlyHours} sa</td>
                  <td className="py-3 font-bold text-slate-700">
                    {m.annualRemaining} / {m.annualEntitlement} gün
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: BOTTLENECKS (TIKANAN SÜREÇLER) */}
      {tab === "bottlenecks" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-slate-900">
            Tıkanan Süreçler &amp; Geciken Dosyalar ({bottlenecks.length})
          </h2>
          {bottlenecks.length === 0 ? (
            <p className="py-8 text-center text-xs text-emerald-600 font-bold">
              Harika! Şu an 7 günden uzun bekleyen veya takibi geciken kritik süreç bulunmuyor.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {bottlenecks.map((b) => (
                <Link
                  key={b.id}
                  href={b.href}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 rounded-xl px-2 transition-colors"
                >
                  <div>
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        b.severity === "HIGH"
                          ? "bg-rose-50 text-rose-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {b.category}
                    </span>
                    <p className="mt-1 text-xs font-extrabold text-slate-900">{b.title}</p>
                    <p className="text-[11px] text-slate-500">{b.subtitle}</p>
                  </div>
                  <Play className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
