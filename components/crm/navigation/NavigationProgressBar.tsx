// components/crm/navigation/NavigationProgressBar.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

export function NavigationProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() || "";

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showSlowPill, setShowSlowPill] = useState(false);

  const inFlightHrefRef = useRef<string | null>(null);
  const trickleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const slowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearTimers() {
    if (trickleTimerRef.current) {
      clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (slowTimerRef.current) {
      clearTimeout(slowTimerRef.current);
      slowTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }

  function finishProgress() {
    clearTimers();
    inFlightHrefRef.current = null;
    setShowSlowPill(false);

    setVisible((wasVisible) => {
      if (!wasVisible) return false;
      setProgress(100);
      hideTimerRef.current = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 220);
      return true;
    });
  }

  // Complete navigation whenever route or query params change
  useEffect(() => {
    finishProgress();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchKey]);

  // Intercept internal <a> clicks in capture phase for instant visual feedback & double-click guard
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      if (anchor.hasAttribute("download")) return;
      const targetAttr = anchor.getAttribute("target");
      if (targetAttr && targetAttr !== "_self") return;

      const rawHref = anchor.getAttribute("href");
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:")
      ) {
        return;
      }

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.origin);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin) return;

      const targetHref = url.pathname + url.search;
      const currentHref = window.location.pathname + window.location.search;

      if (targetHref === currentHref) return;

      // Guard against rapid duplicate clicks on the same in-flight route
      if (inFlightHrefRef.current === targetHref) {
        e.preventDefault();
        return;
      }

      clearTimers();
      inFlightHrefRef.current = targetHref;
      setVisible(true);
      setProgress(22);
      setShowSlowPill(false);

      trickleTimerRef.current = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 88) return prev;
          const step = prev < 50 ? 10 : prev < 75 ? 5 : 2;
          return Math.min(88, prev + step);
        });
      }, 250);

      slowTimerRef.current = setTimeout(() => {
        setShowSlowPill(true);
      }, 350);

      safetyTimerRef.current = setTimeout(() => {
        finishProgress();
      }, 12000);
    }

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible && !showSlowPill) return null;

  return (
    <>
      {visible && (
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 z-[100] h-[3px] pointer-events-none"
        >
          <div
            className="h-full bg-gradient-to-r from-brand-700 via-brand-500 to-accent-500 shadow-[0_0_8px_rgba(35,44,91,0.45)] transition-all duration-200 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {showSlowPill && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[100] pointer-events-none flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-900/95 px-3.5 py-2 text-xs font-semibold text-white shadow-xl"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-300" />
          <span>Yükleniyor…</span>
        </div>
      )}
    </>
  );
}
