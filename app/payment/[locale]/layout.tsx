import '../../globals.css';
import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Booking review | Nómada Fantasma',
  description: 'Private booking review and secure checkout.',
  robots: { index: false, follow: false, noarchive: true },
  referrer: 'no-referrer',
};
export const viewport: Viewport = { themeColor: '#0b1422', width: 'device-width', initialScale: 1 };

export default async function PaymentLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== 'en' && locale !== 'es') notFound();
  // Isolated payment layout: no analytics, chat widget or marketing scripts.
  return <html lang={locale} className="dark"><body className="min-h-screen bg-[#0b1422] font-sans antialiased">{children}</body></html>;
}
