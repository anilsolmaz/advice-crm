// app/(portal)/layout.tsx
import { requireStudent } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { PortalNavbar } from "@/components/portal/navigation/PortalNavbar";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireStudent();

  // Count pending approvals across all enrollments of the student user
  const pendingApprovalsCount = await prisma.pendingApproval.count({
    where: {
      student: { userId: user.id },
      status: "PENDING",
    },
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans print:bg-white">
      <PortalNavbar user={user} pendingApprovalsCount={pendingApprovalsCount} />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 print:p-0 print:max-w-none">
        {children}
      </main>
      <footer className="border-t border-gray-200 bg-white py-6 text-center text-xs text-gray-500 print:hidden">
        <p>© {new Date().getFullYear()} Advice Yurtdışı Eğitim. Tüm hakları saklıdır.</p>
        <p className="mt-1 text-gray-400">Danışmanlık &amp; Destek Hattı: bilgi@adviceyed.com</p>
      </footer>
    </div>
  );
}
