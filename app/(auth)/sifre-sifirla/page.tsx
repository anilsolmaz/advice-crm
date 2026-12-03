"use client";

import { useFormState, useFormStatus } from "react-dom";
import Link from "next/link";
import { ArrowLeft, Mail, CheckCircle, AlertCircle } from "lucide-react";
import { passwordResetAction, type ActionResult } from "@/lib/auth/actions";

type ResetState = ActionResult & { submitted?: boolean };

const initialState: ResetState = { success: false, error: "", submitted: false };

async function handlePasswordReset(
  prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const res = await passwordResetAction(prev, formData);
  return { ...res, submitted: true };
}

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
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          <span>İstek Gönderiliyor…</span>
        </>
      ) : (
        <span>Sıfırlama Bağlantısı Gönder</span>
      )}
    </button>
  );
}

export default function SifreSifirlaPage() {
  const [state, formAction] = useFormState(handlePasswordReset, initialState);

  const hasError = !state.success && "error" in state && Boolean(state.error);
  const isSubmitted = Boolean(state.submitted) && state.success && !hasError;

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 flex flex-col justify-center items-center p-4 font-sans">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none">
        <div
          className="absolute -top-32 -right-32 w-[500px] h-[500px] rounded-full opacity-30"
          style={{
            background:
              "radial-gradient(circle at 40% 40%, rgba(95, 125, 192, 0.25) 0%, rgba(35, 44, 91, 0.2) 45%, rgba(11, 14, 33, 0) 70%)",
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-brand-900 via-brand-700 to-accent-500" />
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3 border-b border-slate-100 pb-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/advice-logo.svg"
              alt="Advice Yurtdışı Eğitim"
              className="h-10 w-auto object-contain"
            />
            <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-0.5 text-[11px] font-semibold text-brand-700">
              <Mail className="h-3.5 w-3.5 text-brand-700" />
              <span>Şifre Sıfırlama</span>
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                Şifrenizi mi Unuttunuz?
              </h1>
              <p className="text-xs text-slate-500 leading-relaxed">
                Kayıtlı e-posta adresinizi girin. Size güvenli bir şifre sıfırlama bağlantısı ileteceğiz.
              </p>
            </div>
          </div>

          {hasError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
              <span>{state.error}</span>
            </div>
          )}

          {isSubmitted && !hasError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800">
              <CheckCircle className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              <div>
                <p className="font-bold text-emerald-900">Bağlantı Gönderildi</p>
                <p className="mt-1 text-emerald-700 leading-relaxed">
                  Şifre yenileme talimatları e-posta adresinize gönderildi. Lütfen gelen kutunuzu (ve spam klasörünü) kontrol edin.
                </p>
              </div>
            </div>
          )}

          <form action={formAction} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                E-Posta Adresi
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="ad.soyad@adviceyed.com"
                  className="w-full rounded-xl bg-slate-50 hover:bg-white focus:bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 border border-slate-300 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-200 transition-all"
                />
              </div>
            </div>

            <SubmitButton />
          </form>

          <div className="border-t border-slate-100 pt-4 flex items-center justify-between text-xs">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:text-brand-800 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Giriş Ekranına Dön
            </Link>
            <Link
              href="/kurumsal-giris"
              className="font-medium text-slate-500 hover:text-brand-700 hover:underline"
            >
              Kurumsal Giriş →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
