// app/veli-portali/[token]/ParentOtpGate.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, MessageSquare, ArrowRight } from "lucide-react";
import {
  requestParentPortalOtp,
  verifyParentPortalOtp,
} from "@/actions/crm/summer";

export function ParentOtpGate({
  portalToken,
  guardianName,
  maskedPhone,
}: {
  portalToken: string;
  guardianName: string;
  maskedPhone: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"REQUEST" | "VERIFY">("REQUEST");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRequestCode() {
    setErr(null);
    setMsg(null);
    startTransition(async () => {
      const res = await requestParentPortalOtp(portalToken);
      if (res.success) {
        setStep("VERIFY");
        setMsg(
          res.simulated
            ? `Doğrulama kodu oluşturuldu (${res.maskedPhone || maskedPhone}). Simülasyon modunda sunucu logundan kontrol edebilirsiniz.`
            : `${res.maskedPhone || maskedPhone} numarasına 6 haneli doğrulama kodu SMS olarak gönderildi.`,
        );
      } else {
        setErr(res.error || "Doğrulama kodu gönderilemedi.");
      }
    });
  }

  function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    startTransition(async () => {
      const res = await verifyParentPortalOtp(portalToken, code);
      if (res.success) {
        router.refresh();
      } else {
        setErr(res.error || "Doğrulama başarısız.");
      }
    });
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 shrink-0">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">
              Veli Portalı Güvenlik Doğrulaması
            </h1>
            <p className="text-xs text-slate-500">
              Sayın {guardianName}, öğrenci belgelerine erişmek için SMS doğrulaması gereklidir.
            </p>
          </div>
        </div>

        {err && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
            {err}
          </div>
        )}

        {msg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
            {msg}
          </div>
        )}

        {step === "REQUEST" ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 text-xs text-slate-600">
              Kayıtlı telefon numaranız: <strong className="text-slate-900">{maskedPhone}</strong>
            </div>
            <button
              type="button"
              disabled={isPending}
              onClick={handleRequestCode}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
            >
              <MessageSquare className="h-4 w-4 text-sky-400" />
              {isPending ? "Gönderiliyor..." : "SMS Doğrulama Kodu Gönder"}
            </button>
          </div>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                6 Haneli SMS Kodu
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="Örn: 482910"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-center font-mono text-base font-bold tracking-widest text-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={isPending || code.length !== 6}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <span>{isPending ? "Doğrulanıyor..." : "Doğrula ve Giriş Yap"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={handleRequestCode}
              className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Kodu tekrar gönder
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
