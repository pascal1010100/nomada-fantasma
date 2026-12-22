// app/mapa/layout.tsx
import { localizedMetadata } from '@/app/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, "/mapa", "Lake Atitlán Travel Map | Nómada Fantasma", "Explore useful places in Lake Atitlán: Wi-Fi, lodging, coworking, ATMs, docks and local activities.")
        : localizedMetadata(locale, "/mapa", "Mapa del Lago de Atitlán | Nómada Fantasma", "Encuentra Wi-Fi, hospedaje, coworking, bancos, muelles y actividades locales en el mapa.");
}

export default function MapLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
