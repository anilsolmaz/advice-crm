// lib/notifications/emailTemplates.ts
// ─────────────────────────────────────────────────────────────────────────────
// Fetches editable EmailTemplate records from PostgreSQL, interpolates
// {{variable}} placeholders, and dispatches via the unified notificationEngine.
// ─────────────────────────────────────────────────────────────────────────────
import { prisma } from "@/lib/prisma";
import { sendNotification } from "@/lib/notifications/notificationEngine";

const FALLBACK_TEMPLATES: Record<
  string,
  { subject: string; body: string }
> = {
  WAT_WELCOME: {
    subject: "Advice Work & Travel Ailesine Hoş Geldin {{fullName}}!",
    body: "Merhaba {{fullName}},\n\nAdvice Yurtdışı Eğitim Work & Travel {{season}} sezonuna kaydın tamamlandı. Portal girişin: {{portalUrl}}\n\nDanışmanın: {{advisorName}}",
  },
  MISSING_PROFILE_INFO: {
    subject: "Profilinde Eksik Bilgiler Var — Lütfen Tamamla ({{fullName}})",
    body: "Merhaba {{fullName}},\n\nAşağıdaki alanları Öğrenci Portalından ({{portalUrl}}) doldurmanı rica ederiz:\n{{missingFields}}\n\nDanışmanın: {{advisorName}}",
  },
  DS160_REMINDER: {
    subject: "Hatırlatma: DS-160 Vize Bilgi Formunu Doldurmalısın",
    body: "Merhaba {{fullName}},\n\nLütfen Öğrenci Portalı ({{portalUrl}}) üzerinden DS-160 bilgi formunu doldur.\n\nDanışmanın: {{advisorName}}",
  },
  DOCUMENT_REQUEST: {
    subject: "Belge Yükleme Talebi: {{documentName}}",
    body: "Merhaba {{fullName}},\n\nLütfen '{{documentName}}' belgeni Öğrenci Portalı ({{portalUrl}}) → Belgelerim bölümünden yükle.\nNot: {{advisorNote}}\n\nDanışmanın: {{advisorName}}",
  },
  PAYMENT_RECEIPT: {
    subject: "Ödeme Makbuzun Hazır — {{amount}} {{currency}}",
    body: "Merhaba {{fullName}},\n\n{{description}} kapsamındaki {{amount}} {{currency}} ödemen onaylandı ({{paidDate}}).\nMakbuz: {{receiptUrl}}",
  },
  CONTRACT_INVITE: {
    subject: "Katılım Sözleşmen İmzaya Hazır — Advice Yurtdışı Eğitim",
    body: "Merhaba {{fullName}},\n\n{{program}} sözleşmeni imzalamak için bağlantı:\n{{contractUrl}}\n\nDanışmanın: {{advisorName}}",
  },
};

export function interpolateTemplate(
  text: string,
  vars: Record<string, string | number | null | undefined>,
): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const val = vars[key];
    return val !== undefined && val !== null ? String(val) : "";
  });
}

export async function renderEmailTemplate(
  key: string,
  vars: Record<string, string | number | null | undefined>,
): Promise<{ subject: string; body: string; isActive: boolean }> {
  const tpl = await prisma.emailTemplate.findUnique({ where: { key } });
  const fallback = FALLBACK_TEMPLATES[key] ?? {
    subject: "Advice Yurtdışı Eğitim Bilgilendirme",
    body: "",
  };

  const subjectRaw = tpl?.subject ?? fallback.subject;
  const bodyRaw = tpl?.body ?? fallback.body;

  return {
    subject: interpolateTemplate(subjectRaw, vars),
    body: interpolateTemplate(bodyRaw, vars),
    isActive: tpl ? tpl.isActive : true,
  };
}

export async function sendTemplatedEmail(params: {
  templateKey: string;
  to: { name: string; email: string; phone?: string };
  vars: Record<string, string | number | null | undefined>;
  force?: boolean;
}) {
  const rendered = await renderEmailTemplate(params.templateKey, params.vars);
  if (!rendered.isActive && !params.force) {
    return { success: false, skipped: true, error: "Şablon pasif durumda." };
  }

  const res = await sendNotification({
    to: params.to,
    subject: rendered.subject,
    content: rendered.body,
    channel: "EMAIL",
  });

  return { ...res, subject: rendered.subject, body: rendered.body };
}
