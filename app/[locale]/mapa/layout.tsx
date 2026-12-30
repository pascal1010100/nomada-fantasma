// app/mapa/layout.tsx
import { localizedMetadata } from '@/app/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, "/mapa", "Lake Atitlán Map: Boat Docks, ATMs & Towns | Nómada Fantasma", "Find boat docks, ATMs and useful places in Panajachel, San Pedro, San Juan, San Marcos, Santiago and Santa Cruz, Guatemala.")
        : localizedMetadata(locale, "/mapa", "Mapa del Lago de Atitlán: muelles, cajeros y pueblos | Nómada Fantasma", "Encuentra muelles, cajeros y lugares útiles en Panajachel, San Pedro, San Juan, San Marcos, Santiago y Santa Cruz, Guatemala.");
}

export default function MapLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
