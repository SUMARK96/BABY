import type { Metadata, Viewport } from "next";
import { Amiri, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { getPublicSiteUrl } from "@/lib/env";

const amiri = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});

const ibmArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-ibm-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getPublicSiteUrl()),
  title: {
    default: "سرّنا الصغير",
    template: "%s | سرّنا الصغير",
  },
  description:
    "دعوة عائلية خاصة لحفل كشف جنس المولود · الجمعة 25 ديسمبر 2026، الساعة 9:00 مساءً بتوقيت دبي.",
  openGraph: {
    title: "سرّنا الصغير",
    description:
      "انضموا إلى عائلتنا يوم الجمعة 25 ديسمبر 2026 الساعة 9:00 مساءً بتوقيت دبي لنشارككم أجمل خبر.",
    type: "website",
    locale: "ar_AE",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fbf8f3",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${amiri.variable} ${ibmArabic.variable}`}
    >
      <body className="font-body-ar antialiased selection:bg-[#d7be93]/40 selection:text-[#2c2621]">
        {children}
      </body>
    </html>
  );
}
