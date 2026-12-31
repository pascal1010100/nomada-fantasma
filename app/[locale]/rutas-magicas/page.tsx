import { localizedMetadata } from '@/app/lib/seo';
import RutasMagicasClient from './RutasMagicasClient';
import { getCatalogRoutes } from './lib/catalogRoutes';
import { getTranslations } from 'next-intl/server';
import { GhostGuidePageRegistration } from '@/app/components/GhostGuideContext';
import { townGuideRecommendations } from '@/app/lib/ghost-recommendations';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, "/rutas-magicas", "Lake Atitlán Tours & Travel Guides | Nómada Fantasma", "Explore towns, local experiences and travel guides around Lake Atitlán and Guatemala.")
        : localizedMetadata(locale, "/rutas-magicas", "Tours, pueblos y guías de Atitlán | Nómada Fantasma", "Descubre pueblos, experiencias locales y guías de viaje en el Lago de Atitlán y Guatemala.");
}

export default async function RutasMagicasPage({ params }: { params: Promise<{locale:string}> }) {
  const {locale}=await params;
  const [routes,t]=await Promise.all([getCatalogRoutes(),getTranslations({locale,namespace:'Data.routes'})]);
  const towns=routes.filter(route=>route.entityType==='town').map(route=>({slug:route.slug,title:t.has(`${route.slug}.title`)?t(`${route.slug}.title`):route.title,summary:t.has(`${route.slug}.summary`)?t(`${route.slug}.summary`):route.summary,coverImage:route.coverImage}));
  return <><GhostGuidePageRegistration data={{kind:'catalog',pathname:`/${locale}/rutas-magicas`,recommendations:townGuideRecommendations(towns,locale)}} /><RutasMagicasClient routes={routes} /></>;
}
