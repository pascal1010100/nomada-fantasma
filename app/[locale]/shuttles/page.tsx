import ShuttlesClient from './ShuttlesClient';
import { GhostGuidePageRegistration } from '@/app/components/GhostGuideContext';
import { shuttleGuideRecommendations } from '@/app/lib/ghost-recommendations';
import { getShuttleCatalog } from './lib/catalog';
import { localizedMetadata } from '@/app/lib/seo';
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, '/shuttles', 'Lake Atitlán Shuttles & Transfers | Nómada Fantasma',
            'Explore shared shuttles and travel connections to and from Lake Atitlán. Check each listed route, price and schedule, then request availability.')
        : localizedMetadata(locale, '/shuttles', 'Shuttles desde y hacia Atitlán | Nómada Fantasma',
            'Consulta rutas, precios y horarios de shuttles y conexiones desde y hacia el Lago de Atitlán. Solicita disponibilidad del trayecto publicado.');
}
export default async function ShuttlesPage({ params }: { params: Promise<{ locale: string }> }) {
    const [{locale}, catalog] = await Promise.all([params, getShuttleCatalog()]);
    const routes = catalog ?? [];
    return <><GhostGuidePageRegistration data={{kind:'catalog', pathname:`/${locale}/shuttles`, recommendations:shuttleGuideRecommendations(routes, locale)}} /><ShuttlesClient initialShuttles={routes} /></>;
}
