// components/common/LocalDateTime.tsx
"use client";

import { useEffect, useState } from "react";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type DateVariant = "datetime" | "datetime-short" | "date" | "time";

interface LocalDateTimeProps {
  value: Date | string | null | undefined;
  variant?: DateVariant;
  showTimezone?: boolean;
  className?: string;
  fallback?: string;
}

const PRESETS: Record<DateVariant, Intl.DateTimeFormatOptions> = {
  datetime: {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  },
  "datetime-short": {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  },
  date: {
    day: "numeric",
    month: "long",
    year: "numeric",
  },
  time: {
    hour: "2-digit",
    minute: "2-digit",
  },
};

function formatWithTz(
  d: Date,
  variant: DateVariant,
  timeZone: string | undefined,
  includeTzName: boolean,
): string {
  const opts: Intl.DateTimeFormatOptions = {
    ...PRESETS[variant],
    ...(timeZone ? { timeZone } : {}),
    ...(includeTzName ? { timeZoneName: "short" } : {}),
  };
  return new Intl.DateTimeFormat("tr-TR", opts).format(d);
}

export function LocalDateTime({
  value,
  variant = "datetime",
  showTimezone = false,
  className,
  fallback = "—",
}: LocalDateTimeProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!value) return <span className={className}>{fallback}</span>;
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return <span className={className}>{fallback}</span>;

  const iso = d.toISOString();
  const ssrText = formatWithTz(d, variant, "Europe/Istanbul", false);

  if (!mounted) {
    return (
      <time dateTime={iso} className={className}>
        {ssrText}
      </time>
    );
  }

  const localTz =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "Yerel Saat";
  const localText = formatWithTz(d, variant, undefined, showTimezone);
  const localTooltipText = formatWithTz(d, "datetime-short", undefined, true);
  const trTooltipText = formatWithTz(d, "datetime-short", "Europe/Istanbul", true);
  const utcTooltipText = `${iso.slice(0, 16).replace("T", " ")} UTC`;
  const tooltip = `Yerel (${localTz}): ${localTooltipText} · TR: ${trTooltipText} · ${utcTooltipText}`;

  return (
    <time dateTime={iso} title={tooltip} className={className}>
      {localText}
    </time>
  );
}

export function LocalTimezoneBadge({ className }: { className?: string }) {
  const [tzInfo, setTzInfo] = useState<{ zone: string; offset: string } | null>(
    null,
  );

  useEffect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Yerel";
    const parts = new Intl.DateTimeFormat("tr-TR", {
      timeZoneName: "shortOffset",
    }).formatToParts(new Date());
    const offset =
      parts.find((p) => p.type === "timeZoneName")?.value || "";
    setTzInfo({ zone, offset });
  }, []);

  if (!tzInfo) return null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600",
        className,
      )}
      title="Veriler sunucuda UTC tutulur ve tarayıcınızın yerel saatine çevrilir."
    >
      <Globe className="h-3.5 w-3.5 text-brand-600 shrink-0" />
      <span>
        Yerel saatiniz:{" "}
        <strong className="text-slate-800">
          {tzInfo.zone}
          {tzInfo.offset ? ` (${tzInfo.offset})` : ""}
        </strong>
      </span>
    </span>
  );
}
