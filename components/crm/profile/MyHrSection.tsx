// components/crm/profile/MyHrSection.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  Coffee,
  Building2,
  Home,
  Square,
  CalendarDays,
  Plus,
} from "lucide-react";
import {
  startWorkShift,
  toggleShiftBreak,
  endWorkShift,
  createLeaveRequest,
} from "@/actions/crm/hr";
import { formatDate } from "@/lib/utils/date";

export interface MyLeaveItem {
  id: string;
  type: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  status: string;
  reason: string | null;
  reviewerName: string | null;
}

interface Props {
  myOpenShift: {
    id: string;
    workMode: string;
    startedAt: string;
    breakMinutes: number;
    onBreak: boolean;
  } | null;
  monthlyHours: number;
  annualBalance: {
    entitlement: number;
    used: number;
    remaining: number;
  };
  myLeaves: MyLeaveItem[];
}

const LEAVE_TYPE_LABELS: Record<string, string> = {
  ANNUAL: "Yıllık İzin",
  SICK: "Sağlık / Rapor",
  EXCUSE: "Mazeret İzni",
  UNPAID: "Ücretsiz İzin",
};

const LEAVE_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Onay Bekliyor", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  APPROVED: { label: "Onaylandı", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  REJECTED: { label: "Reddedildi", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

export function MyHrSection({
  myOpenShift,
  monthlyHours,
  annualBalance,
  myLeaves,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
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
      notify(
        res.success
          ? `${mode === "OFFICE" ? "Ofis" : "Evden"} mesaisi başlatıldı.`
          : res.error || "Hata",
      );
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
        setLeaveForm({
          type: "ANNUAL",
          startDate: "",
          endDate: "",
          daysCount: "1",
          reason: "",
        });
        notify("İzin talebiniz yönetici onayına gönderildi.");
        router.refresh();
      } else {
        notify(res.error || "Talep oluşturulamadı.");
      }
    });
  }

  const pendingCount = myLeaves.filter((l) => l.status === "PENDING").length;

  return (
    <div className="max-w-5xl rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-brand-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      {/* Header + Shift Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Mesai &amp; İzinlerim</h2>
            <p className="text-xs text-slate-400">
              Günlük mesai takibinizi başlatın, mola verin ve izin taleplerinizi yönetin
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {myOpenShift ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-700 border border-emerald-200">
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

      {/* 3 Compact Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Bu Ay Çalışma</p>
          <p className="mt-1 text-xl font-extrabold text-slate-900 font-mono">
            {monthlyHours} saat
          </p>
        </div>
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Kalan Yıllık İznim</p>
          <p className="mt-1 text-xl font-extrabold text-brand-700 font-mono">
            {annualBalance.remaining} / {annualBalance.entitlement} gün
          </p>
        </div>
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Bekleyen İzin Talebim</p>
          <p className="mt-1 text-xl font-extrabold text-amber-600 font-mono">
            {pendingCount} adet
          </p>
        </div>
      </div>

      {/* Leave Request Form + Own History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleLeaveSubmit}
          className="rounded-xl border border-slate-100 bg-slate-50/40 p-4 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <CalendarDays className="h-4 w-4 text-brand-600" />
            <span>Yeni İzin Talebi Oluştur</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">İzin Türü</label>
              <select
                value={leaveForm.type}
                onChange={(e) =>
                  setLeaveForm({
                    ...leaveForm,
                    type: e.target.value as typeof leaveForm.type,
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2"
              >
                <option value="ANNUAL">Yıllık İzin</option>
                <option value="SICK">Sağlık / Rapor</option>
                <option value="EXCUSE">Mazeret İzni</option>
                <option value="UNPAID">Ücretsiz İzin</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Gün Sayısı</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                required
                value={leaveForm.daysCount}
                onChange={(e) => setLeaveForm({ ...leaveForm, daysCount: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Başlangıç</label>
              <input
                type="date"
                required
                value={leaveForm.startDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Bitiş</label>
              <input
                type="date"
                required
                value={leaveForm.endDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="mb-1 block font-semibold text-slate-600">Açıklama (Opsiyonel)</label>
            <input
              type="text"
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
              placeholder="İzin sebebi veya not..."
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {isPending ? "Gönderiliyor…" : "Talebi Onaya Gönder"}
          </button>
        </form>

        <div className="rounded-xl border border-slate-100 bg-slate-50/40 p-4 space-y-3">
          <p className="text-xs font-bold text-slate-800">
            İzin Taleplerim ({myLeaves.length})
          </p>
          {myLeaves.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              Henüz oluşturulmuş bir izin talebiniz yok.
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {myLeaves.map((l) => {
                const badge = LEAVE_STATUS_BADGE[l.status] || LEAVE_STATUS_BADGE.PENDING;
                return (
                  <div
                    key={l.id}
                    className="rounded-xl border border-slate-200/80 bg-white p-3 text-xs flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {LEAVE_TYPE_LABELS[l.type] || l.type} · {l.daysCount} gün
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatDate(l.startDate)} – {formatDate(l.endDate)}
                      </p>
                      {l.reason && (
                        <p className="text-[11px] text-slate-600 mt-1">{l.reason}</p>
                      )}
                      {l.reviewerName && (
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Değerlendiren: {l.reviewerName}
                        </p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
