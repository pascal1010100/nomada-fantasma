// app/mapa/layout.tsx
import { localizedMetadata } from '@/app/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, "/mapa", "Lake Atitlán Map: Boat Docks, ATMs & Towns | Nómada Fantasma", "Find boat docks, ATMs and useful places in Panajachel, San Pedro, San Juan, San Marcos, Tzununá, Jaibalito, Santa Cruz and Santiago, Guatemala.")
        : localizedMetadata(locale, "/mapa", "Mapa del Lago de Atitlán: muelles, cajeros y pueblos | Nómada Fantasma", "Encuentra muelles, cajeros y lugares útiles en Panajachel, San Pedro, San Juan, San Marcos, Tzununá, Jaibalito, Santa Cruz y Santiago, Guatemala.");
}

export default function MapLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
