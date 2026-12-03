// app/api/search/route.ts
// Global Cmd/Ctrl+K or '/' search across Students, Summer Registrations (GWF/Guardian/School),
// Leads, and Information Hub articles.
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "STUDENT") {
    return NextResponse.json({ results: [] }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const allowed = user.advisorProfile?.allowedPrograms ?? [];
  const canViewAll = user.advisorProfile?.canViewAllLeads ?? true;

  const studentScope =
    user.role === "ADMIN" || user.role === "ACCOUNTING"
      ? {}
      : canViewAll && allowed.length > 0
      ? { OR: [{ advisorId: user.id }, { program: { in: allowed } }] }
      : canViewAll
      ? {}
      : { advisorId: user.id };

  const canSeeSummer =
    user.role === "ADMIN" ||
    user.role === "ACCOUNTING" ||
    (canViewAll && (allowed.length === 0 || allowed.includes("SUMMER_CAMP")));

  const [students, summerRegs, leads, articles] = await Promise.all([
    prisma.student.findMany({
      where: {
        ...studentScope,
        OR: [
          { user: { fullName: { contains: q, mode: "insensitive" } } },
          { user: { email: { contains: q, mode: "insensitive" } } },
          { user: { phone: { contains: q, mode: "insensitive" } } },
          { groupName: { contains: q, mode: "insensitive" } },
          { profile: { passportNumber: { contains: q, mode: "insensitive" } } },
          { profile: { nationalId: { contains: q, mode: "insensitive" } } },
        ],
      },
      include: { user: true },
      take: 6,
      orderBy: { createdAt: "desc" },
    }),
    canSeeSummer
      ? prisma.summerRegistration.findMany({
          where: {
            OR: [
              { ukviGwf: { contains: q, mode: "insensitive" } },
              { studentSchool: { contains: q, mode: "insensitive" } },
              { guardian: { fullName: { contains: q, mode: "insensitive" } } },
              { guardian: { phone: { contains: q, mode: "insensitive" } } },
              { student: { user: { fullName: { contains: q, mode: "insensitive" } } } },
            ],
          },
          include: {
            student: { include: { user: true } },
            guardian: true,
            program: true,
          },
          take: 6,
        })
      : Promise.resolve([]),
    prisma.lead.findMany({
      where: {
        ...studentScope,
        OR: [
          { fullName: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 5,
      orderBy: { createdAt: "desc" },
    }),
    prisma.informationHubArticle.findMany({
      where: {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { content: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 4,
      orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
    }),
  ]);

  const results = [
    ...summerRegs.map((r) => ({
      id: `summer-${r.id}`,
      type: "YAZ OKULU",
      title: r.student.user.fullName,
      subtitle: `Veli: ${r.guardian?.fullName || "—"} · ${r.program.name}${r.ukviGwf ? ` · ${r.ukviGwf}` : ""}`,
      href: `/summer-camp?reg=${r.id}`,
    })),
    ...students.map((s) => ({
      id: `student-${s.id}`,
      type: "ÖĞRENCİ",
      title: s.user.fullName,
      subtitle: `${s.program.replace(/_/g, " ")} · ${s.user.email}${s.user.phone ? ` · ${s.user.phone}` : ""}`,
      href: `/students/${s.id}`,
    })),
    ...leads.map((l) => ({
      id: `lead-${l.id}`,
      type: "LEAD",
      title: l.fullName,
      subtitle: `${l.phone} · ${l.email}`,
      href: `/leads?search=${encodeURIComponent(l.fullName)}`,
    })),
    ...articles.map((a) => ({
      id: `hub-${a.id}`,
      type: "INFO HUB",
      title: a.title,
      subtitle: a.category,
      href: `/information-hub?article=${a.id}`,
    })),
  ];

  return NextResponse.json({ results });
}
