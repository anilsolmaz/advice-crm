// app/(auth)/kurumsal-giris/page.tsx
"use client";

import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import Link from "next/link";
import {
  AlertCircle,
  Loader2,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { loginAction } from "@/lib/auth/actions";
import type { ActionResult } from "@/lib/auth/actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-xl py-2.5 px-4 font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:pointer-events-none bg-brand-700 hover:bg-brand-800 text-white shadow-md"
    >
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin text-white" />
          <span>Giriş Yapılıyor…</span>
        </>
      ) : (
        <>
          <span>Giriş Yap</span>
          <ArrowRight className="h-4 w-4 text-brand-200" />
        </>
      )}
    </button>
  );
}

const initialState: ActionResult = { success: false, error: "" };

export default function CorporateLoginPage() {
  const [state, formAction] = useFormState(loginAction, initialState);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const hasError = !state.success && !!state.error;

  return (
    <div className="relative min-h-screen w-full bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 flex flex-col items-center justify-center p-4 font-sans">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none">
        <div
          className="absolute -top-32 -right-32 w-[500px] h-[500px] rounded-full opacity-30"
          style={{
            background:
              "radial-gradient(circle at 40% 40%, rgba(95, 125, 192, 0.25) 0%, rgba(35, 44, 91, 0.2) 45%, rgba(11, 14, 33, 0) 70%)",
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200">
        <div className="h-1.5 w-full bg-gradient-to-r from-brand-900 via-brand-700 to-accent-500" />
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3 border-b border-slate-100 pb-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/advice-logo.svg"
              alt="Advice Yurtdışı Eğitim"
              className="h-10 w-auto object-contain"
            />
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-0.5 text-[11px] font-semibold text-brand-700">
                <ShieldCheck className="h-3.5 w-3.5 text-brand-700" />
                <span>Kurumsal Yönetim &amp; Danışman Paneli</span>
              </div>
            </div>
          </div>

          <form action={formAction} className="space-y-4">
            {hasError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                <span>{state.error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Kurumsal E-Posta
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  type="email"
                  name="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="isim@adviceyed.com"
                  className="w-full rounded-xl bg-slate-50 hover:bg-white focus:bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 border border-slate-300 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-200 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">
                  Şifre
                </label>
                <Link
                  href="/sifre-sifirla"
                  className="text-xs font-semibold text-brand-700 hover:underline"
                >
                  Şifremi Unuttum
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  type="password"
                  name="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bg-slate-50 hover:bg-white focus:bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 border border-slate-300 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-200 transition-all"
                />
              </div>
            </div>

            <SubmitButton />
          </form>

          <div className="border-t border-slate-100 pt-4 text-center">
            <Link
              href="/login"
              className="text-xs font-medium text-slate-500 hover:text-brand-700 hover:underline"
            >
              Öğrenci Portalı Girişi →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
