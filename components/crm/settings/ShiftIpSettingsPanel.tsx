// components/crm/settings/ShiftIpSettingsPanel.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Wifi,
  ShieldCheck,
  ShieldOff,
  Plus,
  X,
  Save,
  CheckCircle2,
  AlertCircle,
  Globe,
} from "lucide-react";
import { saveShiftIpPolicy } from "@/actions/crm/hr";
import type { ShiftIpPolicy } from "@/lib/security/shiftIpPolicy";
import { cn } from "@/lib/utils/cn";

interface Props {
  initialPolicy: ShiftIpPolicy;
  detectedClientIp: string | null;
}

export function ShiftIpSettingsPanel({
  initialPolicy,
  detectedClientIp,
}: Props) {
  const router = useRouter();
  const [policy, setPolicy] = useState<ShiftIpPolicy>(initialPolicy);
  const [ipInput, setIpInput] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAddIp(candidateRaw?: string) {
    const val = (candidateRaw ?? ipInput).trim();
    if (!val) return;
    setFeedback(null);

    if (policy.allowedIps.some((ip) => ip.toLowerCase() === val.toLowerCase())) {
      setFeedback({
        type: "error",
        message: "Bu IP veya CIDR aralığı listede zaten bulunuyor.",
      });
      return;
    }

    setPolicy((prev) => ({
      ...prev,
      allowedIps: [...prev.allowedIps, val],
    }));
    if (!candidateRaw) {
      setIpInput("");
    }
  }

  function handleRemoveIp(target: string) {
    setFeedback(null);
    setPolicy((prev) => ({
      ...prev,
      allowedIps: prev.allowedIps.filter((ip) => ip !== target),
    }));
  }

  function handleSave() {
    setFeedback(null);
    startTransition(async () => {
      const res = await saveShiftIpPolicy(policy);
      if (res.success && res.policy) {
        setPolicy(res.policy);
        setFeedback({
          type: "success",
          message: res.policy.enabled
            ? "Ofis IP kısıtlaması kaydedildi ve aktif edildi."
            : "Ayarlar kaydedildi. IP kısıtlaması şu an devre dışı.",
        });
        router.refresh();
      } else {
        setFeedback({
          type: "error",
          message: res.error || "Ayarlar kaydedilirken hata oluştu.",
        });
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 shadow-sm",
          policy.enabled
            ? "border-emerald-200 bg-emerald-50/70"
            : "border-slate-200 bg-white",
        )}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border",
              policy.enabled
                ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-700",
            )}
          >
            {policy.enabled ? (
              <ShieldCheck className="h-5 w-5" />
            ) : (
              <ShieldOff className="h-5 w-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-extrabold text-slate-900">
                Ofis IP Kısıtlaması Durumu
              </h2>
              <span
                className={cn(
                  "rounded-lg border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide",
                  policy.enabled
                    ? "border-emerald-200 bg-emerald-100 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-800",
                )}
              >
                {policy.enabled ? "AKTİF" : "DEVRE DIŞI"}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 max-w-2xl">
              {policy.enabled
                ? "Personel mesai başlatma işlemleri yalnızca aşağıda izin verilen ofis IP adreslerinden gerçekleştirilebilir."
                : "Kısıtlama şu an devre dışı: danışmanlar herhangi bir ağdan mesai başlatabilir. Güvenlik denetimi için mesai başlangıç/bitiş IP adresleri yine de kaydedilmeye devam eder."}
            </p>
          </div>
        </div>

        {/* Master Toggle */}
        <label className="inline-flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
          <span className="text-xs font-bold text-slate-700">
            IP Kısıtlamasını Etkinleştir
          </span>
          <input
            type="checkbox"
            checked={policy.enabled}
            onChange={(e) => {
              setFeedback(null);
              setPolicy((prev) => ({ ...prev, enabled: e.target.checked }));
            }}
            className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
          />
        </label>
      </div>

      {/* Main Config Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Allowed IPs */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Wifi className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  İzin Verilen Ofis IP Adresleri
                </h3>
                <p className="text-xs text-slate-500">
                  Tekil IPv4/IPv6 adresi veya CIDR bloğu (/24 vb.) tanımlayabilirsiniz.
                </p>
              </div>
            </div>
          </div>

          {/* Detected IP Box */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200/70 bg-brand-50/50 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Globe className="h-4 w-4 text-brand-700 shrink-0" />
              <div className="text-xs">
                <span className="text-slate-600 font-medium">
                  Şu an algılanan bağlantınız:{" "}
                </span>
                <span className="font-mono font-bold text-brand-900">
                  {detectedClientIp || "Algılanamadı (Yerel ağ)"}
                </span>
              </div>
            </div>
            {detectedClientIp && (
              <button
                type="button"
                onClick={() => handleAddIp(detectedClientIp)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-white px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-50 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Mevcut IP&apos;mi Ekle
              </button>
            )}
          </div>

          {/* Add IP Form */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={ipInput}
              onChange={(e) => setIpInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddIp();
                }
              }}
              placeholder="Örn: 85.105.12.34 veya 195.142.10.0/24"
              className="flex-1 min-w-[220px] rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-mono text-slate-900 focus:border-brand-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
            <button
              type="button"
              onClick={() => handleAddIp()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-800 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Ekle
            </button>
          </div>

          {/* IP Chips */}
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-700">
              Tanımlı IP Listesi ({policy.allowedIps.length})
            </p>
            {policy.allowedIps.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center text-xs text-slate-400">
                Henüz ofis IP adresi eklenmedi. Ofisin sabit IP adresi belirlendiğinde buradan ekleyip kısıtlamayı aktifleştirebilirsiniz.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {policy.allowedIps.map((ip) => (
                  <span
                    key={ip}
                    className="inline-flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 font-mono text-xs font-bold text-brand-800"
                  >
                    {ip}
                    <button
                      type="button"
                      onClick={() => handleRemoveIp(ip)}
                      aria-label={`${ip} adresini kaldır`}
                      className="rounded p-0.5 text-brand-500 hover:bg-brand-100 hover:text-rose-600 transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Policy Rules */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Politika Kuralları
              </h3>
              <p className="text-xs text-slate-500">
                Kısıtlama aktif olduğunda uygulanacak istisnalar
              </p>
            </div>

            <label className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={policy.exemptAdmins}
                onChange={(e) =>
                  setPolicy((prev) => ({
                    ...prev,
                    exemptAdmins: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
              />
              <div>
                <p className="text-xs font-bold text-slate-800">
                  Yöneticileri (ADMIN) muaf tut
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Önerilen: Yöneticiler ofis dışından da mesai kaydı açabilir ve kilitlenmez.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={policy.allowRemoteWithoutIp}
                onChange={(e) =>
                  setPolicy((prev) => ({
                    ...prev,
                    allowRemoteWithoutIp: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
              />
              <div>
                <p className="text-xs font-bold text-slate-800">
                  Evden (Remote) mesaiye ofis dışı izin ver
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Kapalı tutulursa danışmanlar dışarıdan &quot;Evden Başlat&quot; ile de mesai açamaz.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={policy.enforceOnEndShift}
                onChange={(e) =>
                  setPolicy((prev) => ({
                    ...prev,
                    enforceOnEndShift: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
              />
              <div>
                <p className="text-xs font-bold text-slate-800">
                  Mesai bitirirken de IP kontrolü yap
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Kapalıysa danışman ofisten çıkınca yoldan mesaisini sonlandırabilir.
                </p>
              </div>
            </label>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100">
            {feedback && (
              <div
                className={cn(
                  "flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold",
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

            <button
              type="button"
              disabled={isPending}
              onClick={handleSave}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-800 disabled:opacity-50 transition-colors"
            >
              <Save className="h-4 w-4" />
              {isPending ? "Kaydediliyor…" : "IP Güvenlik Ayarlarını Kaydet"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
