// app/mapa/layout.tsx
import { localizedMetadata } from '@/app/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, "/mapa", "Lake Atitlán Map: Towns & Transport | Nómada Fantasma", "Explore Lake Atitlán, Guatemala, with a map of docks, Wi-Fi, lodging and ATMs, six town guides and shuttle connections. Plan your trip with local information.")
        : localizedMetadata(locale, "/mapa", "Mapa del Lago de Atitlán: pueblos y transporte | Nómada Fantasma", "Explora el Lago de Atitlán, Guatemala: mapa de muelles, Wi-Fi, hospedajes y cajeros, seis guías de pueblos y conexiones de shuttle.");
}

export default function MapLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
