# Advice CRM & Öğrenci Portalı — Work and Travel (WAT) Canlıya Geçiş Denetim Raporu

**Denetim Tarihi:** 3 Aralık 2026  
**Denetim Kapsamı:** Tam kod tabanı (Next.js App Router, Server Actions, API Route Handler'lar, Middleware, Prisma Şeması ve Öğrenci/Personel Arayüzleri) — **Salt Okunur Denetim**  
**Öncelik:** Work and Travel (WAT) modülünün hatasız ve güvenli şekilde canlıya (production) alınması.

---

## Özet Tablo

| Öncelik Kategorisi | Madde Sayısı | Açıklama |
| :--- | :---: | :--- |
| **1. [KRİTİK - CANLIYA ENGEL]** | **15** | Güvenlik açıkları (Auth bypass, RBAC/IDOR), veri bozulması/mükerrer finans kaydı, kırık akışlar ve WAT sürecini kilitleyen hatalar |
| **2. [UX & SÜREÇ İYİLEŞTİRMESİ]** | **10** | Tekrarlanan öğrenci/personel sayfaları, ilk 5 saniye netlik eksikleri, WAT domain akışı kopuklukları |
| **3. [ERTELENEBİLİR / FAZ 2]** | **7** | WAT dışı modüllerin arayüzden gizlenmesi, ölü kod/dosya temizliği ve canlı sonrası otomasyonlar |
| **TOPLAM** | **32** | — |

### 5 Denetim Başlığına Kısa Genel Bakış
1. **Yetkilendirme (RBAC) & Güvenlik:** `advice_session` JWT doğrulaması yanında imzasız `x-user-id` / `x-user-role` çerez fallback'leri ciddi yetki yükseltme açığı yaratmaktadır. Ayrıca `requireStaff()` korumasının `ACCOUNTING` ve `ADVISOR` sınırlarını ayırmaması ve danışmanlar arası `allowedPrograms`/öğrenci izolasyonu olmaması önemli yatay/dikey RBAC açıklarıdır.
2. **Kırık Linkler & Ölü Kod:** `/sifre-sifirla` açılışta sahte başarı mesajı vermekte ve var olmayan `/sifre-guncelle` sayfasına yönlendirmektedir; `/leads?tab=overdue`, `/leads?search=...`, `/information-hub?article=...` ve `/summer-camp?reg=...` query parametreleri hedef sayfalarda okunmamaktadır; 3 kullanılmayan bileşen ve 5 kullanılmayan server action bulunmaktadır.
3. **WAT Süreç Mantığı (Domain Logic):** `advanceWatStep` 3. adımda string kolona `Date` yazmaya çalışarak patlamaktadır; `buildProgramSteps` veritabanında olmayan `visaAppointmentDate` ve `orientationCompleted` alanlarını okumaktadır; evrak/ödeme ön koşulu (gating) ile vize reddi (`VISA_DENIED`) / iade kapatma akışı yoktur.
4. **UX & Tekrar Eden Yapılar:** Öğrenci portalında evrak yükleme 3 farklı yerde (`/anasayfa`, `/belgelerim`, `/programim`), DS-160 formu ise 2 yerde (`/ds160`, `/programim`) tekrarlanmaktadır. Öğrencinin ilk 5 saniyede "Toplam kalan borcum ne kadar?" sorusunun cevabı Anasayfa KPI kartında gösterilmemektedir.
5. **Canlıya Geçiş Stratejisi:** Önce Bölüm 1'deki kritik güvenlik, veri tutarlılığı ve WAT kırılmaları giderilmeli; ardından Bölüm 2'deki öğrenci sadeleştirmeleri yapılmalı ve Bölüm 3 kapsamında diğer programlar koddan silinmeden arayüzden gizlenmelidir.

---

## 1. [KRİTİK - CANLIYA ENGEL]

- [x] **İmzasız Cookie (`x-user-id` / `x-user-role`) ile Kimlik Doğrulama Atlatma ve Yetki Yükseltme (Critical Auth Bypass)**
  - **Dosya / Fonksiyon:** `lib/auth/session.ts` (`getCurrentUser`, L110–177) ve `middleware.ts` (`middleware`, L46–89)
  - **Tespit:** `getCurrentUser()`, imzalı `advice_session` JWT'si olmadığında veya doğrulaması başarısız olduğunda **2. adım** olarak imzasız `x-user-id` çerezine (L132), **4. adım** olarak ise doğrudan imzasız `x-user-role` çerezine (L162) bakıp DB'deki o role sahip **ilk aktif kullanıcıyı (`orderBy: { createdAt: "asc" }`)** oturum sahibi olarak döndürmektedir. `middleware.ts` de `x-user-id` ve `x-user-role` çerezlerini `hasSession` için yeterli saymaktadır. Saldırgan veya bir öğrenci tarayıcıdan yalnızca `x-user-role=ADMIN` göndererek sisteme Admin olarak erişebilir.
  - **Somut Çözüm Önerisi:** `getCurrentUser()` içindeki 2. (`x-user-id`) ve 4. (`x-user-role`) fallback bloklarını tamamen kaldırın. `middleware.ts` ve tüm oturum kontrollerinde yalnızca HMAC/imza doğrulamalı `advice_session` JWT'sini (veya Supabase Auth session'ı) geçerli sayın; `x-user-role` çerezini asla kimlik/yetki kaynağı olarak okumayın.

- [x] **Kaynak Kodda Sabit (Hardcoded) `JWT_SECRET` ve Webhook Anahtarı Fallback'leri**
  - **Dosya / Fonksiyon:** `lib/auth/session.ts` (L22–25), `lib/auth/actions.ts` (L47–50), `app/api/webhooks/meta-leads/route.ts` (L6–7), `app/api/webhooks/google-leads/route.ts` (L6)
  - **Tespit:** `JWT_SECRET` (`"advice-crm-production-secret-salt-2026"`), `META_WEBHOOK_VERIFY_TOKEN` (`"advice_meta_webhook_secret_2026"`) ve `GOOGLE_LEADS_WEBHOOK_KEY` (`"advice_google_webhook_key_2026"`) ortam değişkeni tanımlı olmadığında kod içindeki sabit dizgilere düşmektedir. Bu kod parçasını bilen herhangi biri geçerli Admin JWT üretebilir veya Google Ads webhook'una yetkisiz lead basabilir.
  - **Somut Çözüm Önerisi:** `NODE_ENV === "production"` ortamında ilgili environment değişkeni yoksa varsayılan sabit metne düşmek yerine hata fırlatacak (fail-closed) yapıya geçin ve canlı `.env` içinde 64+ karakterlik rastgele üretilmiş anahtarlar tanımlayın.

- [x] **Meta Lead Ads Webhook İmza Doğrulaması Eksikliği ve Mevcut Veri Ezme Riski**
  - **Dosya / Fonksiyon:** `app/api/webhooks/meta-leads/route.ts` (`POST`, L98–211)
  - **Tespit:** `POST` handler içinde Meta'nın gönderdiği `X-Hub-Signature-256` HMAC-SHA256 imzası doğrulanmamaktadır. Endpoint internete tamamen açıktır (`middleware.ts` L140 passthrough). Saldırgan aynı e-posta ile sahte payload yollayarak `prisma.lead.update` (L153–163) üzerinden mevcut adayın ad, telefon ve not bilgilerini ezebilir ve danışmanlara sahte bildirim oluşturabilir.
  - **Somut Çözüm Önerisi:** İstek gövdesini `await request.text()` ile okuyup `META_APP_SECRET` kullanarak `crypto.timingSafeEqual` ile `X-Hub-Signature-256` başlığını doğrulayın; geçersizse `401` dönün. Mevcut lead güncellenirken eski notları silmek yerine sonuna ekleyin.

- [x] **Personel Rolleri Arasında Yetki Sınırlarının Karışması (`ACCOUNTING` ↔ `ADVISOR` ↔ `ADMIN`)**
  - **Dosya / Fonksiyon:** `lib/auth/session.ts` (`requireStaff`, L202–204), `actions/crm/students.ts` (`advanceWatStep`, `updateWatVisaDetails`, `toggleInstallmentPaid`, `createStudentPaymentPlan`, `deleteStudent`), `actions/crm/approvals.ts` (`commitApprovedChange`, `rejectStudentChange`), `actions/crm/jobs.ts` (`createWatJob`, `deleteWatJob`), `actions/crm/accounting.ts` (`recordWatAccommodationSale`)
  - **Tespit:** `requireStaff()` fonksiyonu `ADMIN`, `ADVISOR` ve `ACCOUNTING` rollerinin hepsine aynı izni vermektedir. Bu nedenle: (a) `ACCOUNTING` rolündeki bir muhasebeci öğrencinin vize statüsünü (`updateWatVisaDetails`), WAT aşamasını (`advanceWatStep`), iş tekliflerini (`deleteWatJob`) ve onay taleplerini (`commitApprovedChange`) değiştirebilmektedir; (b) `canManageAccounting: false` olan bir `ADVISOR` taksit tahsilatı onaylayabilmekte (`toggleInstallmentPaid`), ödeme planı oluşturabilmekte (`createStudentPaymentPlan`), komisyon muhasebe kaydı oluşturabilmekte (`recordWatAccommodationSale`) ve ödeme/sözleşme geçmişi dahil öğrenciyi kalıcı silebilmektedir (`deleteStudent`).
  - **Somut Çözüm Önerisi:** `lib/auth/session.ts` içinde sadece `ADMIN` ve `ADVISOR` için `requireAdvisorOrAdmin()` koruyucusu tanımlayın; finans mutasyonlarını (`toggleInstallmentPaid`, `createStudentPaymentPlan`, `recordWatAccommodationSale`) `requireAccounting()` ile sınırlandırın; `deleteStudent` ve `deleteWatJob` işlemlerini `requireAdmin()` (veya açık danışmanlık yetki kontrolü) ile kısıtlayın.

- [x] **Danışmanlar Arası Program / Öğrenci İzolasyonu Eksikliği (Yatay IDOR)**
  - **Dosya / Fonksiyon:** `app/(crm)/students/[id]/page.tsx` (L15–20), `app/(crm)/students/[id]/makbuz/page.tsx` (L21–25), `app/(crm)/students/[id]/cv/page.tsx`, `app/api/students/[id]/cv-pdf/route.ts` (L70), `app/api/search/route.ts` (L8–75), `app/api/uploads/[...path]/route.ts` (L78–92)
  - **Tespit:** Liste sayfaları (`/students`, `/[program]/students`, `/leads`) kullanıcının `allowedPrograms` ve `canViewAllLeads` ayarlarına göre filtreleme yaparken, öğrenci detay sayfası (`/students/[id]`), tahsilat makbuzu, CV PDF uç noktası, Global Arama (`/api/search`) ve dosya görüntüleme (`/api/uploads/...`) yalnızca `requireStaff()` / `isStaff()` kontrolü yapmaktadır. Dil Okulu danışmanı URL'deki UUID'yi değiştirerek tüm WAT öğrencilerinin pasaport, ödeme makbuzu ve belgelerine erişebilmektedir.
  - **Somut Çözüm Önerisi:** `assertStaffCanAccessStudent(user, studentId)` yardımcı fonksiyonu oluşturup danışmanın `allowedPrograms` ve `advisorId` kapsamını tüm detay sayfalarında, PDF/makbuz rotalarında ve `/api/search` sorgularında zorunlu hale getirin.

- [x] **`advanceWatStep` Fonksiyonunda Prisma Runtime Çökmesi ve Gerçek Tarihlerin Ezilmesi**
  - **Dosya / Fonksiyon:** `actions/crm/students.ts` (`WAT_STEP_FIELDS` & `advanceWatStep`, L80–125)
  - **Tespit:** `WAT_STEP_FIELDS` haritasında `3: "sponsorDsNumber"` tanımlıdır ve `advanceWatStep` (L116) bu alana `new Date()` atamaya çalışmaktadır. Ancak `prisma/schema.prisma` (`WatDetail`, L394) içinde `sponsorDsNumber` alanı `String?` tipindedir; 3. adıma geçiş çağrıldığında Prisma tip doğrulamasından runtime hatası fırlatarak patlar. Ayrıca 2 (`jobStartDate`), 4 (`usArrivalDate`) ve 5 (`visaInterviewDate`) adımlarında öğrencinin gerçek iş/uçuş/vize tarihlerini `new Date()` (bugünün anlık tarihi) ile ezmektedir.
  - **Somut Çözüm Önerisi:** `advanceWatStep` içinden tarih/string kolonlarına `new Date()` yazan `WAT_STEP_FIELDS` mantığını kaldırın; adım geçişi yalnızca `currentStage` alanını güncellesin, tarihler sadece ilgili formlar üzerinden doğrulanarak kaydedilsin.

- [x] **WAT Süreç Adımı Hesaplamasında Şemada Olmayan Alan Adları (`visaAppointmentDate` ve `orientationCompleted`)**
  - **Dosya / Fonksiyon:** `lib/portal/programConfig.ts` (`buildProgramSteps`, L156 & L160) ve `prisma/schema.prisma` (`model WatDetail`, L388–435)
  - **Tespit:** `buildProgramSteps` öğrencinin Vize Randevusu adımını tamamladığını kontrol ederken `wat?.visaAppointmentDate`, Oryantasyon adımını kontrol ederken `wat?.orientationCompleted` alanlarını okumaktadır. Ancak `WatDetail` modelinde bu iki alan mevcut değildir (gerçek vize randevusu kolonu `visaInterviewDate`'tir; oryantasyon için ayrı boolean alan yoktur). Bu yüzden mülakat tarihi girilen öğrencinin vize adımı portaldaki progress barda otomatik tamamlanmış sayılmamaktadır.
  - **Somut Çözüm Önerisi:** `L156`'yı `wat?.visaInterviewDate` olarak düzeltin; `WatDetail` modeline `orientationCompleted Boolean @default(false)` ve `orientationDate DateTime?` kolonları ekleyin ya da `ORIENTATION` / `DEPARTURE` aşamasına göre adımı senkronize edin.

- [x] **Taksit "Geri Al" ve Komisyon İşlemlerinde Mükerrer / Hayalet Muhasebe Kaydı**
  - **Dosya / Fonksiyon:** `actions/crm/students.ts` (`toggleInstallmentPaid`, L161–249), `actions/crm/accounting.ts` (`recordWatAccommodationSale`, L80–131), `actions/crm/schools.ts` (`updateLanguageStages`, L314–336)
  - **Tespit:** `toggleInstallmentPaid` taksiti ödendi yaptığında (`isPaid = true`) `accounting_entries` tablosuna yeni bir `INCOME` kaydı açmaktadır, fakat **"Geri Al" (`isPaid = false`)** yapıldığında mevcut muhasebe kaydını silmemekte veya ters kayıt oluşturmamaktadır. Aynı taksit tekrar ödendi işaretlenirse muhasebeye ikinci kez gelir yazılır. Benzer şekilde `recordWatAccommodationSale` ve `updateLanguageStages` her kayıtta yeni komisyon girişi açarak gelir/komisyon toplamlarını şişirebilmektedir.
  - **Somut Çözüm Önerisi:** `AccountingEntry` üzerinde `installmentId` ilişkisi tutup taksit geri alındığında ilişkili kaydı iptal/ters kayıt yapın; konaklama ve okul komisyonu aksiyonlarında mükerrer kayıt önleyici idempotency (upsert veya mevcut kontrolü) ekleyin.

- [x] **Öğrenci Ödemelerim Sayfasında Sahte/Placeholder IBAN ve Destek E-Posta Bilgileri**
  - **Dosya / Fonksiyon:** `app/(portal)/odemelerim/page.tsx` (L313, L328) ve `app/(portal)/layout.tsx` (L29)
  - **Tespit:** Canlı öğrenci portalındaki `/odemelerim` sayfasında banka bilgileri olarak örnek/sahte IBAN numaraları (`TR12 0006 2000 0001 2345 6789 01` ve `TR98 0006 2000 0001 2345 6789 02`) ve alt bilgide `destek@advice.com.tr` sabit kodlanmıştır. Canlıya çıkan öğrenciler yanlış IBAN'a para gönderebilir.
  - **Somut Çözüm Önerisi:** Gerçek şirket banka hesaplarını `FinancialAccount` tablosundan veya kurumsal ayarlar tablosundan dinamik okuyun; gerçek destek e-postası ve telefonu ekleyin.

- [x] **İş Teklifi Onayında (`respondToJobOffer`) Süre, Çift Onay ve Kontenjan Yarış Durumu (Race Condition)**
  - **Dosya / Fonksiyon:** `actions/crm/jobs.ts` (`respondToJobOffer`, L228–345) ve `app/job-offer/[token]/page.tsx` (L13–28)
  - **Tespit:** Herkese açık paylaşım token'ı (`/job-offer/[token]`) ile çalışan `respondToJobOffer`: (1) `assignment.expiresAt` süresinin dolup dolmadığını kontrol etmemektedir; (2) Aynı bağlantıya peş peşe 2 kez `ACCEPTED` isteği atıldığında `filledPlacements` sayacını iki kez artırmaktadır (idempotent değil); (3) `filledPlacements >= numPlacements` kontenjan doluluğunu denetlememektedir; (4) Kabul edilmiş bir iş daha sonra `DECLINED` yapıldığında `filledPlacements` sayacını düşürmemektedir.
  - **Somut Çözüm Önerisi:** İşlem başında `expiresAt < new Date()` kontrolü yapın; atomik transaction içinde yalnızca `status IN ('SENT', 'VIEWED')` iken geçişe izin verin ve `updateMany` koşulunda `filledPlacements < numPlacements` kontrolü uygulayın; kabul sonrası reddedilen kayıtlarda sayacı güvenli azaltın (veya kabul sonrası `JobOfferClient`'ı kilitleyin).

- [x] **Kırık Şifre Sıfırlama Akışı, İlk Açılışta Sahte Başarı Mesajı ve Açık Yönlendirme (Open Redirect)**
  - **Dosya / Fonksiyon:** `app/(auth)/sifre-sifirla/page.tsx` (L8, L44), `lib/auth/actions.ts` (`passwordResetAction`, L241–265), `app/auth/callback/route.ts` (L55–56)
  - **Tespit:** (1) `/sifre-sifirla` bileşeni `initialState: ActionResult = { success: true }` ile başladığı için sayfa açılır açılmaz `isSubmitted` (`true`) hesaplanıp form gönderilmeden **"Bağlantı Gönderildi"** yeşil kutusu çıkmaktadır. (2) `passwordResetAction` yerel PostgreSQL şifreleri yerine canlıda aktif olmayan Supabase Auth'u çağırmakta ve projede var olmayan `/sifre-guncelle` (404) adresini redirect hedefi vermektedir. (3) `app/auth/callback/route.ts` içindeki `const homePath = next ?? getHomePathForRole(...)` satırı `next` parametresini doğrulamadığı için Open Redirect riski taşımaktadır.
  - **Somut Çözüm Önerisi:** `initialState` değerini `{ success: false, error: "" }` olarak değiştirin; yerel DB için imzalı tek kullanımlık reset token + `/sifre-guncelle` sayfası implemente edin (veya canlı ilk gün için şifre yenilemeyi danışman/admin sıfırlamasına yönlendirin); `auth/callback` içinde `next` değerini yalnızca `/` ile başlayan iç rotalarla kısıtlayın.

- [x] **Lead'den Kayıtlı Öğrenciye Dönüşümde Sabit Zayıf Varsayılan Şifre (`Password123!`)**
  - **Dosya / Fonksiyon:** `actions/crm/leads.ts` (`convertLeadToStudent`, L451)
  - **Tespit:** Aday kesin kayda alındığında (`convertLeadToStudent`), yeni oluşturulan her öğrenci hesabı sabit `"Password123!"` parolasıyla şifrelenmektedir. Öğrencinin e-posta adresini tahmin eden herhangi bir üçüncü kişi portalına giriş yapıp pasaport ve kimlik bilgilerini görebilir.
  - **Somut Çözüm Önerisi:** `crypto.randomBytes(6).toString("base64url")` vb. ile her öğrenci için benzersiz geçici şifre üretin, tek seferlik dönüş mesajında danışmana gösterip hoş geldin e-postasıyla güvenli biçimde iletin ve ilk girişte şifre değişimi isteyin.

- [x] **Bildirim Motorunun Credentials Yokken Sessizce `success: true` Dönmesi (Sahte Gönderim Riski)**
  - **Dosya / Fonksiyon:** `lib/notifications/notificationEngine.ts` (`sendSmsAdapter` L73–78 ve `sendEmailAdapter` L120–145)
  - **Tespit:** `.env` içinde `RESEND_API_KEY` veya `NETGSM_USERCODE` tanımlı olmadığında motor gerçek e-posta/SMS göndermek yerine yalnızca sunucu loguna yazıp `{ success: true, id: "mock_..." }` döndürmektedir. Bu durum sözleşme daveti (`WatContractPanel`), ödeme onayı (`toggleInstallmentPaid`) ve toplu duyurularda kullanıcılara işlemin gerçekte ulaştığı izlenimi verir.
  - **Somut Çözüm Önerisi:** Canlı `.env` içinde Resend/SMTP ve Netgsm kimlik bilgilerini yapılandırın; simülasyon modunda `simulated: true` bilgisi döndürüp CRM arayüzünde "Simülasyon Modu (Gerçek Mail/SMS Gönderilmedi)" uyarısı gösterin.

- [x] **WAT Sürecinde Aşama Ön Koşulu (Gating) ve Vize Reddi (`VISA_DENIED`) / İade Akışı Eksikliği**
  - **Dosya / Fonksiyon:** `actions/crm/students.ts` (`updateWatVisaDetails`, L735–795; `updateWatDetail`), `lib/portal/programConfig.ts` (L123–197)
  - **Tespit:** (1) Zorunlu evrakı (`PASSPORT`, `STUDENT_CERTIFICATE`) yüklenmemiş veya onaylanmamış, sözleşmesi imzalanmamış ya da ön ödemesi yapılmamış bir öğrenci herhangi bir doğrulama/uyarı olmadan DS-2019 veya Vize Onayı aşamasına geçirilebilmektedir. (2) Vize sonucu `VISA_DENIED` veya `ADMIN_PROCESSING (221g)` olarak güncellendiğinde `WatDetail.currentStage` güncellenmemekte, öğrenci portalında vize reddi durumu/uyarısı özel olarak gösterilmemekte ve vize reddi sonrası program iptali, kesinti veya taksit iade/kapatma (refund/credit note) akışı bulunmamaktadır.
  - **Somut Çözüm Önerisi:** DS-2019 ve Vize adımına geçişte eksik evrak/ödeme için net uyarı ve zorunlu onay mekanizması ekleyin; `VISA_DENIED` durumunda `currentStage`'i özel statüye çekip danışmana iade/yeniden randevu seçenekleri sunun, öğrenci portalında da destekleyici bilgilendirme kartı gösterin.

- [x] **Çalışmayan Query Parametreli Bağlantılar ve Karşılığı Olmayan Rota Tanımları**
  - **Dosya / Fonksiyon:** `components/crm/navigation/Header.tsx` (L244 `href="/leads?tab=overdue"`), `app/api/search/route.ts` (L82 `/summer-camp?reg=...`, L96 `/leads?search=...`, L103 `/information-hub?article=...`), `lib/auth/roles.ts` (`CRM_PATHS`, L38, L42, L46)
  - **Tespit:** Bildirim menüsündeki gecikmiş lead uyarısı `/leads?tab=overdue` linkine gider, ancak `LeadTable.tsx` başlangıçta URL query parametresini okumadığı için her zaman `"ALL"` sekmesini açar. Benzer şekilde Global Arama'nın yönlendirdiği `?search=`, `?reg=` ve `?article=` parametreleri hedef client bileşenlerde okunmamaktadır. Ayrıca `CRM_PATHS` dizisinde sayfaları bulunmayan `/programs`, `/calendar`, `/tasks` rotaları tanımlı kalmıştır.
  - **Somut Çözüm Önerisi:** `LeadTable.tsx`, `InformationHubClient.tsx` ve `summer-camp` içinde `useSearchParams()` ile URL parametrelerini okuyup ilgili sekme/arama/kaydı açın; `CRM_PATHS` içindeki var olmayan 3 rotayı temizleyin.

---

## 2. [UX & SÜREÇ İYİLEŞTİRMESİ]

- [x] **Öğrenci Portalında Evrak Yükleme Ekranının 3 Farklı Yerde Tekrarlanması**
  - **Dosya / Fonksiyon:** `app/(portal)/anasayfa/page.tsx` (L339–351 `InteractiveDocumentGrid`), `app/(portal)/belgelerim/page.tsx` (L62 `DocumentUploadBox` + `DocumentChecklist`), `components/portal/program/ProgramAccordionList.tsx` (L22 `InteractiveDocumentGrid`)
  - **Tespit:** Öğrenci aynı belgeyi üç ayrı ekrandan yükleyebilmektedir: Anasayfada (`InteractiveDocumentGrid`), Programım içinde (`InteractiveDocumentGrid`) ve Belgelerim sayfasında (`DocumentUploadBox` + `DocumentChecklist`). Üstelik `/belgelerim` sayfası diğer iki sayfadan farklı, daha eski bir yükleme formu ve ayrıca sadece ilk `enrollments[0]` kaydını baz alan bir checklist kullanmaktadır.
  - **Somut Çözüm Önerisi:** Tek kanonik evrak bileşeni olarak `InteractiveDocumentGrid`'i kullanın. `/belgelerim` sayfasını ya bu grid'e geçirip Anasayfa/Programım'dan sadece özet kartla buraya yönlendirin ya da menüden `/belgelerim`'i kaldırıp yüklemeyi Anasayfa'da tek merkezde toplayın.

- [x] **Öğrenci Portalında DS-160 Formunun İki Ayrı Sayfada Tekrarlanması**
  - **Dosya / Fonksiyon:** `app/(portal)/ds160/page.tsx` ve `components/portal/program/ProgramAccordionList.tsx` (L23 `Ds160FormSection`)
  - **Tespit:** Menüde özel `DS-160` (`/ds160`) sekmesi varken, `Programım` (`/programim`) akordeonu içinde de tam `Ds160FormSection` tekrar render edilmektedir; bu durum sayfayı uzatmakta ve öğrencinin hangi ekrandan doldurması gerektiği konusunda kafa karışıklığı yaratmaktadır.
  - **Somut Çözüm Önerisi:** `/programim` içinde tam DS-160 formunu gömmek yerine mevcut DS-160 statüsünü gösteren kompakt bir durum kartı ve `/ds160` sayfasına giden bir buton bırakın.

- [x] **Öğrenci Anasayfasında "İlk 5 Saniye" Netlik ve Toplam Borç Göstergesi Eksikliği**
  - **Dosya / Fonksiyon:** `app/(portal)/anasayfa/page.tsx` (L140–261)
  - **Tespit:** Üst KPI kartlarında 3. kart yalnızca "Sonraki Taksit" tutarını göstermektedir; öğrencinin toplam kalan borcu görünmemektedir. Mevcut adım ve eksik belgeler de sağ sütun ve alt grid arasında bölünmüştür; öğrenci "Şu an tam olarak benden beklenen sıradaki tek aksiyon ne?" sorusunun cevabını sayfanın tepesinde tek bakışta görememektedir.
  - **Somut Çözüm Önerisi:** Anasayfa en üstüne kompakt bir **"Sıradaki Adımınız"** hero şeridi ekleyin (aktif adım + bekleyen somut aksiyon örn. *"Pasaport ve Öğrenci Belgenizi yükleyin"*); ödeme KPI kartında hem sıradaki taksiti hem **Toplam Kalan Bakiye** bilgisini birlikte gösterin.

- [x] **Öğrenci Portalı Üst Menüsünün 8 Sekmeden 5 Odaklı Sekmeye Sadeleştirilmesi**
  - **Dosya / Fonksiyon:** `components/portal/navigation/PortalNavbar.tsx` (L29–43)
  - **Tespit:** Üst menüde `Anasayfa`, `Programım`, `CV Formum`, `DS-160`, `Profilim`, `Belgelerim`, `Ödemelerim`, `Bildirimler & Talepler` olmak üzere 8 öğe yan yana durmaktadır; içerikleri birbiriyle örtüşmekte ve küçük dizüstü ekranlarda kalabalık yapmaktadır.
  - **Somut Çözüm Önerisi:** Menüyü 5 ana başlığa indirin: `Anasayfa` (Genel Bakış & Eksik Evraklar), `Sürecim` (Aşama & İş Teklifleri), `Profil & CV`, `DS-160`, `Ödemelerim`; talepleri/bildirimleri ise profil yanındaki zil ikonuna taşıyın.

- [x] **WAT Operasyonel Yaşam Döngüsünün Gerçek Süreçle Tam Eşleştirilmesi**
  - **Dosya / Fonksiyon:** `lib/portal/programConfig.ts` (`buildProgramSteps`, L123–197) ve `prisma/schema.prisma` (`WatDetail`)
  - **Tespit:** Mevcut WAT adım listesi `Ön Kayıt -> İş Seçimi -> İş Yerleşimi -> Ücret Tamamlandı -> Vize Randevusu -> Vize Onayı -> Oryantasyon -> Amerika'ya Gidiş` şeklindedir. Gerçek operasyondaki **"Sponsor Mülakatı"** ve **"SEVIS & DS-2019"** aşamaları ayrı takip edilmemekte, buna karşılık taksitli ödeme paralel ilerlediği halde 4. adım (`Ücret Tamamlandı`) diğer adımları görsel olarak bloklayan sıralı bir adım gibi görünmektedir. Ayrıca `Program Sonu` aşaması yoktur.
  - **Somut Çözüm Önerisi:** Ödemeyi sıralı step listesinden çıkarıp paralel bir finans rozetine alın; operasyonel adımları `Ön Kayıt & Sözleşme -> Evrak Toplama -> Sponsor Mülakatı -> İş Yerleştirme -> SEVIS & DS-2019 -> Vize Randevusu & Sonuç -> Uçuş / Oryantasyon -> Program Sonu` olarak güncelleyin.

- [x] **Online Sözleşme (PandaDoc) Bağlantı ve Senkronizasyon Kopukluğu**
  - **Dosya / Fonksiyon:** `components/crm/students/wat/WatContractPanel.tsx` (L43) ve `actions/crm/templates.ts` (`sendStudentContractInvite`, `updateContractStatus`)
  - **Tespit:** `signUrl` alanı boş bırakıldığında öğrenciye `https://app.pandadoc.com/` ana sayfası e-posta ile gitmektedir. Ayrıca danışman sözleşmeyi **"İmzalandı"** (`SIGNED`) olarak işaretlediğinde bu durum `Document(type: "CONTRACT")` kaydını ve portal zorunlu evrak listesini otomatik güncellemediği için öğrenci portalında sözleşme hâlâ eksik görünmektedir.
  - **Somut Çözüm Önerisi:** `signUrl` için geçerli URL zorunluluğu getirin; `updateContractStatus(..., "SIGNED")` olduğunda öğrencinin `CONTRACT` belge durumunu/aşamasını otomatik senkronize edin.

- [x] **Personel Menüsünde Çift Toplu İletişim Sayfası (`marketing` vs `notifications`)**
  - **Dosya / Fonksiyon:** `app/(crm)/[program]/marketing/page.tsx` ve `app/(crm)/[program]/notifications/page.tsx`
  - **Tespit:** İki sayfa da birebir aynı `BulkMarketingPanel` bileşenini yalnızca `initialAudience="LEADS"` ve `initialAudience="STUDENTS"` farkıyla açmaktadır.
  - **Somut Çözüm Önerisi:** Tek bir `/wat/communication` (Toplu İletişim) sayfası altında `Kayıtlı Öğrenciler` ve `Adaylar (Lead)` sekmeleri sunarak menüyü sadeleştirin.

- [x] **Tekrar Eden CRM Rotaları (`/settings/profile` ve `/leads/new`)**
  - **Dosya / Fonksiyon:** `app/(crm)/settings/profile/page.tsx` ve `app/(crm)/leads/new/page.tsx`
  - **Tespit:** `/settings/profile` dosyası yalnızca `@/app/(crm)/profile/page`'i re-export etmektedir. `/leads/new` ise Header'daki global `+ Yeni Lead / Kayıt` modalının tam sayfa kopyasıdır.
  - **Somut Çözüm Önerisi:** Tek kanonik rota (`/profile` ve modal) kullanarak gereksiz rota tekrarını azaltın (dış link kırılmaması için gerekirse redirect koyun).

- [x] **Öğrenci `Profilim` ve `CV Formum` Arasındaki Veri/Onay Çakışması**
  - **Dosya / Fonksiyon:** `app/(portal)/profilim/page.tsx`, `actions/portal/approvals.ts` (`submitProfileChangeForApproval`) ve `app/(portal)/cv/page.tsx`, `actions/portal/cv.ts` (`saveStudentCvForm`)
  - **Tespit:** Adres, doğum tarihi, üniversite, bölüm, sınıf, çalışma geçmişi gibi ortak alanlar hem `Profilim` üzerinden onay kuyruğuna hem `CV Formum` üzerinden CV formuna ayrı ayrı girilebilmektedir. Bu durum eski-yeni değer karmaşasına ve öğrencinin aynı bilgiyi iki kez doldurmasına yol açmaktadır.
  - **Somut Çözüm Önerisi:** `Profilim` ve `CV Formum` ortak alanlarını tek veri modelinde birleştirin veya `CV Formum` içindeki temel profil alanlarını `Profilim` sayfasından salt-okunur besleyip onay akışını tek noktadan yönetin.

- [x] **İki Ayrı ve Senkron Olmayan Muhasebe Sistemi (`/accounting` ve `/accounting/ledger`)**
  - **Dosya / Fonksiyon:** `app/(crm)/accounting/page.tsx` (`AccountingEntry`) ve `app/(crm)/accounting/ledger/page.tsx` (`LedgerTransaction`)
  - **Tespit:** Taksit tahsilatları (`toggleInstallmentPaid`) ve WAT konaklama komisyonları yalnızca `accounting_entries` tablosuna işlenmekte, Çift Taraflı Defter (`ledger_transactions`) ekranına yansımamaktadır. İki ayrı muhasebe ekranı farklı bakiye göstermektedir.
  - **Somut Çözüm Önerisi:** Canlıya çıkışta tek aktif muhasebe modülü belirleyin veya taksit tahsilatlarını da otomatik olarak çift taraflı deftere yansıtarak iki ekranı senkronize edin.

---

## 3. [ERTELENEBİLİR / FAZ 2]

- [ ] **WAT Dışı Modüllerin Koddan Silinmeden Arayüzden Gizlenmesi (Feature Flag)**
  - **Dosya / Fonksiyon:** `components/crm/navigation/Sidebar.tsx` (`PROGRAMS`, L56–132), `app/(crm)/dashboard/page.tsx`, `app/(crm)/students/page.tsx`, `app/(crm)/groups/GroupsClient.tsx`
  - **Tespit:** `Akademi`, `Dil Okulları`, `Yaz Okulları`, `Vize Başvuruları` ve `Partner Okullar` menü ve istatistik kartları şu an yalnızca WAT operasyonu yürütülürken arayüzde ekstra bilişsel yük yaratmaktadır.
  - **Somut Çözüm Önerisi:** `NEXT_PUBLIC_WAT_ONLY_MODE=true` çevre değişkeni ile `Sidebar.tsx` içindeki diğer program menülerini, Dashboard program dağılım kartlarını ve `/groups` sekme butonlarını kodları silmeden geçici olarak gizleyin.

- [ ] **Kullanılmayan Ölü Bileşen Dosyalarının Temizlenmesi**
  - **Dosya / Fonksiyon:** `components/auth/DemoLoginWidget.tsx`, `components/portal/dashboard/ActionBanners.tsx`, `components/portal/dashboard/AdvisorCard.tsx`
  - **Tespit:** Bu 3 bileşen projenin hiçbir sayfası veya başka bir bileşeni tarafından import edilmemektedir.
  - **Somut Çözüm Önerisi:** Faz 2 temizliği kapsamında arşivleyin veya silin.

- [ ] **Kullanılmayan / Çift Server Action Fonksiyonlarının Temizlenmesi**
  - **Dosya / Fonksiyon:** `actions/crm/students.ts` (`approveStudentChange`, `requestRevision`), `actions/crm/leads.ts` (`appendLeadNoteCard`, `addLeadNote`), `actions/crm/bookings.ts` (`createSummerAllocation`)
  - **Tespit:** Onay işlemleri `actions/crm/approvals.ts` üzerinden yürütüldüğü için `actions/crm/students.ts` içindeki `approveStudentChange` / `requestRevision` ölü kod olarak kalmıştır (üstelik `approvals.ts`'ten farklı olarak `STUDENT_PROFILE` tarih/tip dönüşümlerini yapmaz). Diğer 3 fonksiyon da hiçbir yerden çağrılmamaktadır.
  - **Somut Çözüm Önerisi:** Çift tanım riskini önlemek için bu kullanılmayan fonksiyonları temizleyin.

- [ ] **Tahsilat Makbuzunun Sunucu Tarafı Vektörel PDF'e ve Çoklu Ödeme Planına Yükseltilmesi**
  - **Dosya / Fonksiyon:** `app/(crm)/students/[id]/makbuz/page.tsx` (L43, L81)
  - **Tespit:** Sayfa tarayıcı `window.print()` çıktısına bağımlıdır ve öğrencinin birden fazla ödeme planı varsa yalnızca ilk planı (`student.payments[0]`) basmaktadır.
  - **Somut Çözüm Önerisi:** Tıpkı CV PDF (`/api/students/[id]/cv-pdf`) gibi `@react-pdf/renderer` ile tek tıkla A4 PDF makbuz üreten endpoint yazın ve tüm ödeme planlarını destekleyin.

- [ ] **Veli Portalı (`/veli-portali/[token]`), Partner Okul Havuzu ve İK Modülünün Faz 2 İzolasyonu**
  - **Dosya / Fonksiyon:** `app/veli-portali/[token]/page.tsx`, `app/(crm)/schools/page.tsx`, `app/(crm)/hr/page.tsx`
  - **Tespit:** Veli portalı Yaz Okulları için açık durumdadır (`OTP doğrulaması` ertelenmiş); Partner Okullar ve İK modülleri de WAT ilk canlı çıkışında ikincil öneme sahiptir.
  - **Somut Çözüm Önerisi:** Faz 2'de Veli Portalı için SMS OTP koruması ekleyin; WAT-only modunda Partner Okullar linkini menüden gizleyin.

- [ ] **Bildirim Gönderim Logları & Teslimat Takibi (`NotificationDeliveryLog`)**
  - **Dosya / Fonksiyon:** `lib/notifications/notificationEngine.ts`
  - **Tespit:** Gönderilen e-posta ve SMS'lerin teslim edilip edilmediği (bounce/hata/zaman) veritabanında kalıcı loglanmamaktadır.
  - **Somut Çözüm Önerisi:** E-posta ve SMS gönderim sonuçlarını öğrenci profilindeki zaman akışına veya ayrı bir log tablosuna kaydedin.

- [ ] **Otomatik WAT SLA & Hatırlatma Bildirimleri**
  - **Dosya / Fonksiyon:** Planlanan cron / arka plan görevi (yeni)
  - **Tespit:** Pasaport geçerlilik süresi program bitişinden <6 ay önce dolacak öğrenciler, yaklaşan vize mülakatları veya gecikmiş taksitler için otomatik hatırlatma mekanizması henüz mevcut değildir.
  - **Somut Çözüm Önerisi:** Canlıya çıkış sonrası günlük cron job ile danışman ve öğrenciye otomatik e-posta/bildirim hatırlatıcıları ekleyin.
