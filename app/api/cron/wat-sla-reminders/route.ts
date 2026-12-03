// app/api/cron/wat-sla-reminders/route.ts
import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/session";
import {
  sendNotification,
  triggerPaymentReminderNotification,
} from "@/lib/notifications/notificationEngine";
import { formatDateShort } from "@/lib/utils/date";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorizeCronOrAdmin(req: Request): Promise<
  | { ok: true }
  | { ok: false; status: number; error: string }
> {
  const authHeader = req.headers.get("authorization") || "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const cronHeader = req.headers.get("x-cron-secret")?.trim() || bearerToken;

  if (cronHeader) {
    const configuredSecret = process.env.CRON_SECRET;
    if (!configuredSecret) {
      return { ok: false, status: 503, error: "CRON_SECRET tanımlı değil." };
    }
    const a = Buffer.from(cronHeader, "utf8");
    const b = Buffer.from(configuredSecret, "utf8");
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return { ok: true };
    }
    return { ok: false, status: 401, error: "Geçersiz CRON_SECRET." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, status: 401, error: "Oturum veya CRON_SECRET gerekli." };
  }
  if (user.role !== "ADMIN") {
    return { ok: false, status: 403, error: "Sadece yönetici tetikleyebilir." };
  }
  return { ok: true };
}

async function runWatSlaCheck() {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const sevenDaysAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const threeDaysAhead = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  const students = await prisma.student.findMany({
    where: {
      isActive: true,
      program: "WORK_AND_TRAVEL",
    },
    include: {
      user: true,
      advisor: { select: { id: true, fullName: true, email: true } },
      profile: true,
      watDetail: true,
      payments: {
        include: {
          installments: {
            where: { isPaid: false },
            orderBy: { dueDate: "asc" },
          },
        },
      },
    },
  });

  const sent = { passport: 0, visa: 0, payment: 0 };
  let skippedDuplicates = 0;

  async function wasRecentlyNotified(userId: string, title: string): Promise<boolean> {
    const existing = await prisma.notification.findFirst({
      where: {
        userId,
        title,
        createdAt: { gte: sevenDaysAgo },
      },
      select: { id: true },
    });
    return Boolean(existing);
  }

  for (const st of students) {
    // 1. Passport expiry check (< 6 months beyond program end or current date)
    if (st.profile?.passportExpiry) {
      const refEnd =
        st.watDetail?.usDepartureDate || st.watDetail?.jobEndDate || now;
      const minValidDate = new Date(
        refEnd.getTime() + 180 * 24 * 60 * 60 * 1000,
      );
      if (st.profile.passportExpiry < minValidDate) {
        const title = "SLA Uyarısı: Pasaport Geçerlilik Süresi < 6 Ay";
        if (await wasRecentlyNotified(st.userId, title)) {
          skippedDuplicates++;
        } else {
          const expStr = formatDateShort(st.profile.passportExpiry);
          await prisma.notification.create({
            data: {
              userId: st.userId,
              type: "DEADLINE",
              title,
              message: `Pasaport bitiş tarihiniz (${expStr}) program bitişinden itibaren 6 aydan az görünüyor. Lütfen yenileyin veya danışmanınızla görüşün.`,
              linkUrl: "/profilim",
            },
          });
          if (st.advisorId) {
            await prisma.notification.create({
              data: {
                userId: st.advisorId,
                type: "DEADLINE",
                title: `${st.user.fullName} — Pasaport Süre Uyarısı`,
                message: `Pasaport geçerlilik tarihi (${expStr}) 6 ay kuralı sınırının altında.`,
                linkUrl: `/students/${st.id}`,
              },
            });
          }
          await sendNotification({
            studentId: st.id,
            to: {
              name: st.user.fullName,
              email: st.user.email,
              phone: st.user.phone || undefined,
            },
            subject: title,
            content: `Sayın ${st.user.fullName}, pasaport bitiş tarihiniz (${expStr}) J-1 programı için önerilen 6 aylık geçerlilik sınırının altındadır. Lütfen danışmanınızla iletişime geçiniz.`,
            channel: "BOTH",
          });
          sent.passport++;
        }
      }
    }

    // 2. Upcoming visa interview within 7 days
    if (
      st.watDetail?.visaInterviewDate &&
      !st.watDetail.visaApproved &&
      st.watDetail.visaStatus !== "VISA_DENIED"
    ) {
      const interview = st.watDetail.visaInterviewDate;
      if (interview >= now && interview <= sevenDaysAhead) {
        const title = "Hatırlatma: Yaklaşan J-1 Vize Mülakatı";
        if (await wasRecentlyNotified(st.userId, title)) {
          skippedDuplicates++;
        } else {
          const intStr = formatDateShort(interview);
          await prisma.notification.create({
            data: {
              userId: st.userId,
              type: "DEADLINE",
              title,
              message: `Konsolosluk vize mülakatınız ${intStr} tarihindedir. DS-2019, SEVIS makbuzu ve pasaportunuzu hazır bulundurun.`,
              linkUrl: "/programim",
            },
          });
          await sendNotification({
            studentId: st.id,
            to: {
              name: st.user.fullName,
              email: st.user.email,
              phone: st.user.phone || undefined,
            },
            subject: title,
            content: `Sayın ${st.user.fullName}, ABD vize mülakat tarihiniz ${intStr} olarak görünmektedir. Evraklarınızı son kez kontrol etmeyi unutmayınız.`,
            channel: "BOTH",
          });
          sent.visa++;
        }
      }
    }

    // 3. Overdue or due within 3 days installments
    const unpaidInsts = st.payments.flatMap((p) => p.installments);
    const urgentInst = unpaidInsts.find((i) => i.dueDate <= threeDaysAhead);
    if (urgentInst) {
      const dueStr = formatDateShort(urgentInst.dueDate);
      const title = `Taksit Hatırlatması (${dueStr})`;
      if (await wasRecentlyNotified(st.userId, title)) {
        skippedDuplicates++;
      } else {
        const amtStr = Number(urgentInst.amount).toLocaleString("tr-TR");
        await prisma.notification.create({
          data: {
            userId: st.userId,
            type: "PAYMENT_DUE",
            title,
            message: `${amtStr} ${urgentInst.currency} tutarındaki taksitinizin vade tarihi ${dueStr} olarak görünmektedir.`,
            linkUrl: "/odemelerim",
          },
        });
        await triggerPaymentReminderNotification({
          studentName: st.user.fullName,
          email: st.user.email,
          phone: st.user.phone || undefined,
          amount: amtStr,
          currency: urgentInst.currency,
          dueDate: dueStr,
        });
        sent.payment++;
      }
    }
  }

  return {
    ok: true,
    checkedStudents: students.length,
    sent,
    skippedDuplicates,
  };
}

export async function GET(req: Request) {
  const auth = await authorizeCronOrAdmin(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const summary = await runWatSlaCheck();
  return NextResponse.json(summary);
}

export async function POST(req: Request) {
  const auth = await authorizeCronOrAdmin(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const summary = await runWatSlaCheck();
  return NextResponse.json(summary);
}
