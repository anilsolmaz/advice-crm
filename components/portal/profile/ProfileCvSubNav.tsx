// components/portal/profile/ProfileCvSubNav.tsx
"use client";

import Link from "next/link";
import { User, FileSpreadsheet } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function ProfileCvSubNav({ active }: { active: "profile" | "cv" }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs print:hidden">
      <div className="flex items-center gap-1.5">
        <Link
          href="/profilim"
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors",
            active === "profile"
              ? "bg-brand-900 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
          )}
        >
          <User className="h-3.5 w-3.5" />
          Kimlik &amp; Pasaport Bilgilerim
        </Link>
        <Link
          href="/cv"
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors",
            active === "cv"
              ? "bg-brand-900 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
          )}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          İngilizce CV Formum
        </Link>
      </div>
      <p className="px-2 text-[11px] text-slate-500">
        Ortak kimlik, adres ve üniversite alanları her iki sekmede senkronize çalışır.
      </p>
    </div>
  );
}
