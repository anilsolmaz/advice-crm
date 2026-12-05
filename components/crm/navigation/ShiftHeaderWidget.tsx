// components/crm/navigation/ShiftHeaderWidget.tsx
"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  Coffee,
  Building2,
  Home,
  Square,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  ChevronDown,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import {
  startWorkShift,
  toggleShiftBreak,
  endWorkShift,
} from "@/actions/crm/hr";
import { cn } from "@/lib/utils/cn";

export interface HeaderShiftContext {
  openShift: {
    id: string;
    workMode: string;
    startedAt: string;
    breakMinutes: number;
    breakStartedAt: string | null;
    onBreak: boolean;
  } | null;
  hasShiftToday: boolean;
  ipRestrictionEnabled: boolean;
  ipAllowedForOfficeStart: boolean;
  allowRemoteWithoutIp: boolean;
  clientIp: string | null;
  isAdmin: boolean;
}

function calcNetMinutes(
  shift: NonNullable<HeaderShiftContext["openShift"]>,
  nowMs: number,
): number {
  const startedMs = new Date(shift.startedAt).getTime();
  const activeBreakMins =
    shift.onBreak && shift.breakStartedAt
      ? Math.max(0, Math.round((nowMs - new Date(shift.breakStartedAt).getTime()) / 60000))
      : 0;
  const totalElapsedMins = Math.max(0, Math.floor((nowMs - startedMs) / 60000));
  return Math.max(0, totalElapsedMins - shift.breakMinutes - activeBreakMins);
}

function formatDurationHHMM(totalMins: number): string {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function formatDurationText(totalMins: number): string {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m} dk`;
  return `${h} sa ${m} dk`;
}

export function ShiftHeaderWidget({
  shiftContext,
}: {
  shiftContext: HeaderShiftContext;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isPending, startTransition] = useTransition();

  const { openShift, hasShiftToday } = shiftContext;

  // Live timer tick every 30s while shift is active
  useEffect(() => {
    if (!openShift) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, [openShift]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    function onMouseDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setConfirmEnd(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        setConfirmEnd(false);
      }
    }
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function handleStart(mode: "OFFICE" | "REMOTE") {
    setFeedback(null);
    startTransition(async () => {
      const res = await startWorkShift(mode);
      if (res.success) {
        setFeedback({
          type: "success",
          message: `${mode === "OFFICE" ? "Ofis" : "Evden"} mesaisi başlatıldı.`,
        });
        router.refresh();
      } else {
        setFeedback({
          type: "error",
          message: res.error || "Mesai başlatılamadı.",
        });
      }
    });
  }

  function handleToggleBreak() {
    if (!openShift) return;
    setFeedback(null);
    setConfirmEnd(false);
    startTransition(async () => {
      const res = await toggleShiftBreak(openShift.id);
      if (res.success) {
        setFeedback({
          type: "success",
          message: openShift.onBreak ? "Moladan dönüldü." : "Mola başlatıldı.",
        });
        router.refresh();
      } else {
        setFeedback({
          type: "error",
          message: res.error || "İşlem gerçekleştirilemedi.",
        });
      }
    });
  }

  function handleEndShift() {
    if (!openShift) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await endWorkShift(openShift.id);
      if (res.success) {
        setConfirmEnd(false);
        setFeedback({
          type: "success",
          message: "Mesai başarıyla sonlandırıldı.",
        });
        router.refresh();
      } else {
        setConfirmEnd(false);
        setFeedback({
          type: "error",
          message: res.error || "Mesai sonlandırılamadı.",
        });
      }
    });
  }

  const netMins = openShift ? calcNetMinutes(openShift, nowMs) : 0;
  const showRemoteButton =
    !shiftContext.ipRestrictionEnabled ||
    shiftContext.allowRemoteWithoutIp ||
    shiftContext.isAdmin;

  return (
    <div ref={containerRef} className="relative">
      {/* Compact Header Trigger Pill */}
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setConfirmEnd(false);
          setFeedback(null);
        }}
        title="Mesai Durumu & Kontrolü"
        aria-expanded={open}
        className={cn(
          "flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all",
          openShift
            ? openShift.onBreak
              ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100/80"
              : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/80"
            : !hasShiftToday
              ? "border-amber-200 bg-amber-50/90 text-amber-900 hover:bg-amber-100/80"
              : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100",
        )}
      >
        {openShift ? (
          openShift.onBreak ? (
            <>
              <Coffee className="h-3.5 w-3.5 text-amber-600 shrink-0" />
              <span className="hidden sm:inline">Molada</span>
              <span className="font-mono text-[11px] font-extrabold text-amber-700">
                {formatDurationHHMM(netMins)}
              </span>
            </>
          ) : (
            <>
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span className="hidden sm:inline">Mesaide</span>
              <span className="font-mono text-[11px] font-extrabold text-emerald-700">
                {formatDurationHHMM(netMins)}
              </span>
            </>
          )
        ) : !hasShiftToday ? (
          <>
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
            </span>
            <span>Mesai Başlat</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="h-3.5 w-3.5 text-slate-500 shrink-0" />
            <span className="hidden sm:inline">Mesai Bitti</span>
          </>
        )}
        <ChevronDown className="h-3 w-3 opacity-60 shrink-0" />
      </button>

      {/* Popover Panel */}
      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 rounded-2xl border border-slate-200 bg-white shadow-2xl z-50 overflow-hidden">
          {/* Dark Navy Header */}
          <div className="flex items-center justify-between border-b border-brand-800 bg-brand-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-brand-300" />
              <div>
                <p className="text-xs font-bold leading-none">Mesai Takibi</p>
                <p className="text-[10px] text-slate-300 mt-0.5">
                  Günlük giriş, mola ve çıkış kontrolü
                </p>
              </div>
            </div>
            <span
              className={cn(
                "rounded-lg px-2 py-0.5 text-[10px] font-bold",
                openShift
                  ? openShift.onBreak
                    ? "bg-amber-400/20 text-amber-300 border border-amber-400/30"
                    : "bg-emerald-400/20 text-emerald-300 border border-emerald-400/30"
                  : "bg-white/10 text-slate-200 border border-white/15",
              )}
            >
              {openShift
                ? openShift.onBreak
                  ? "Molada"
                  : "Aktif"
                : hasShiftToday
                  ? "Tamamlandı"
                  : "Başlatılmadı"}
            </span>
          </div>

          <div className="p-4 space-y-3">
            {/* Network Verification Badge (only when IP policy is active) */}
            {shiftContext.ipRestrictionEnabled && (
              <div
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-semibold",
                  shiftContext.ipAllowedForOfficeStart
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-rose-200 bg-rose-50 text-rose-700",
                )}
              >
                {shiftContext.ipAllowedForOfficeStart ? (
                  <>
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Ofis ağı doğrulandı</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
                    <span className="truncate">
                      Ofis ağı dışında ({shiftContext.clientIp || "bilinmiyor"})
                    </span>
                  </>
                )}
              </div>
            )}

            {/* Inline Feedback */}
            {feedback && (
              <div
                className={cn(
                  "flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px] font-semibold",
                  feedback.type === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700",
                )}
              >
                {feedback.type === "error" ? (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                )}
                <span>{feedback.message}</span>
              </div>
            )}

            {!openShift ? (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleStart("OFFICE")}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-800 disabled:opacity-50 transition-colors"
                >
                  <Building2 className="h-4 w-4" />
                  {isPending ? "Başlatılıyor…" : "Ofis Mesaisi Başlat"}
                </button>

                {showRemoteButton && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleStart("REMOTE")}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
                  >
                    <Home className="h-4 w-4 text-slate-500" />
                    Evden Başlat
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {/* 3-stat Mini Grid */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-center">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase">
                      Başlangıç
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-extrabold text-slate-900">
                      {new Date(openShift.startedAt).toLocaleTimeString("tr-TR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-center">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase">
                      Net Süre
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-extrabold text-emerald-700">
                      {formatDurationText(netMins)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-center">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase">
                      Mola
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-extrabold text-amber-700">
                      {openShift.breakMinutes} dk
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[11px] text-slate-600">
                  <span>Çalışma Modu</span>
                  <span className="rounded-lg border border-brand-200 bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                    {openShift.workMode === "OFFICE" ? "Ofis" : "Evden"}
                  </span>
                </div>

                {/* Shift Controls */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleToggleBreak}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-colors"
                  >
                    <Coffee className="h-3.5 w-3.5" />
                    {openShift.onBreak ? "Molayı Bitir" : "Mola Ver"}
                  </button>

                  {!confirmEnd ? (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setConfirmEnd(true)}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 transition-colors"
                    >
                      <Square className="h-3.5 w-3.5" />
                      Mesaiyi Bitir
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleEndShift}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-700 px-3 py-2 text-xs font-bold text-white ring-2 ring-rose-300 hover:bg-rose-800 disabled:opacity-50 transition-colors"
                    >
                      <Square className="h-3.5 w-3.5" />
                      {isPending ? "Bitiriliyor…" : "Emin misiniz?"}
                    </button>
                  )}
                </div>

                {confirmEnd && (
                  <button
                    type="button"
                    onClick={() => setConfirmEnd(false)}
                    className="w-full text-center text-[11px] font-semibold text-slate-500 hover:text-slate-700"
                  >
                    Vazgeç
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-slate-100 bg-slate-50 px-4 py-2.5 flex items-center justify-between">
            <Link
              href={shiftContext.isAdmin ? "/hr" : "/profile"}
              onClick={() => setOpen(false)}
              className="flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:underline"
            >
              Mesai geçmişim &amp; izinler
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
