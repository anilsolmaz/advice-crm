// components/crm/navigation/ShiftReminderBar.tsx
"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  Building2,
  Home,
  X,
  AlertCircle,
  ShieldAlert,
} from "lucide-react";
import { startWorkShift } from "@/actions/crm/hr";
import type { HeaderShiftContext } from "@/components/crm/navigation/ShiftHeaderWidget";

function getTodayStorageKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `advice_shift_bar_dismissed_${y}-${m}-${d}`;
}

export function ShiftReminderBar({
  shiftContext,
}: {
  shiftContext: HeaderShiftContext;
}) {
  const router = useRouter();
  const [dismissed, setDismissed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    try {
      const key = getTodayStorageKey();
      if (window.sessionStorage.getItem(key) === "1") {
        setDismissed(true);
      }
    } catch {
      // Ignore storage access failures
    }
  }, []);

  if (shiftContext.openShift || shiftContext.hasShiftToday || dismissed) {
    return null;
  }

  const showRemoteButton =
    !shiftContext.ipRestrictionEnabled ||
    shiftContext.allowRemoteWithoutIp ||
    shiftContext.isAdmin;

  const isRestrictedOutsideOffice =
    shiftContext.ipRestrictionEnabled && !shiftContext.ipAllowedForOfficeStart;

  function handleDismiss() {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(getTodayStorageKey(), "1");
    } catch {
      // Ignore storage access failures
    }
  }

  function handleStart(mode: "OFFICE" | "REMOTE") {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await startWorkShift(mode);
      if (res.success) {
        router.refresh();
      } else {
        setErrorMsg(res.error || "Mesai başlatılamadı.");
      }
    });
  }

  return (
    <div className="mb-5 rounded-2xl border border-brand-200/80 bg-gradient-to-r from-brand-50/80 via-white to-amber-50/40 px-4 py-2.5 shadow-xs print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
            <Clock className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-brand-900">
              Günlük mesainiz henüz başlatılmadı
            </p>
            {isRestrictedOutsideOffice ? (
              <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-rose-700">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Ofis IP doğrulaması aktif: Ofis ağı dışından mesai başlatılamaz
                  {shiftContext.clientIp ? ` (IP: ${shiftContext.clientIp})` : ""}.
                </span>
              </p>
            ) : (
              <p className="mt-0.5 text-[11px] text-slate-600">
                Çalışma sürenizin kaydedilmesi için mesainizi tek tıkla başlatabilirsiniz.
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleStart("OFFICE")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-800 disabled:opacity-50 transition-colors"
          >
            <Building2 className="h-3.5 w-3.5" />
            {isPending ? "Başlatılıyor…" : "Ofis Mesaisi Başlat"}
          </button>

          {showRemoteButton && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleStart("REMOTE")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
            >
              <Home className="h-3.5 w-3.5 text-slate-500" />
              Evden Başlat
            </button>
          )}

          <button
            type="button"
            onClick={handleDismiss}
            title="Şimdilik gizle"
            aria-label="Mesai hatırlatmasını gizle"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
