# Advice CRM & Öğrenci Portalı — Tasarım Sistemi (Design System)

Bu doküman, `public/advice-logo.svg` kurumsal kimliğinden türetilen **"Advice Executive Navy"** tasarım standardını tanımlar. Tüm CRM, Öğrenci Portalı, Kimlik Doğrulama (Auth) ve dış bağlantılar (`job-offer`, `veli-portali`) bu standartla uyumludur.

---

## 1. Marka Renk Paleti (`tailwind.config.js`)

### Ana Marka Rengi — Advice Navy (`brand-*`)
Logodaki ana lacivert (`#232C5B`) merkez alınarak oluşturulan skalanın kullanım kuralları:
- `brand-950` (`#0b0e21`): Giriş (Auth) arka plan gradyanı ve derin katmanlar
- `brand-900` (`#131835`): CRM Sidebar zemini, bildirim popover başlıkları, koyu hero gradyan başlangıcı
- `brand-800` (`#1b2248`): Hover durumları (`hover:bg-brand-800`), aktif alt menü vurguları
- `brand-700` (`#232c5b` — **Ana Marka Laciverti**): Birincil butonlar, aktif navigasyon öğeleri, input odak çerçeveleri (`focus:border-brand-700`), ana linkler
- `brand-600` (`#2b4282`): Focus ring / ikincil marka ikonları
- `brand-300` (`#8ea4d4`): Koyu sidebar üzerindeki ana ikonlar
- `brand-200` (`#bac7e5`): Input `focus:ring-brand-200`, hafif kenarlıklar
- `brand-50` (`#eef1f8`): Aktif sekme/menü arka planları, yumuşak marka rozetleri (`badge`)

### Marka Vurgu Rengi — Advice Crimson (`accent-*`)
Logodaki kırmızı (`#E21318`) yalnızca dikkat çekici mikro vurgular için ayrılmıştır (büyük kırmızı arka planlar kullanılmaz):
- `accent-500` (`#e21318`): Kart üst marka şeridi gradyan bitişi, okunmamış bildirim rozeti, Sidebar daraltılmış monogram göstergesi

### Nötr Zemin ve Metin Skalası (`slate-*`)
Tüm sistemde %100 `slate-*` skalası kullanılır (`gray-*` kullanılmaz):
- Sayfa zemini: `bg-slate-50` (`#f8fafc`)
- Kart & Modal zemini: `bg-white`
- Kenarlıklar: `border-slate-200` (kartlar), `border-slate-300` (form inputları), `border-slate-100` (bölücüler)
- Başlıklar: `text-slate-900` (veya marka vurgulu başlıklarda `text-brand-900`)
- Gövde metni: `text-slate-600` / `text-slate-700`
- İkincil / Açıklama metni: `text-slate-400` / `text-slate-500`

### Anlamsal (Semantik) Durum Renkleri
- **Başarı / Onaylı / Tahsil Edildi:** `emerald-50`, `emerald-200`, `emerald-600`, `emerald-700`
- **Uyarı / Beklemede / Takip:** `amber-50`, `amber-200`, `amber-500`, `amber-700`
- **Hata / Gecikmiş / Reddedildi / Çıkış:** `rose-50`, `rose-200`, `rose-500`, `rose-600`, `rose-700` (`red-*` yerine standart olarak `rose-*` kullanılır)
- **Bilgi / Birincil Etkileşim / Aktif Durum:** `brand-*` (`indigo-*` ve `blue-*` yerine kurumsal bütünlük için `brand-*` kullanılır)

---

## 2. Tipografi
- **Ana Font Ailesi:** `Plus Jakarta Sans` (`next/font/google`, `latin` + `latin-ext` Türkçe karakter desteği, ağırlıklar: `400, 500, 600, 700, 800`, CSS değişkeni `--font-sans`)
- **Monospace / Kod & Biniş Kartı Detayları:** Tailwind `font-mono`

---

## 3. Köşe Yuvarlaklıkları (Border Radius) & Bileşen Sınıfları (`app/globals.css`)
- **Kartlar, Hero Alanları ve Modallar:** `rounded-2xl`
- **Form Inputları, Birincil/İkincil Butonlar, Tablar:** `rounded-xl`
- **Küçük Rozetler, Tablo İçi Mini Butonlar:** `rounded-lg`

`app/globals.css` içinde tanımlı yeniden kullanılabilir yardımcı sınıflar:
- `.advice-card`: Standart beyaz kart (`rounded-2xl border border-slate-200 bg-white shadow-sm`)
- `.advice-btn-primary`: Standart lacivert buton (`bg-brand-700 hover:bg-brand-800 text-white rounded-xl`)
- `.advice-btn-secondary`: Standart beyaz/kenarlıklı buton (`border-slate-200 bg-white hover:bg-slate-50 rounded-xl`)
- `.advice-input`: Standart form alanı (`rounded-xl border-slate-300 bg-slate-50 focus:bg-white focus:border-brand-700 focus:ring-2 focus:ring-brand-200`)
- `.advice-label`: Standart form etiketi (`text-xs font-semibold text-slate-700`)
- `.advice-badge-brand`: Standart marka rozeti (`border-brand-200 bg-brand-50 text-brand-700 rounded-lg`)

---

## 4. Baskı / PDF İstisnaları
Aşağıdaki baskı ve A4 PDF şablonları izole tasarımlarını korur:
- `app/api/students/[id]/cv-pdf/route.ts`
- `app/api/students/[id]/receipt-pdf/route.ts`
- `components/cv/ExecutiveCvPreview.tsx`
