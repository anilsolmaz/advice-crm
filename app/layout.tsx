// app/layout.tsx
import { Suspense } from "react";
import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { NavigationProgressBar } from "@/components/crm/navigation/NavigationProgressBar";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Advice Yurtdışı Eğitim | CRM & Öğrenci Portalı",
  description: "Advice Yurtdışı Eğitim — Work and Travel, Akademi, Dil Okulları, Yaz Okulu ve Vize Danışmanlığı Yönetim Portalı",
  icons: {
    icon: "/advice-logo.svg",
    shortcut: "/advice-logo.svg",
    apple: "/advice-logo.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" className={plusJakartaSans.variable}>
      <body className="font-sans antialiased min-h-screen bg-slate-50 text-slate-900 selection:bg-brand-100 selection:text-brand-900">
        <Suspense fallback={null}>
          <NavigationProgressBar />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
