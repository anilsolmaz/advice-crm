// app/(crm)/settings/templates/EmailTemplatesClient.tsx
"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Mail,
  Save,
  Eye,
  Plus,
  ArrowLeft,
  CheckCircle2,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Code2,
} from "lucide-react";
import {
  updateEmailTemplate,
  createEmailTemplate,
} from "@/actions/crm/templates";
import { cn } from "@/lib/utils/cn";

export interface EmailTemplateRow {
  id: string;
  key: string;
  name: string;
  description: string | null;
  program: string | null;
  subject: string;
  body: string;
  variables: string[];
  isActive: boolean;
  updatedAt: string;
}

const SAMPLE_VARS: Record<string, string> = {
  fullName: "Efe Kaya",
  season: "2027",
  portalUrl: "https://portal.adviceyed.com/login",
  email: "efe.kaya@example.com",
  advisorName: "Harun Teke",
  missingFields: "• Pasaport Numarası\n• İngilizce Seviyesi\n• Acil Durum Telefonu",
  documentName: "Güncel Öğrenci Belgesi",
  advisorNote: "E-Devlet üzerinden barkodlu İngilizce belge yükleyebilirsiniz.",
  description: "Work & Travel 2027 Programı (2. Taksit)",
  amount: "1.000",
  currency: "USD",
  paidDate: "26.11.2026",
  receiptUrl: "https://crm.adviceyed.com/makbuz/demo",
  program: "Work & Travel",
  contractUrl: "https://app.pandadoc.com/s/ornek-sozlesme",
};

function renderPreview(text: string) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k) => SAMPLE_VARS[k] ?? `{{${k}}}`);
}

export function EmailTemplatesClient({
  initialTemplates,
}: {
  initialTemplates: EmailTemplateRow[];
}) {
  const [templates, setTemplates] = useState<EmailTemplateRow[]>(initialTemplates);
  const [selectedId, setSelectedId] = useState<string>(initialTemplates[0]?.id ?? "");
  const selected = templates.find((t) => t.id === selectedId) ?? templates[0];

  const [name, setName] = useState(selected?.name ?? "");
  const [subject, setSubject] = useState(selected?.subject ?? "");
  const [body, setBody] = useState(selected?.body ?? "");
  const [isActive, setIsActive] = useState(selected?.isActive ?? true);
  const [showPreview, setShowPreview] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newForm, setNewForm] = useState({
    key: "",
    name: "",
    description: "",
    subject: "",
    body: "Merhaba {{fullName}},\n\n...",
  });
  const [toast, setToast] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function selectTemplate(tpl: EmailTemplateRow) {
    setSelectedId(tpl.id);
    setName(tpl.name);
    setSubject(tpl.subject);
    setBody(tpl.body);
    setIsActive(tpl.isActive);
    setToast(null);
  }

  function insertVar(v: string) {
    setBody((prev) => `${prev}{{${v}}}`);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    startTransition(async () => {
      const res = await updateEmailTemplate({
        id: selected.id,
        name,
        subject,
        body,
        isActive,
      });
      if (res.success) {
        setTemplates((prev) =>
          prev.map((t) =>
            t.id === selected.id
              ? { ...t, name, subject, body, isActive, updatedAt: new Date().toISOString() }
              : t,
          ),
        );
        setToast("Şablon başarıyla kaydedildi ve canlı sisteme uygulandı.");
        setTimeout(() => setToast(null), 3000);
      } else {
        setToast(res.error || "Kayıt sırasında hata oluştu.");
      }
    });
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createEmailTemplate({
        ...newForm,
        variables: ["fullName", "advisorName", "portalUrl"],
      });
      if (res.success) {
        window.location.reload();
      } else {
        setToast(res.error || "Oluşturulamadı.");
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-900 mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Sistem Ayarlarına Dön
          </Link>
          <h1 className="text-xl font-bold text-brand-900 flex items-center gap-2">
            <Mail className="h-5 w-5 text-brand-700" />
            Otomatik E-Posta Şablonları Yönetimi
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Hoş geldin (Welcome), eksik bilgi, DS-160, belge ve makbuz e-postalarının metinlerini dilediğiniz zaman düzenleyin.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewModal(true)}
          className="flex items-center gap-1.5 rounded-xl bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 transition-colors shadow-sm"
        >
          <Plus className="h-4 w-4 text-sky-400" />
          Yeni Şablon Ekle
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left List */}
        <div className="lg:col-span-4 space-y-2">
          {templates.map((tpl) => {
            const active = tpl.id === selected?.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => selectTemplate(tpl)}
                className={cn(
                  "w-full text-left rounded-2xl border p-3.5 transition-all",
                  active
                    ? "border-brand-700 bg-brand-50/50 ring-1 ring-brand-700/20 shadow-sm"
                    : "border-slate-200 bg-white hover:border-slate-300",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold text-slate-400">
                    {tpl.key}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold",
                      tpl.isActive
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-slate-100 text-slate-500",
                    )}
                  >
                    {tpl.isActive ? "Aktif" : "Pasif"}
                  </span>
                </div>
                <p className="mt-1 text-xs font-bold text-slate-900">
                  {tpl.name}
                </p>
                {tpl.description && (
                  <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">
                    {tpl.description}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Editor */}
        {selected && (
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase text-brand-700">
                    ŞABLON KODU: {selected.key}
                  </span>
                  <h2 className="text-sm font-bold text-slate-900">
                    {selected.name}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsActive((v) => !v)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors",
                      isActive
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-slate-50 text-slate-500",
                    )}
                  >
                    {isActive ? (
                      <ToggleRight className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <ToggleLeft className="h-4 w-4 text-slate-400" />
                    )}
                    {isActive ? "Otomatik Gönderim Açık" : "Pasif"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowPreview((v) => !v)}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {showPreview ? "Düzenleyiciye Dön" : "Önizleme"}
                  </button>
                </div>
              </div>

              {showPreview ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase text-slate-400">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    Örnek Öğrenci Verisiyle Önizleme
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
                    <div className="border-b border-slate-100 pb-2">
                      <span className="text-[10px] font-bold uppercase text-slate-400">
                        Konu
                      </span>
                      <p className="text-sm font-bold text-slate-900">
                        {renderPreview(subject)}
                      </p>
                    </div>
                    <div className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                      {renderPreview(body)}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Şablon Adı
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-brand-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        E-Posta Konu Başlığı
                      </label>
                      <input
                        type="text"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        required
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-brand-700 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Variable Chips */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                      <Code2 className="h-3.5 w-3.5 text-brand-700" />
                      Dinamik Değişkenler (Tıklayarak metne ekleyin)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(selected.variables.length > 0
                        ? selected.variables
                        : ["fullName", "advisorName", "portalUrl"]
                      ).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => insertVar(v)}
                          className="rounded-lg border border-brand-200 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-brand-700 hover:bg-brand-600 hover:text-white transition-colors"
                        >
                          {`{{${v}}}`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      E-Posta İçeriği
                    </label>
                    <textarea
                      rows={11}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-200 p-3 font-sans text-xs leading-relaxed text-slate-800 focus:border-brand-700 focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={isPending}
                  className="flex items-center gap-1.5 rounded-xl bg-brand-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50 transition-colors shadow-sm"
                >
                  <Save className="h-4 w-4 text-sky-400" />
                  {isPending ? "Kaydediliyor…" : "Şablonu Kaydet"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* New Template Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Yeni E-Posta Şablonu Oluştur</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Şablon Kodu</label>
                  <input
                    required
                    placeholder="ORNEK_SABLON"
                    value={newForm.key}
                    onChange={(e) => setNewForm({ ...newForm, key: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Şablon Adı</label>
                  <input
                    required
                    placeholder="Oryantasyon Hatırlatma"
                    value={newForm.name}
                    onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Konu</label>
                <input
                  required
                  value={newForm.subject}
                  onChange={(e) => setNewForm({ ...newForm, subject: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">İçerik</label>
                <textarea
                  required
                  rows={5}
                  value={newForm.body}
                  onChange={(e) => setNewForm({ ...newForm, body: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 p-3 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-brand-900 px-4 py-2 text-xs font-bold text-white"
                >
                  Oluştur
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
