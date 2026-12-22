import { localizedMetadata } from '@/app/lib/seo';
import RutasMagicasClient from './RutasMagicasClient';
import { getCatalogRoutes } from './lib/catalogRoutes';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, "/rutas-magicas", "Lake Atitlán Tours & Travel Guides | Nómada Fantasma", "Explore towns, local experiences and travel guides around Lake Atitlán and Guatemala.")
        : localizedMetadata(locale, "/rutas-magicas", "Tours, pueblos y guías de Atitlán | Nómada Fantasma", "Descubre pueblos, experiencias locales y guías de viaje en el Lago de Atitlán y Guatemala.");
}

export default async function RutasMagicasPage() {
  const routes = await getCatalogRoutes();

  return <RutasMagicasClient routes={routes} />;
}
