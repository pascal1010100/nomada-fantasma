import { Suspense } from "react";
import GhostSearchIndex from "../components/GhostSearchIndex";
import { Analytics } from "@vercel/analytics/next";
import AnalyticsConsent from "../components/analytics/AnalyticsConsent";
import "../globals.css";
import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/app/providers/theme-provider";
import ChatButton from "../components/ChatButton";
import { GhostGuideProvider } from "../components/GhostGuideContext";
import Navbar from "../components/layout/Navbar";
import LocaleShell from "../components/layout/LocaleShell";
import Footer from "../components/layout/Footer";
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { BRAND_SOCIAL_IMAGE, SITE_URL } from "@/app/lib/seo";

const siteDescription =
  "Experiencias locales, rutas, guias y transportes alrededor del Lago de Atitlan.";

// Metadata de la aplicación (Podemos hacer esto dinámico después)
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Nómada Fantasma",
  description: siteDescription,
  keywords: ["Atitlan", "San Pedro", "tours", "guias locales", "shuttles", "experiencias"],
  manifest: "/site.webmanifest",
  icons: {
    apple: [
      { url: "/apple-touch-icon.png?v=20260323", sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    type: "website",
    locale: "es_GT",
    url: "https://nomadafantasma.com",
    title: "Nómada Fantasma",
    description: siteDescription,
    siteName: "Nómada Fantasma",
    images: [
      {
        url: new URL(BRAND_SOCIAL_IMAGE, SITE_URL).href,
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "Nómada Fantasma",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Nómada Fantasma",
    description: siteDescription,
    images: [new URL(BRAND_SOCIAL_IMAGE, SITE_URL).href],
    creator: "@nomadafantasma",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#d8e4f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  // Ensure that the incoming `locale` is valid
  if (!['en', 'es'].includes(locale)) {
    notFound();
  }

  // Load messages for the current locale
  // `getMessages` expects an options object; passing the locale string directly does
  // nothing because the function reads `opts?.locale`. We need to use
  // `{ locale }` so the correct translation file is loaded.
  const messages = await getMessages({ locale });
  // Email and API translations are only consumed on the server.
  // Keep the complete request catalog available to server-side getTranslations.
  const serverOnlyNamespaces = new Set(["ShuttleEmail", "GuideEmail", "ReservationEmail", "ReservationApi"]);
  const clientMessages = Object.fromEntries(
    Object.entries(messages).filter(([namespace]) => !serverOnlyNamespaces.has(namespace))
  );

  return (
    <html lang={locale} className="dark" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="font-sans antialiased bg-background text-foreground min-h-screen flex flex-col"
      >
        <NextIntlClientProvider locale={locale} messages={clientMessages}>
          <ThemeProvider>
            <GhostGuideProvider>
            <LocaleShell navbar={<Navbar />} footer={<Footer locale={locale} />} chat={<><Suspense fallback={null}><GhostSearchIndex locale={locale} /></Suspense><ChatButton /></>}>
              {children}
            </LocaleShell>
            </GhostGuideProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
        {process.env.VERCEL_ENV === "production" && <Analytics />}
        <AnalyticsConsent locale={locale} mode={process.env.VERCEL_ENV === "production" ? "production" : process.env.VERCEL_ENV === "preview" ? "preview" : "off"} />
      </body>
    </html>
  );
}
