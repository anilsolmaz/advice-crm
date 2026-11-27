// prisma/seed-v2.ts
// Idempotent seed script for Advice CRM v2 models:
// Seasons, Departments, FinancialAccounts, ServiceProviders, Information Hub,
// and Yaz Okulları & Geziler (Programs, Addons, SchoolGroups, Sample Registrations).
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { encryptSensitive } from "../lib/security/encryption";

const prisma = new PrismaClient();

async function main() {
  console.log("🚀 Seeding Advice CRM v2 data...");

  // 1. Tenant
  await prisma.tenant.upsert({
    where: { slug: "advice-yurtdisi-egitim" },
    update: {},
    create: {
      name: "Advice Yurtdışı Eğitim",
      slug: "advice-yurtdisi-egitim",
    },
  });

  // 1b. Fix erroneous "EC English" sponsor on WAT leads
  await prisma.lead.updateMany({
    where: { sponsor: "EC English", program: "WORK_AND_TRAVEL" },
    data: { sponsor: null },
  });

  // 1c. Editable Email Templates
  const defaultTemplates = [
    {
      key: "WAT_WELCOME",
      name: "Work & Travel — Hoş Geldin E-Postası",
      description: "Yeni kayıt olan Work & Travel öğrencisine otomatik gönderilen hoş geldin ve portal giriş e-postası.",
      program: "WORK_AND_TRAVEL" as const,
      subject: "Advice Work & Travel Ailesine Hoş Geldin {{fullName}}! ✈️",
      body: `Merhaba {{fullName}},\n\nAdvice Yurtdışı Eğitim Work & Travel {{season}} sezonuna kaydın başarıyla tamamlandı! Süreç boyunca tüm belgelerini, iş tekliflerini, DS-160 bilgilerini ve ödeme durumunu sana özel Öğrenci Portalı üzerinden takip edebilirsin.\n\n📌 İlk Adımlar:\n1. Öğrenci Portalına giriş yap: {{portalUrl}}\n2. Giriş E-Postan: {{email}}\n3. Profil / Kimlik bilgilerini ve İngilizce özgeçmiş (CV) alanlarını eksiksiz doldur.\n4. Pasaport ve güncel öğrenci belgeni "Belgelerim" sekmesinden yükle.\n\nSoruların olduğunda danışmanın {{advisorName}} ile her zaman iletişime geçebilirsin.\n\nHarika bir sezon dileriz!\nAdvice Yurtdışı Eğitim Ekibi`,
      variables: ["fullName", "season", "portalUrl", "email", "advisorName"],
    },
    {
      key: "MISSING_PROFILE_INFO",
      name: "Eksik / Hatalı Profil Bilgisi Hatırlatma",
      description: "Danışman öğrenci profilinde eksik alan gördüğünde tek tıkla gönderilen tamamlama e-postası.",
      program: "WORK_AND_TRAVEL" as const,
      subject: "Profilinde Eksik Bilgiler Var — Lütfen Tamamla ({{fullName}})",
      body: `Merhaba {{fullName}},\n\nDanışmanın {{advisorName}} dosyanı inceledi ve sürecinin aksamadan devam edebilmesi için aşağıdaki bilgilerin tamamlanması / güncellenmesi gerektiğini belirledi:\n\nEksik veya Kontrol Edilmesi Gereken Alanlar:\n{{missingFields}}\n\nLütfen en kısa sürede Öğrenci Portalına ({{portalUrl}}) giriş yaparak "Profilim" sayfasından bu alanları doldurup kaydet.\n\nTeşekkürler,\nAdvice Yurtdışı Eğitim`,
      variables: ["fullName", "advisorName", "missingFields", "portalUrl"],
    },
    {
      key: "DS160_REMINDER",
      name: "DS-160 Formu Doldurma Hatırlatması",
      description: "DS-160 aşaması 'Öğrenciden Bekleniyor' durumundayken tek tıkla gönderilen hatırlatma.",
      program: "WORK_AND_TRAVEL" as const,
      subject: "Hatırlatma: DS-160 Vize Bilgi Formunu Doldurmalısın",
      body: `Merhaba {{fullName}},\n\nABD J-1 vize başvurunu başlatabilmemiz için Öğrenci Portalındaki DS-160 taslak bilgi formunu eksiksiz doldurman gerekiyor.\n\nLütfen {{portalUrl}} adresinden giriş yaparak "Programım → DS-160" bölümündeki tüm alanları kontrol ederek onayla.\n\nTakıldığın herhangi bir soru olursa danışmanın {{advisorName}} ile iletişime geçebilirsin.\n\nAdvice Yurtdışı Eğitim`,
      variables: ["fullName", "advisorName", "portalUrl"],
    },
    {
      key: "DOCUMENT_REQUEST",
      name: "Eksik Belge Yükleme Talebi",
      description: "Belirli bir belge için öğrenciye tek tıkla gönderilen belge yükleme hatırlatması.",
      program: null,
      subject: "Belge Yükleme Talebi: {{documentName}}",
      body: `Merhaba {{fullName}},\n\nBaşvuru dosyanın ilerleyebilmesi için "{{documentName}}" belgeni sisteme yüklemen gerekmektedir.\n\nNot: {{advisorNote}}\n\nÖğrenci Portalı ({{portalUrl}}) → Belgelerim sekmesinden PDF veya net fotoğraf olarak yükleyebilirsin.\n\nİyi çalışmalar,\n{{advisorName}} · Advice Yurtdışı Eğitim`,
      variables: ["fullName", "documentName", "advisorNote", "portalUrl", "advisorName"],
    },
    {
      key: "PAYMENT_RECEIPT",
      name: "Ödeme Makbuzu Gönderimi",
      description: "Onaylanan ödeme / taksit sonrası makbuz bilgisini öğrenciye iletmek için kullanılır.",
      program: null,
      subject: "Ödeme Makbuzun Hazır — {{amount}} {{currency}}",
      body: `Merhaba {{fullName}},\n\n{{description}} kapsamındaki {{amount}} {{currency}} tutarındaki ödemen muhasebe birimimizce onaylanmıştır.\n\nÖdeme Tarihi: {{paidDate}}\nMakbuz / Dekont Bağlantısı: {{receiptUrl}}\n\nÖdemelerinle ilgili tüm detayları Öğrenci Portalı → Ödemelerim bölümünden görebilirsin.\n\nTeşekkürler,\nAdvice Yurtdışı Eğitim Muhasebe`,
      variables: ["fullName", "description", "amount", "currency", "paidDate", "receiptUrl"],
    },
    {
      key: "CONTRACT_INVITE",
      name: "Online Sözleşme İmza Daveti (PandaDoc)",
      description: "Öğrenciye veya veliye online sözleşme imzalama linki göndermek için kullanılır.",
      program: null,
      subject: "Katılım Sözleşmen İmzaya Hazır — Advice Yurtdışı Eğitim",
      body: `Merhaba {{fullName}},\n\n{{program}} programına ait katılım sözleşmen dijital imza için hazırlandı.\n\nAşağıdaki bağlantıya tıklayarak sözleşmeni inceleyip online olarak imzalayabilirsin:\n{{contractUrl}}\n\nHerhangi bir sorun olursa danışmanın {{advisorName}} sana yardımcı olacaktır.\n\nAdvice Yurtdışı Eğitim`,
      variables: ["fullName", "program", "contractUrl", "advisorName"],
    },
  ];
  for (const tpl of defaultTemplates) {
    await prisma.emailTemplate.upsert({
      where: { key: tpl.key },
      update: {},
      create: tpl,
    });
  }

  // 2. WAT Seasons
  const s2026 = await prisma.season.upsert({
    where: { year_program: { year: 2026, program: "WORK_AND_TRAVEL" } },
    update: {},
    create: {
      name: "2026 Sezonu",
      year: 2026,
      program: "WORK_AND_TRAVEL",
      isActive: true,
      isDefault: true,
    },
  });
  await prisma.season.upsert({
    where: { year_program: { year: 2027, program: "WORK_AND_TRAVEL" } },
    update: {},
    create: {
      name: "2027 Sezonu",
      year: 2027,
      program: "WORK_AND_TRAVEL",
      isActive: true,
      isDefault: false,
    },
  });

  // Link existing WAT students without seasonId to 2026 season
  await prisma.student.updateMany({
    where: { program: "WORK_AND_TRAVEL", seasonId: null, termYear: 2026 },
    data: { seasonId: s2026.id },
  });

  // 3. Departments
  const departments = [
    { name: "BridgeUSA", slug: "bridgeusa", program: "WORK_AND_TRAVEL" as const },
    { name: "Akademi", slug: "akademi", program: "ACADEMY" as const },
    { name: "Dil Okulları", slug: "dil-okullari", program: "LANGUAGE_SCHOOL" as const },
    { name: "Yaz Okulları – Geziler", slug: "yaz-okullari", program: "SUMMER_CAMP" as const },
    { name: "Vize Danışmanlık", slug: "vize-danismanlik", program: "VISA_CONSULTING" as const },
  ];
  for (const d of departments) {
    await prisma.department.upsert({
      where: { slug: d.slug },
      update: {},
      create: d,
    });
  }

  // 4. Financial Accounts skeleton
  const existingAccCount = await prisma.financialAccount.count();
  if (existingAccCount === 0) {
    await prisma.financialAccount.createMany({
      data: [
        {
          name: "Garanti BBVA (TL Kurumsal)",
          type: "BANK",
          bankName: "Garanti BBVA",
          branch: "Şişli Kurumsal",
          accountHolder: "Advice Yurtdışı Eğitim Danışmanlık Ltd. Şti.",
          iban: "TR12 0006 2000 0000 0001 2345 67",
          currency: "TRY",
        },
        {
          name: "Garanti BBVA (GBP Hesabı)",
          type: "BANK",
          bankName: "Garanti BBVA",
          branch: "Şişli Kurumsal",
          accountHolder: "Advice Yurtdışı Eğitim Danışmanlık Ltd. Şti.",
          iban: "TR89 0006 2000 0000 0009 8765 43",
          swift: "TGBATRISXXX",
          currency: "GBP",
        },
        {
          name: "İş Bankası (USD Hesabı)",
          type: "BANK",
          bankName: "Türkiye İş Bankası",
          branch: "Levent",
          accountHolder: "Advice Yurtdışı Eğitim Danışmanlık Ltd. Şti.",
          iban: "TR44 0006 4000 0021 1122 3344 55",
          swift: "ISBKTRISXXX",
          currency: "USD",
        },
        {
          name: "Şirket Nakit Kasa (TL)",
          type: "CASH",
          currency: "TRY",
        },
        {
          name: "Şirket Kredi Kartı (Bonus Business)",
          type: "CREDIT_CARD",
          bankName: "Garanti BBVA",
          currency: "TRY",
          creditLimit: 250000,
          statementDay: 20,
          dueDay: 30,
        },
      ],
    });
  }

  // 5. Academy Service Providers
  const providers = [
    { name: "ApplyBoard", slug: "applyboard", type: "AGGREGATOR", portalUrl: "https://www.applyboard.com" },
    { name: "Adventus.io", slug: "adventus", type: "AGGREGATOR", portalUrl: "https://www.adventus.io" },
    { name: "KC Overseas", slug: "kc-overseas", type: "AGGREGATOR", portalUrl: "https://www.studies-overseas.com" },
    { name: "SI-UK", slug: "si-uk", type: "AGGREGATOR", portalUrl: "https://www.studyin-uk.com" },
    { name: "Doğrudan / Üniversite", slug: "direct", type: "DIRECT" },
  ];
  const providerMap: Record<string, string> = {};
  for (const p of providers) {
    const rec = await prisma.serviceProvider.upsert({
      where: { slug: p.slug },
      update: {},
      create: p,
    });
    providerMap[p.slug] = rec.id;
  }

  // Find admin / advisor user
  const adminUser = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    orderBy: { createdAt: "asc" },
  });

  // 6. Information Hub Articles
  const hubCount = await prisma.informationHubArticle.count();
  if (hubCount === 0) {
    await prisma.informationHubArticle.createMany({
      data: [
        {
          title: "İngiltere yüksek lisans başvurusu — iç kontrol listesi",
          category: "ULKE_VIZE",
          status: "PUBLISHED",
          visibility: "ALL_STAFF",
          isPinned: true,
          officialLink: "https://www.gov.uk/student-visa",
          authorId: adminUser?.id ?? null,
          updatedById: adminUser?.id ?? null,
          content: `Her üniversitenin güncel kabul koşulları ve resmî vize gereklilikleri ayrıca doğrulanmalıdır.\n\n1. Öğrenci profilini ve hedef intake'i doğrula.\n2. Transkript, diploma, dil belgesi (IELTS UKVI), SOP ve referansları kontrol et.\n3. Başvuru kanalını belirle: doğrudan mı, servis sağlayıcı mı (ApplyBoard / SI-UK / KC)?\n4. Gönderim öncesinde son tarih, ücret ve başvuru koşullarını teyit et.\n5. Sonucun ardından depozito, burs, CAS ve vize takibini görevleştir.`,
        },
        {
          title: "Servis sağlayıcılarla görüşme standardı",
          category: "SERVIS_SAGLAYICI",
          status: "PUBLISHED",
          visibility: "ALL_STAFF",
          isPinned: true,
          authorId: adminUser?.id ?? null,
          updatedById: adminUser?.id ?? null,
          content: `ApplyBoard, Adventus.io, KC Overseas ve SI-UK ile yapılan tüm ön görüşmeler başvuru kartı altında "Sağlayıcı Görüşmeleri" sekmesine işlenmelidir.\n\n- Her görüşmede temas edilen yetkili kişi ve takip tarihi belirtilmelidir.\n- Aktif başvuru gönderildikten sonra kanal kilitlenir; kanal değişikliği yalnızca yönetici onayı ile yapılır.\n- Komisyon oranları intake ve seviyeye göre doğrulanmalıdır.`,
        },
        {
          title: "İtalya üniversite başvurularında belge kontrolü",
          category: "ULKE_VIZE",
          status: "DRAFT",
          visibility: "INTERNAL_ONLY",
          isPinned: false,
          authorId: adminUser?.id ?? null,
          updatedById: adminUser?.id ?? null,
          content: `İtalya lisans ve yüksek lisans başvurularında Universitaly ön kayıt takvimi, DOV (Dichiarazione di Valore) / CIMEA denklik süreci ve apostil gereklilikleri en geç Nisan ayında kontrol edilmelidir.`,
        },
        {
          title: "Öğrenci dosyasında haftalık kontrol prosedürü",
          category: "IC_PROSEDUR",
          status: "PUBLISHED",
          visibility: "ALL_STAFF",
          isPinned: false,
          authorId: adminUser?.id ?? null,
          updatedById: adminUser?.id ?? null,
          content: `Her Pazartesi sabahı danışmanlar kendi dosyalarındaki:\n- 7 günden uzun süredir güncellenmemiş başvuruları,\n- Yanıt bekleyen sağlayıcı görüşmelerini,\n- Eksik belge ve yaklaşan ödeme/vize vadelerini kontrol etmelidir.`,
        },
      ],
    });
  }

  // 7. Yaz Okulları & Geziler Programs, Addons, SchoolGroups & Sample Registrations
  const summerProgCount = await prisma.summerProgram.count();
  if (summerProgCount === 0) {
    const p1 = await prisma.summerProgram.create({
      data: {
        kind: "SUMMER_SCHOOL",
        name: "Kingsbridge Junior Summer",
        place: "Cambridge, İngiltere",
        country: "İngiltere",
        ageRange: "12–17",
        dateRangeText: "05.07–19.07.2027",
        startDate: new Date("2027-07-05"),
        endDate: new Date("2027-07-19"),
        currency: "GBP",
        individualPrice: 2950,
        groupPrice: 2750,
        capacity: 60,
        includedItems: "Yurt konaklama, haftada 15 saat ders, akşam aktiviteleri, 2 tam gün gezi",
      },
    });
    const p2 = await prisma.summerProgram.create({
      data: {
        kind: "SUMMER_SCHOOL",
        name: "Thames Valley Junior Camp",
        place: "Reading, İngiltere",
        country: "İngiltere",
        ageRange: "10–15",
        dateRangeText: "12.07–26.07.2027",
        startDate: new Date("2027-07-12"),
        endDate: new Date("2027-07-26"),
        currency: "GBP",
        individualPrice: 2650,
        groupPrice: 2490,
        capacity: 40,
        includedItems: "Aile yanı / yurt, haftada 15 saat ders, spor ve aktiviteler",
      },
    });
    const p3 = await prisma.summerProgram.create({
      data: {
        kind: "SUMMER_SCHOOL",
        name: "Malta Sun English Camp",
        place: "St Julian's, Malta",
        country: "Malta",
        ageRange: "12–17",
        dateRangeText: "19.07–02.08.2027",
        startDate: new Date("2027-07-19"),
        endDate: new Date("2027-08-02"),
        currency: "EUR",
        individualPrice: 1950,
        groupPrice: 1850,
        capacity: 30,
        includedItems: "Kampüs konaklama, haftada 20 ders, plaj ve tekne aktiviteleri",
      },
    });
    const p4 = await prisma.summerProgram.create({
      data: {
        kind: "SUMMER_SCHOOL",
        name: "Dublin Junior Academy",
        place: "Dublin, İrlanda",
        country: "İrlanda",
        ageRange: "13–17",
        dateRangeText: "28.06–19.07.2027",
        startDate: new Date("2027-06-28"),
        endDate: new Date("2027-07-19"),
        currency: "EUR",
        individualPrice: 2900,
        groupPrice: 2750,
        capacity: 20,
        includedItems: "Yurt konaklama, 3 hafta ders, hafta sonu gezileri",
      },
    });
    const t1 = await prisma.summerProgram.create({
      data: {
        kind: "CULTURE_TRIP",
        name: "Roma–Floransa Kültür Gezisi",
        place: "İtalya",
        country: "İtalya",
        ageRange: "14–18",
        dateRangeText: "22.06–27.06.2027",
        startDate: new Date("2027-06-22"),
        endDate: new Date("2027-06-27"),
        currency: "EUR",
        individualPrice: 1150,
        groupPrice: 1090,
        capacity: 50,
        includedItems: "5 gece otel, rehberli müze girişleri, şehirler arası tren",
      },
    });

    const k1 = await prisma.summerAddon.create({
      data: {
        name: "Londra Kültür Günleri",
        currency: "GBP",
        price: 390,
        includedItems: "2 gün: British Museum, Westminster, Thames tekne turu",
      },
    });
    const k2 = await prisma.summerAddon.create({
      data: {
        name: "Oxford & Stratford Günü",
        currency: "GBP",
        price: 120,
        includedItems: "Rehberli günübirlik tur",
      },
    });
    const k3 = await prisma.summerAddon.create({
      data: {
        name: "Paris Uzantısı (3 gün)",
        currency: "GBP",
        price: 640,
        includedItems: "Eurostar, 2 gece otel, Louvre & Seine",
      },
    });
    const k4 = await prisma.summerAddon.create({
      data: {
        name: "Gozo & Valletta Turu",
        currency: "EUR",
        price: 140,
        includedItems: "Tam gün tekne + şehir turu",
      },
    });
    const k5 = await prisma.summerAddon.create({
      data: {
        name: "Galway & Moher Kayalıkları",
        currency: "EUR",
        price: 180,
        includedItems: "Tam gün otobüs turu",
      },
    });

    await prisma.summerProgramAddon.createMany({
      data: [
        { programId: p1.id, addonId: k1.id },
        { programId: p1.id, addonId: k2.id },
        { programId: p1.id, addonId: k3.id },
        { programId: p2.id, addonId: k1.id },
        { programId: p2.id, addonId: k2.id },
        { programId: p2.id, addonId: k3.id },
        { programId: p3.id, addonId: k4.id },
        { programId: p4.id, addonId: k5.id },
      ],
    });

    const g1 = await prisma.schoolGroup.create({
      data: {
        institutionName: "Ege Bilim Koleji",
        city: "İzmir",
        institutionType: "Kolej",
        teacherName: "Ayla Erdem",
        teacherPhone: "(532) 000 21 01",
        programId: p1.id,
        includedAddonIds: [k1.id],
        capacity: 20,
        freeRatioRule: "15 öğrenciye 1 ücretsiz refakatçi",
        flightInfo: "İzmir → Londra (opsiyonlu)",
        visaDocDeadline: new Date("2027-04-01"),
        paymentPlanTemplate: ["2026-10-01", "2026-11-15", "2027-01-15", "2027-03-15", "2027-05-15"],
      },
    });
    const g2 = await prisma.schoolGroup.create({
      data: {
        institutionName: "Karadeniz Koleji",
        city: "Samsun",
        institutionType: "Kolej",
        teacherName: "Murat Yalçın",
        teacherPhone: "(532) 000 21 02",
        programId: p2.id,
        includedAddonIds: [],
        capacity: 15,
        freeRatioRule: "15 öğrenciye 1 ücretsiz refakatçi",
        flightInfo: "Samsun → İstanbul → Londra",
        visaDocDeadline: new Date("2027-04-10"),
        paymentPlanTemplate: ["2026-11-25", "2027-01-25", "2027-03-25", "2027-05-25"],
      },
    });
    await prisma.schoolGroup.create({
      data: {
        institutionName: "Boğaziçi Anadolu Lisesi",
        city: "İstanbul",
        institutionType: "Lise",
        teacherName: "Seda Karaca",
        teacherPhone: "(532) 000 21 03",
        programId: t1.id,
        includedAddonIds: [],
        capacity: 30,
        freeRatioRule: "12 öğrenciye 1 ücretsiz refakatçi",
        flightInfo: "İstanbul → Roma",
        visaDocDeadline: new Date("2027-04-15"),
        paymentPlanTemplate: ["2026-10-01", "2026-11-15", "2027-01-15", "2027-03-15"],
      },
    });

    // Seed 6 rich sample summer registrations (4 group + 2 individual)
    const passwordHash = await bcrypt.hash("Password123!", 10);
    const sampleRegs = [
      {
        child: "Ada Doğan",
        email: "ada.dogan.summer@example.com",
        age: 15,
        grade: "10. sınıf",
        school: "Ege Bilim Koleji",
        guardian: "Hande Doğan",
        phone: "(533) 000 08 21",
        type: "GROUP" as const,
        groupId: g1.id,
        programId: p1.id,
        addons: [k1.id],
        total: 3140,
        cur: "GBP" as const,
        contractStatus: "SIGNED",
        ukviStatus: "Randevu alındı",
        gwf: "GWF016647403",
        shirt: "L",
        health: "Astım — inhaler kullanıyor",
        paidCount: 2,
        notifiedIdx: -1,
        hasForm: true,
        tc: "14524157561",
        passport: "U33974560",
      },
      {
        child: "Melis Yıldız",
        email: "melis.yildiz.summer@example.com",
        age: 11,
        grade: "6. sınıf",
        school: "Ege Bilim Koleji",
        guardian: "Okan Yıldız",
        phone: "(535) 000 02 94",
        type: "GROUP" as const,
        groupId: g1.id,
        programId: p1.id,
        addons: [k1.id],
        total: 3140,
        cur: "GBP" as const,
        contractStatus: "SIGNED",
        ukviStatus: "Form gönderildi & ödendi",
        gwf: "GWF011027942",
        shirt: "S",
        health: "Yok",
        paidCount: 0,
        notifiedIdx: 0,
        hasForm: true,
        tc: "18726653898",
        passport: "U78912806",
      },
      {
        child: "Toprak Koç",
        email: "toprak.koc.summer@example.com",
        age: 12,
        grade: "7. sınıf",
        school: "Ege Bilim Koleji",
        guardian: "Ahmet Koç",
        phone: "(537) 000 47 50",
        type: "GROUP" as const,
        groupId: g1.id,
        programId: p1.id,
        addons: [k1.id],
        total: 3140,
        cur: "GBP" as const,
        contractStatus: "PENDING_SIGNATURE",
        ukviStatus: "Form dolduruluyor",
        gwf: "GWF013924815",
        shirt: "M",
        health: "Fıstık alerjisi",
        paidCount: 1,
        notifiedIdx: -1,
        hasForm: true,
        tc: "11071977918",
        passport: "U97335338",
      },
      {
        child: "Lina Arslan",
        email: "lina.arslan.summer@example.com",
        age: 14,
        grade: "9. sınıf",
        school: "Karadeniz Koleji",
        guardian: "Derya Arslan",
        phone: "(534) 000 55 21",
        type: "GROUP" as const,
        groupId: g2.id,
        programId: p2.id,
        addons: [],
        total: 2490,
        cur: "GBP" as const,
        contractStatus: "NOT_SENT",
        ukviStatus: "Başlanmadı",
        gwf: "",
        shirt: "M",
        health: "Yok",
        paidCount: 1,
        notifiedIdx: 1,
        hasForm: false,
        tc: "",
        passport: "",
      },
      {
        child: "Kuzey Demir",
        email: "kuzey.demir.summer@example.com",
        age: 15,
        grade: "10. sınıf",
        school: "Özel Ata Koleji",
        guardian: "Esra Demir",
        phone: "(532) 000 63 97",
        type: "INDIVIDUAL" as const,
        groupId: null,
        programId: p1.id,
        addons: [k1.id, k3.id],
        total: 3980,
        cur: "GBP" as const,
        contractStatus: "SIGNED",
        ukviStatus: "Randevu alındı",
        gwf: "GWF094017462",
        shirt: "L",
        health: "Yok",
        paidCount: 2,
        notifiedIdx: -1,
        hasForm: true,
        tc: "15053856910",
        passport: "U45461608",
      },
      {
        child: "Defne Aydın",
        email: "defne.aydin.summer@example.com",
        age: 13,
        grade: "8. sınıf",
        school: "Cumhuriyet Ortaokulu",
        guardian: "Pınar Aydın",
        phone: "(536) 000 56 77",
        type: "INDIVIDUAL" as const,
        groupId: null,
        programId: p3.id,
        addons: [k4.id],
        total: 2090,
        cur: "EUR" as const,
        contractStatus: "PENDING_SIGNATURE",
        ukviStatus: "Başlanmadı",
        gwf: "",
        shirt: "S",
        health: "Yok",
        paidCount: 1,
        notifiedIdx: -1,
        hasForm: false,
        tc: "",
        passport: "",
      },
    ];

    const summerDocTypes = [
      "PASSPORT",
      "VISA_APPLICATION_FORM",
      "CONSENT_FORM",
      "HEALTH_ALLERGY_FORM",
      "TRAVEL_INSURANCE",
      "STUDENT_CERTIFICATE",
      "PHOTO_CONSENT",
    ] as const;

    for (const s of sampleRegs) {
      const userId = crypto.randomUUID();
      await prisma.user.create({
        data: {
          id: userId,
          email: s.email,
          fullName: s.child,
          phone: s.phone,
          role: "STUDENT",
          passwordHash,
          isActive: true,
        },
      });

      const guardian = await prisma.guardian.create({
        data: {
          fullName: s.guardian,
          phone: s.phone,
          email: s.email.replace(".summer", ".veli"),
          portalToken: crypto.randomBytes(16).toString("hex"),
          portalTokenExpiresAt: new Date("2027-09-01"),
        },
      });

      const student = await prisma.student.create({
        data: {
          userId,
          advisorId: adminUser?.id ?? null,
          program: "SUMMER_CAMP",
          termYear: 2027,
          groupName: s.groupId ? s.school : "Bireysel",
          enrollmentLabel: `Yaz Okulu 2027`,
          isActive: true,
        },
      });

      await prisma.studentProfile.create({
        data: {
          studentId: student.id,
          nationalId: s.tc ? encryptSensitive(s.tc) : "",
          passportNumber: s.passport ? encryptSensitive(s.passport) : null,
          dateOfBirth: new Date(`${2027 - s.age}-05-14`),
          placeOfBirth: "İzmir",
          city: "İzmir",
          emergencyContactName: s.guardian,
          emergencyContactPhone: s.phone,
        },
      });

      const reg = await prisma.summerRegistration.create({
        data: {
          studentId: student.id,
          guardianId: guardian.id,
          type: s.type,
          groupId: s.groupId,
          programId: s.programId,
          selectedAddonIds: s.addons,
          studentAge: s.age,
          studentGrade: s.grade,
          studentSchool: s.school,
          totalAmount: s.total,
          currency: s.cur,
          ukviLink: s.gwf ? "https://visas-immigration.service.gov.uk/" : null,
          ukviGwf: s.gwf || null,
          ukviStatus: s.ukviStatus,
          ukviAppointmentDate: s.ukviStatus === "Randevu alındı" ? new Date("2027-03-16") : null,
          shirtSize: s.shirt,
          healthNotes: s.health,
          kvkkAccepted: s.contractStatus === "SIGNED",
          photoConsentAccepted: s.contractStatus === "SIGNED",
        },
      });

      // Contract
      await prisma.contract.create({
        data: {
          studentId: student.id,
          program: "SUMMER_CAMP",
          title: `${s.child} — Yaz Okulu Katılım Sözleşmesi`,
          provider: "PANDADOC",
          status: s.contractStatus,
          sentAt: s.contractStatus !== "NOT_SENT" ? new Date("2026-10-02") : null,
          signedAt: s.contractStatus === "SIGNED" ? new Date("2026-10-04T21:14:00Z") : null,
          signedByName: s.contractStatus === "SIGNED" ? s.guardian : null,
          kvkkAccepted: s.contractStatus === "SIGNED",
          photoConsentAccepted: s.contractStatus === "SIGNED",
        },
      });

      // Payment + 4 Installments
      const dueDates = ["2026-10-15", "2026-11-15", "2027-02-15", "2027-05-15"];
      const baseAmt = Math.floor(s.total / dueDates.length / 10) * 10;
      const payment = await prisma.payment.create({
        data: {
          studentId: student.id,
          description: `Yaz Okulu 2027 Program Ücreti (${s.school})`,
          totalAmount: s.total,
          currency: s.cur,
          status: s.paidCount >= dueDates.length ? "PAID" : s.paidCount > 0 ? "PARTIALLY_PAID" : "PENDING",
        },
      });

      for (let idx = 0; idx < dueDates.length; idx++) {
        const amt = idx === dueDates.length - 1 ? s.total - baseAmt * (dueDates.length - 1) : baseAmt;
        const isPaid = idx < s.paidCount;
        const isNotified = !isPaid && idx === s.notifiedIdx;
        const due = new Date(dueDates[idx]);
        const isOverdue = !isPaid && !isNotified && due < new Date();
        await prisma.installment.create({
          data: {
            paymentId: payment.id,
            sequence: idx + 1,
            amount: amt,
            currency: s.cur,
            dueDate: due,
            isPaid,
            paidAt: isPaid ? due : null,
            paidAmount: isPaid ? amt : null,
            status: isPaid ? "PAID" : isNotified ? "NOTIFIED" : isOverdue ? "OVERDUE" : "PENDING",
            notifiedAt: isNotified ? new Date() : null,
            notifiedBy: isNotified ? s.guardian : null,
          },
        });
      }

      // 7 Documents
      for (let di = 0; di < summerDocTypes.length; di++) {
        const docType = summerDocTypes[di];
        const isApproved = di < (s.hasForm ? 5 : 2);
        const isPendingUpload = !isApproved && di === 5;
        if (isApproved || isPendingUpload) {
          await prisma.document.create({
            data: {
              studentId: student.id,
              type: docType,
              fileName: `${docType.toLowerCase()}.pdf`,
              fileUrl: `/uploads/demo/${docType.toLowerCase()}.pdf`,
              verificationStatus: isApproved ? "APPROVED" : "PENDING",
              uploadedByStudent: true,
              uploadedToUkvi: isApproved && di < 2 && !!s.gwf,
              ukviUploadedAt: isApproved && di < 2 && !!s.gwf ? new Date() : null,
            },
          });
        }
      }

      // Form Submission
      if (s.hasForm) {
        const [ad, ...soyadArr] = s.child.split(" ");
        await prisma.formSubmission.create({
          data: {
            studentId: student.id,
            summerRegistrationId: reg.id,
            status: "SUBMITTED",
            submittedBy: s.guardian,
            data: {
              ad,
              soyad: soyadArr.join(" "),
              tc: s.tc,
              dtarih: `${2027 - s.age}-05-14`,
              dyeri: "İzmir",
              cinsiyet: "Kız",
              okul: s.school,
              sinif: s.grade.replace(". sınıf", ""),
              il: "İzmir",
              ilce: "Konak",
              adres: "Örnek Mah. Çınar Sok. No:12 D:4, Konak, İzmir",
              evDurum: "Ev sahibi",
              evSure: "8",
              saglik: s.health === "Yok" ? "Yok" : "Var",
              saglikAck: s.health === "Yok" ? "" : s.health,
              beden: s.shirt,
              ptur: "Bordo",
              pno: s.passport,
              pver: "2025-06-11",
              pbit: "2030-06-11",
              pmakam: "İzmir İl Nüfus",
              v1yak: "Anne",
              v1ad: s.guardian.split(" ")[0],
              v1soyad: s.guardian.split(" ").slice(1).join(" "),
              v1dt: "1981-09-17",
              v1uyruk: "TC",
              v1tel: s.phone,
              v1mail: s.email.replace(".summer", ".veli"),
              v1meslek: "Muhasebeci",
              v1seyahat: "Hayır",
              iletisim: "1. veli",
              odemeKisi: "1. veli",
              vizeKisi: "1. veli",
              masrafKim: "Anne ve baba",
              ukOnce: "Hayır",
              vizeRed: "Hayır",
            },
          },
        });
      }

      await prisma.activityLog.create({
        data: {
          studentId: student.id,
          actorName: "Sistem",
          actionType: "SUMMER_REG_CREATED",
          title: "Yaz Okulu kaydı oluşturuldu",
          description: `${s.school} · ${s.type === "GROUP" ? "Grup" : "Bireysel"}`,
        },
      });
    }
  }

  // 8. Link existing Academy applications to ServiceProviders + sample tasks & discussions
  const academyApps = await prisma.academicApplication.findMany({ take: 10 });
  const providerSlugs = ["applyboard", "adventus", "kc-overseas", "si-uk", "direct"];
  for (let i = 0; i < academyApps.length; i++) {
    const app = academyApps[i];
    if (!app.providerId) {
      const slug = providerSlugs[i % providerSlugs.length];
      await prisma.academicApplication.update({
        where: { id: app.id },
        data: {
          providerId: providerMap[slug],
          lastUpdatedAt: app.updatedAt,
        },
      });
    }
    const taskCount = await prisma.task.count({ where: { applicationId: app.id } });
    if (taskCount === 0) {
      await prisma.task.create({
        data: {
          title: `${app.institutionName} başvuru evrak kontrolü ve sağlayıcı takibi`,
          priority: i === 0 ? "HIGH" : "NORMAL",
          status: "OPEN",
          program: "ACADEMY",
          studentId: app.studentId,
          applicationId: app.id,
          assignedToId: adminUser?.id ?? null,
          createdById: adminUser?.id ?? null,
          dueDate: new Date(Date.now() + (i + 2) * 86400000),
        },
      });
    }
    const discCount = await prisma.providerDiscussion.count({ where: { applicationId: app.id } });
    if (discCount === 0 && i < 3) {
      await prisma.providerDiscussion.create({
        data: {
          applicationId: app.id,
          providerId: providerMap[providerSlugs[i % providerSlugs.length]],
          providerName: providers[i % providers.length].name,
          contactPerson: "Regional Admissions Team",
          summary: "Başvuru koşulları, burs uygunluğu ve komisyon oranı teyit edildi.",
          status: i === 0 ? "AWAITING_REPLY" : "REPLIED",
          followUpDate: new Date(Date.now() + 3 * 86400000),
          createdById: adminUser?.id ?? null,
        },
      });
    }
  }

  console.log("✅ Advice CRM v2 seed complete!");
}

main()
  .catch((e) => {
    console.error("Seed v2 error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
