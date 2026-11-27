// lib/summer/constants.ts
import type { DocumentType } from "@prisma/client";

export const SUMMER_DOCS: {
  type: DocumentType;
  label: string;
  short: string;
  isUkvi: boolean;
}[] = [
  { type: "PASSPORT", label: "Pasaport", short: "Pas.", isUkvi: true },
  { type: "VISA_APPLICATION_FORM", label: "Vize evrakları", short: "Vize", isUkvi: true },
  { type: "CONSENT_FORM", label: "Muvafakatname (noter)", short: "Muv.", isUkvi: true },
  { type: "HEALTH_ALLERGY_FORM", label: "Sağlık & alerji formu", short: "Sağ.", isUkvi: false },
  { type: "TRAVEL_INSURANCE", label: "Seyahat sigortası", short: "Sig.", isUkvi: false },
  { type: "STUDENT_CERTIFICATE", label: "Öğrenci belgesi", short: "Öğr.", isUkvi: true },
  { type: "PHOTO_CONSENT", label: "Fotoğraf paylaşım izni", short: "Foto", isUkvi: false },
];

export const UKVI_DOC_TYPES: DocumentType[] = SUMMER_DOCS.filter((d) => d.isUkvi).map(
  (d) => d.type,
);

export const UKVI_STATUSES = [
  "Başlanmadı",
  "Form dolduruluyor",
  "Form gönderildi & ödendi",
  "Randevu alındı",
  "Biyometri verildi",
  "Onaylandı",
  "Reddedildi",
] as const;

export type SummerFormFieldDef = {
  key: string;
  label: string;
  type: "text" | "date" | "select" | "email" | "tel" | "textarea";
  required?: boolean;
  options?: string[];
};

export const SUMMER_FORM_SECTIONS: {
  title: string;
  fields: SummerFormFieldDef[];
}[] = [
  {
    title: "Öğrenci bilgileri",
    fields: [
      { key: "ad", label: "Adı", type: "text", required: true },
      { key: "soyad", label: "Soyadı", type: "text", required: true },
      { key: "tc", label: "TC kimlik no", type: "text", required: true },
      { key: "dtarih", label: "Doğum tarihi", type: "date", required: true },
      { key: "dyeri", label: "Doğum yeri (şehir)", type: "text", required: true },
      { key: "cinsiyet", label: "Cinsiyeti", type: "select", required: true, options: ["Kız", "Erkek"] },
      { key: "okul", label: "Okulu / kampüsü", type: "text", required: true },
      { key: "sinif", label: "Sınıfı", type: "select", required: true, options: ["5", "6", "7", "8", "Hazırlık", "9", "10", "11", "12"] },
      { key: "eposta", label: "Öğrencinin e-postası (varsa)", type: "email" },
      { key: "il", label: "İl", type: "text", required: true },
      { key: "ilce", label: "İlçe", type: "text", required: true },
      { key: "adres", label: "Ev adresi", type: "textarea", required: true },
      { key: "evDurum", label: "Evin durumu (vize formu soruyor)", type: "select", required: true, options: ["Ev sahibi", "Kiracı", "Diğer"] },
      { key: "evSure", label: "Bu adreste kaç yıldır oturuyorsunuz?", type: "text", required: true },
      { key: "saglik", label: "Hastalık veya alerji", type: "select", required: true, options: ["Yok", "Var"] },
      { key: "saglikAck", label: "Varsa açıklayınız", type: "text" },
      { key: "beden", label: "Sweatshirt bedeni", type: "select", options: ["XS", "S", "M", "L", "XL", "2XL", "3XL"] },
      { key: "miles", label: "Miles&Smiles no (varsa)", type: "text" },
    ],
  },
  {
    title: "Pasaport",
    fields: [
      { key: "ptur", label: "Pasaport türü", type: "select", required: true, options: ["Bordo", "Yeşil", "Gri", "Siyah", "Yok (çıkarılacak)"] },
      { key: "pno", label: "Pasaport no", type: "text" },
      { key: "pver", label: "Veriliş tarihi", type: "date" },
      { key: "pbit", label: "Geçerlilik bitiş tarihi", type: "date" },
      { key: "pmakam", label: "Veren makam", type: "text" },
      { key: "digerUyruk", label: "Başka uyruğu var mı?", type: "text" },
    ],
  },
  {
    title: "1. veli",
    fields: [
      { key: "v1yak", label: "Yakınlık", type: "select", required: true, options: ["Anne", "Baba", "Diğer"] },
      { key: "v1ad", label: "Adı", type: "text", required: true },
      { key: "v1soyad", label: "Soyadı", type: "text", required: true },
      { key: "v1dt", label: "Doğum tarihi", type: "date", required: true },
      { key: "v1uyruk", label: "Uyruğu", type: "text", required: true },
      { key: "v1tel", label: "Cep telefonu", type: "tel", required: true },
      { key: "v1mail", label: "E-posta", type: "email", required: true },
      { key: "v1meslek", label: "Mesleği / unvanı", type: "text", required: true },
      { key: "v1isyeri", label: "İş yeri adı", type: "text" },
      { key: "v1gelir", label: "Aylık net gelir (TL)", type: "text" },
      { key: "v1seyahat", label: "Çocukla birlikte İngiltere'ye gidecek mi?", type: "select", required: true, options: ["Hayır", "Evet"] },
    ],
  },
  {
    title: "2. veli",
    fields: [
      { key: "v2yak", label: "Yakınlık", type: "select", options: ["Baba", "Anne", "Diğer"] },
      { key: "v2ad", label: "Adı", type: "text" },
      { key: "v2soyad", label: "Soyadı", type: "text" },
      { key: "v2dt", label: "Doğum tarihi", type: "date" },
      { key: "v2uyruk", label: "Uyruğu", type: "text" },
      { key: "v2tel", label: "Cep telefonu", type: "tel" },
      { key: "v2mail", label: "E-posta", type: "email" },
      { key: "v2meslek", label: "Mesleği / unvanı", type: "text" },
    ],
  },
  {
    title: "İletişim ve sorumluluk",
    fields: [
      { key: "iletisim", label: "Bizimle iletişimde olacak kişi", type: "select", required: true, options: ["1. veli", "2. veli"] },
      { key: "odemeKisi", label: "Ödeme işlemleri için", type: "select", required: true, options: ["1. veli", "2. veli"] },
      { key: "vizeKisi", label: "Vize işlemleri için", type: "select", required: true, options: ["1. veli", "2. veli"] },
      { key: "masrafKim", label: "Seyahat masrafını kim karşılıyor?", type: "select", required: true, options: ["Anne ve baba", "Anne", "Baba", "Diğer"] },
    ],
  },
  {
    title: "Vize için seyahat geçmişi",
    fields: [
      { key: "ukOnce", label: "Son 10 yılda İngiltere'ye gitti mi / vize aldı mı?", type: "select", required: true, options: ["Hayır", "Evet"] },
      { key: "ukDetay", label: "Evetse: tarih, süre, amaç", type: "text" },
      { key: "seyahat5", label: "Son 10 yılda ABD, Kanada, Avustralya, İsviçre veya AB ülkeleri", type: "textarea" },
      { key: "vizeRed", label: "Herhangi bir ülkeden vize reddi var mı?", type: "select", required: true, options: ["Hayır", "Evet"] },
      { key: "vizeRedAck", label: "Evetse ülke, yıl ve neden", type: "text" },
    ],
  },
];

export function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("tr-TR")} ${currency}`;
  }
}

export function computeInstallmentState(inst: {
  isPaid: boolean;
  status: string;
  dueDate: string | Date;
}): "Ödendi" | "Bildirildi" | "Gecikti" | "Bekliyor" {
  if (inst.isPaid || inst.status === "PAID") return "Ödendi";
  if (inst.status === "NOTIFIED") return "Bildirildi";
  const due = new Date(inst.dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (due < today) return "Gecikti";
  return "Bekliyor";
}
