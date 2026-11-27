// app/veli-portali/[token]/ParentPortalClient.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Upload,
  FileSignature,
  CreditCard,
  ClipboardList,
  X,
} from "lucide-react";
import {
  SUMMER_FORM_SECTIONS,
  computeInstallmentState,
  formatMoney,
} from "@/lib/summer/constants";
import {
  signSummerContractByParent,
  notifyPaymentByParent,
  uploadSummerDocumentByParent,
  saveSummerApplicationForm,
} from "@/actions/crm/summer";
import { formatDate } from "@/lib/utils/date";

interface Props {
  portalToken: string;
  registrationId: string;
  studentId: string;
  studentName: string;
  guardianName: string;
  programName: string;
  programPlace: string;
  programDates: string;
  programStartDate: string;
  totalAmount: number;
  currency: string;
  contractSigned: boolean;
  contractSignedBy: string | null;
  formSubmittedAt: string | null;
  initialForm: Record<string, string> | null;
  installments: {
    id: string;
    sequence: number;
    amount: number;
    currency: string;
    dueDate: string;
    status: string;
    isPaid: boolean;
  }[];
  docs: {
    type: any;
    label: string;
    status: "APPROVED" | "PENDING" | "REVISION_REQUESTED" | "MISSING";
    rejectionReason: string | null;
  }[];
}

export function ParentPortalClient(props: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [signerName, setSignerName] = useState(props.guardianName);
  const [kvkkOk, setKvkkOk] = useState(false);
  const [photoOk, setPhotoOk] = useState(false);
  const [contractRead, setContractRead] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formDraft, setFormDraft] = useState<Record<string, string>>(
    props.initialForm || {
      ad: props.studentName.split(" ")[0] || "",
      soyad: props.studentName.split(" ").slice(1).join(" ") || "",
    },
  );
  const [toast, setToast] = useState<string | null>(null);

  const daysLeft = Math.max(
    0,
    Math.round(
      (new Date(props.programStartDate).getTime() - Date.now()) / 86400000,
    ),
  );
  const paid = props.installments
    .filter((i) => i.isPaid)
    .reduce((s, i) => s + i.amount, 0);
  const nextInst = props.installments.find((i) => !i.isPaid) || null;
  const lateCount = props.installments.filter(
    (i) => computeInstallmentState(i) === "Gecikti",
  ).length;
  const missingDocs = props.docs.filter((d) => d.status !== "APPROVED");

  function showToast(m: string) {
    setToast(m);
    setTimeout(() => setToast(null), 3500);
  }

  async function handleDocUpload(docType: any, file: File) {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("studentId", props.studentId);
    fd.append("docType", docType);
    const up = await fetch("/api/upload", { method: "POST", body: fd });
    const json = await up.json();
    if (json.success && json.fileUrl) {
      await uploadSummerDocumentByParent({
        portalToken: props.portalToken,
        registrationId: props.registrationId,
        docType,
        fileName: file.name,
        fileUrl: json.fileUrl,
      });
      showToast("Evrakınız yüklendi, ekip kontrolüne iletildi.");
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-3 font-sans">
      <div className="mx-auto max-w-md rounded-3xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="bg-[#0f172a] px-6 py-6 text-white">
          <p className="text-[11px] font-bold uppercase tracking-widest text-sky-400">
            Advice Yaz Okulları · Veli Portalı
          </p>
          <h1 className="mt-1 text-xl font-extrabold">
            Merhaba {props.guardianName.split(" ")[0]}
          </h1>
          <p className="text-xs text-slate-300 mt-0.5">
            {props.studentName} · {props.programName}
          </p>
        </div>

        <div className="p-5 space-y-4">
          {toast && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
              ✓ {toast}
            </div>
          )}

          {/* Countdown */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400">
                Kalkışa Kalan
              </span>
              <p className="text-2xl font-black text-[#0f172a]">
                {daysLeft} gün
              </p>
            </div>
            <div className="text-right text-xs text-slate-600">
              <p className="font-bold text-slate-900">{props.programPlace}</p>
              <p>{props.programDates}</p>
            </div>
          </div>

          {/* Checklist */}
          <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5 text-xs">
            <h2 className="font-bold text-slate-900">Yapılacaklar</h2>
            <TodoRow
              done={props.contractSigned}
              text={
                props.contractSigned
                  ? "Katılım sözleşmesi imzalandı"
                  : "Katılım sözleşmesi imzanızı bekliyor"
              }
            />
            <TodoRow
              done={Boolean(props.formSubmittedAt)}
              text={
                props.formSubmittedAt
                  ? "Başvuru & vize formu gönderildi"
                  : "Başvuru & vize formunu doldurun"
              }
            />
            <TodoRow
              done={missingDocs.length === 0}
              text={
                missingDocs.length === 0
                  ? "Evraklar tamam"
                  : `${missingDocs.length} evrak eksik veya kontrolde`
              }
            />
            <TodoRow
              done={lateCount === 0}
              text={
                lateCount === 0
                  ? "Ödemeler güncel"
                  : `${lateCount} gecikmiş taksit bulunuyor`
              }
            />
          </div>

          {/* Application & Visa Form */}
          <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <ClipboardList className="h-4 w-4 text-blue-600" />
              Başvuru &amp; Vize Formu
            </div>
            <p className="text-[11px] text-slate-500">
              Öğrenci, pasaport, veli ve seyahat geçmişi bilgileri. Vize başvurusu bu bilgilerle yapılır.
            </p>
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="w-full rounded-xl bg-[#0f172a] py-2.5 font-bold text-white hover:bg-[#1e3a8a]"
            >
              {props.formSubmittedAt ? "Bilgileri Güncelle" : "Formu Doldur"}
            </button>
          </div>

          {/* Contract Signing */}
          {!props.contractSigned && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await signSummerContractByParent({
                    portalToken: props.portalToken,
                    registrationId: props.registrationId,
                    signerName,
                    kvkkAccepted: kvkkOk,
                    photoConsentAccepted: photoOk,
                  });
                  if (res.success) {
                    showToast("Sözleşmeniz başarıyla imzalandı.");
                    router.refresh();
                  } else {
                    alert(res.error);
                  }
                });
              }}
              className="rounded-2xl border border-indigo-200 bg-indigo-50/30 p-4 space-y-3 text-xs"
            >
              <div className="flex items-center gap-2 font-bold text-indigo-950">
                <FileSignature className="h-4 w-4 text-indigo-600" />
                Katılım Sözleşmesini İmzala
              </div>
              <input
                required
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Ad Soyad (Dijital İmza)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
              />
              <label className="flex items-start gap-2 text-[11px] text-slate-700">
                <input
                  type="checkbox"
                  required
                  checked={contractRead}
                  onChange={(e) => setContractRead(e.target.checked)}
                  className="mt-0.5"
                />
                Katılım sözleşmesini okudum ve kabul ediyorum.
              </label>
              <label className="flex items-start gap-2 text-[11px] text-slate-700">
                <input
                  type="checkbox"
                  required
                  checked={kvkkOk}
                  onChange={(e) => setKvkkOk(e.target.checked)}
                  className="mt-0.5"
                />
                KVKK aydınlatma ve açık rıza metnini onaylıyorum.
              </label>
              <label className="flex items-start gap-2 text-[11px] text-slate-700">
                <input
                  type="checkbox"
                  checked={photoOk}
                  onChange={(e) => setPhotoOk(e.target.checked)}
                  className="mt-0.5"
                />
                Program süresince çekilen fotoğraf/videoların veli paylaşım grubunda kullanılmasına izin veriyorum (opsiyonel).
              </label>
              <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-xl bg-indigo-700 py-2.5 font-bold text-white hover:bg-indigo-800"
              >
                {isPending ? "İmzalanıyor…" : "Sözleşmeyi İmzala"}
              </button>
            </form>
          )}

          {/* Documents Upload */}
          {missingDocs.length > 0 && (
            <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5 text-xs">
              <h2 className="font-bold text-slate-900">Evraklar</h2>
              <div className="divide-y divide-slate-100">
                {missingDocs.map((d) => (
                  <div
                    key={d.type}
                    className="py-2 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">{d.label}</p>
                      {d.status === "PENDING" && (
                        <p className="text-[10px] text-amber-600">
                          Kontrol ediliyor
                        </p>
                      )}
                      {d.status === "REVISION_REQUESTED" && (
                        <p className="text-[10px] text-rose-600">
                          {d.rejectionReason || "Yeniden yükleyiniz"}
                        </p>
                      )}
                    </div>
                    {d.status === "PENDING" ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        Gönderildi
                      </span>
                    ) : (
                      <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white">
                        <Upload className="h-3 w-3" /> Yükle
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleDocUpload(d.type, f);
                          }}
                        />
                      </label>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Payments */}
          <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold text-slate-900">
                <CreditCard className="h-4 w-4 text-emerald-600" />
                Ödemeler
              </span>
              <span className="font-bold text-slate-600">
                {formatMoney(paid, props.currency)} /{" "}
                {formatMoney(props.totalAmount, props.currency)}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-emerald-500"
                style={{
                  width: `${Math.min(100, (paid / Math.max(1, props.totalAmount)) * 100)}%`,
                }}
              />
            </div>

            {nextInst ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <strong className="text-slate-900">
                    {nextInst.sequence}. Taksit ·{" "}
                    {formatMoney(nextInst.amount, nextInst.currency)}
                  </strong>
                  <span className="text-[11px] text-slate-500">
                    Vade: {formatDate(nextInst.dueDate)}
                  </span>
                </div>
                <p className="text-[10px] font-mono text-slate-500">
                  IBAN: TR89 0006 2000 0000 0009 8765 43 · Açıklama:{" "}
                  {props.studentName}
                </p>
                {computeInstallmentState(nextInst) === "Bildirildi" ? (
                  <p className="rounded-lg bg-violet-100 py-2 text-center font-bold text-violet-800">
                    Ödeme bildiriminiz kontrol ediliyor
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await notifyPaymentByParent({
                          portalToken: props.portalToken,
                          installmentId: nextInst.id,
                        });
                        showToast("Ödeme bildiriminiz ekibe iletildi.");
                        router.refresh();
                      })
                    }
                    className="w-full rounded-xl bg-emerald-600 py-2.5 font-bold text-white hover:bg-emerald-700"
                  >
                    Ödemeyi Yaptım, Bildir
                  </button>
                )}
              </div>
            ) : (
              <p className="font-bold text-emerald-700">
                ✓ Tüm ödemeler tamamlandı.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3">
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between bg-[#0f172a] px-4 py-3 text-white">
              <h3 className="text-xs font-bold">Başvuru &amp; Vize Formu</h3>
              <button type="button" onClick={() => setShowForm(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  await saveSummerApplicationForm({
                    registrationId: props.registrationId,
                    data: formDraft,
                    submittedBy: props.guardianName,
                    portalToken: props.portalToken,
                  });
                  setShowForm(false);
                  showToast("Formunuz kaydedildi.");
                  router.refresh();
                });
              }}
              className="flex-1 overflow-y-auto p-4 space-y-4 text-xs"
            >
              {SUMMER_FORM_SECTIONS.map((sec) => (
                <div key={sec.title} className="space-y-2">
                  <h4 className="font-bold text-[#1e3a8a] uppercase text-[10px] border-b pb-1">
                    {sec.title}
                  </h4>
                  {sec.fields.map((f) => (
                    <div key={f.key}>
                      <label className="mb-1 block font-semibold text-slate-700">
                        {f.label}
                      </label>
                      {f.type === "select" ? (
                        <select
                          value={formDraft[f.key] || ""}
                          onChange={(e) =>
                            setFormDraft({ ...formDraft, [f.key]: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                        >
                          <option value="">Seçiniz</option>
                          {f.options?.map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      ) : f.type === "textarea" ? (
                        <textarea
                          rows={2}
                          value={formDraft[f.key] || ""}
                          onChange={(e) =>
                            setFormDraft({ ...formDraft, [f.key]: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-200 p-2"
                        />
                      ) : (
                        <input
                          type={f.type}
                          value={formDraft[f.key] || ""}
                          onChange={(e) =>
                            setFormDraft({ ...formDraft, [f.key]: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-2"
                        />
                      )}
                    </div>
                  ))}
                </div>
              ))}
              <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-xl bg-[#0f172a] py-2.5 font-bold text-white"
              >
                {isPending ? "Kaydediliyor…" : "Formu Kaydet & Gönder"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function TodoRow({ done, text }: { done: boolean; text: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <CheckCircle2
        className={`h-4 w-4 shrink-0 ${done ? "text-emerald-500" : "text-slate-300"}`}
      />
      <span className={done ? "text-slate-500 line-through" : "font-semibold text-slate-800"}>
        {text}
      </span>
    </div>
  );
}
