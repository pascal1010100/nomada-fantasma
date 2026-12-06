import { Analytics } from "@vercel/analytics/next";
import "../globals.css";
import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/app/providers/theme-provider";
import ChatButton from "../components/ChatButton";
import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';

const siteDescription =
  "Experiencias locales, rutas, guias y transportes alrededor del Lago de Atitlan.";

// Metadata de la aplicación (Podemos hacer esto dinámico después)
export const metadata: Metadata = {
  metadataBase: new URL('https://nomadafantasma.com'),
  title: "Nómada Fantasma",
  description: siteDescription,
  keywords: ["Atitlan", "San Pedro", "tours", "guias locales", "shuttles", "experiencias"],
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico?v=20260323", sizes: "32x32" },
      { url: "/icon-192x192.png?v=20260323", sizes: "192x192", type: "image/png" },
      { url: "/icon-256x256.png?v=20260323", sizes: "256x256", type: "image/png" },
      { url: "/icon-384x384.png?v=20260323", sizes: "384x384", type: "image/png" },
      { url: "/icon-512x512.png?v=20260323", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png?v=20260323", sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    type: "website",
    locale: "es_ES", // TODO: Dynamic locale
    url: "https://nomadafantasma.com",
    title: "Nómada Fantasma",
    description: siteDescription,
    siteName: "Nómada Fantasma",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Nómada Fantasma",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Nómada Fantasma",
    description: siteDescription,
    images: ["/og-image.jpg"],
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
            <div className="relative z-0 flex-1">
              <Navbar />
              <main id="main" className="relative z-0">
                {children}
              </main>
              <Footer locale={locale} />
            </div>
            <ChatButton />
          </ThemeProvider>
        </NextIntlClientProvider>
        {process.env.VERCEL_ENV === "production" && <Analytics />}
      </body>
    </html>
  );
}
