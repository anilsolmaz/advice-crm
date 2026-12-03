// components/crm/students/wat/WatContractPanel.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  FileSignature,
  Send,
  CheckCircle2,
  Clock,
  ExternalLink,
} from "lucide-react";
import {
  sendStudentContractInvite,
  updateContractStatus,
} from "@/actions/crm/templates";
import { formatDateTime } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";

export function WatContractPanel({
  studentId,
  studentName,
  contracts = [],
}: {
  studentId: string;
  studentName: string;
  contracts?: any[];
}) {
  const router = useRouter();
  const [signUrl, setSignUrl] = useState("");
  const [title, setTitle] = useState("Work & Travel Katılım Sözleşmesi");
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const latest = contracts[0] || null;

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg(null);
    setMsg(null);

    const trimmedUrl = signUrl.trim();
    if (!trimmedUrl) {
      setErrMsg("Lütfen geçerli bir PandaDoc / e-imza belge bağlantısı (tam URL) girin.");
      return;
    }
    try {
      const parsed = new URL(trimmedUrl);
      const isBarePandaDocRoot =
        parsed.hostname.toLowerCase().includes("pandadoc.com") &&
        (parsed.pathname === "/" || parsed.pathname === "");
      if (
        (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
        isBarePandaDocRoot
      ) {
        setErrMsg("Lütfen belgeye özel tam bir imza linki girin (ana sayfa linki geçersizdir).");
        return;
      }
    } catch {
      setErrMsg("Geçersiz URL formatı. Örnek: https://app.pandadoc.com/s/...");
      return;
    }

    startTransition(async () => {
      const res = await sendStudentContractInvite({
        studentId,
        title,
        signUrl: trimmedUrl,
        provider: "PANDADOC",
      });
      if (res.success) {
        setSignUrl("");
        setMsg(
          res.simulated
            ? "Sözleşme kaydı oluşturuldu (Simülasyon Modu: E-posta gönderimi için RESEND_API_KEY gereklidir)."
            : "Sözleşme imza bağlantısı öğrenciye e-posta ile gönderildi.",
        );
        setTimeout(() => setMsg(null), 5000);
        router.refresh();
      } else {
        setErrMsg(res.error || "Sözleşme daveti gönderilemedi.");
      }
    });
  }

  function handleMarkSigned(contractId: string) {
    setErrMsg(null);
    startTransition(async () => {
      const res = await updateContractStatus(contractId, "SIGNED", studentName);
      if (res.success) {
        setMsg("Sözleşme 'İmzalandı' olarak işaretlendi ve Zorunlu Belgeler senkronize edildi.");
        setTimeout(() => setMsg(null), 3500);
        router.refresh();
      } else {
        setErrMsg(res.error || "Sözleşme durumu güncellenemedi.");
      }
    });
  }

  return (
    <div className="rounded-2xl border border-indigo-200 bg-indigo-50/30 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSignature className="h-5 w-5 text-indigo-700" />
          <div>
            <h4 className="text-sm font-bold text-indigo-950">
              Online Sözleşme &amp; E-İmza (PandaDoc)
            </h4>
            <p className="text-[11px] text-indigo-800/80">
              PandaDoc sözleşme bağlantısını CRM üzerinden öğrenciye e-posta ile gönderin ve imza durumunu takip edin.
            </p>
          </div>
        </div>

        {latest ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold",
              latest.status === "SIGNED"
                ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                : "bg-amber-100 text-amber-800 border border-amber-200",
            )}
          >
            {latest.status === "SIGNED" ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> İmzalandı
              </>
            ) : (
              <>
                <Clock className="h-3.5 w-3.5" /> İmza Bekliyor (Gönderildi)
              </>
            )}
          </span>
        ) : (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">
            Henüz Gönderilmedi
          </span>
        )}
      </div>

      {errMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-800">
          ⚠ {errMsg}
        </div>
      )}

      {msg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800">
          ✓ {msg}
        </div>
      )}

      {latest && (
        <div className="rounded-xl bg-white border border-indigo-100 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-bold text-slate-900">{latest.title}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Gönderim: {latest.sentAt ? formatDateTime(latest.sentAt) : "—"}
              {latest.signedAt && ` · İmza: ${formatDateTime(latest.signedAt)}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {latest.signUrl && (
              <a
                href={latest.signUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
              >
                Linki Aç <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {latest.status !== "SIGNED" && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleMarkSigned(latest.id)}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
              >
                İmzalandı İşaretle
              </button>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleSend} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Sözleşme başlığı"
          className="sm:col-span-4 rounded-xl border border-slate-200 bg-white px-3 py-2"
        />
        <input
          type="url"
          required
          value={signUrl}
          onChange={(e) => setSignUrl(e.target.value)}
          placeholder="PandaDoc imza linki (https://app.pandadoc.com/s/...)"
          className="sm:col-span-5 rounded-xl border border-slate-200 bg-white px-3 py-2"
        />
        <button
          type="submit"
          disabled={isPending}
          className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-700 px-3 py-2 font-bold text-white hover:bg-indigo-800 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          {isPending ? "Gönderiliyor…" : "Sözleşme Gönder"}
        </button>
      </form>
    </div>
  );
}
