import ShuttlesClient from './ShuttlesClient';
import { getShuttleCatalog } from './lib/catalog';
import { localizedMetadata } from '@/app/lib/seo';
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, '/shuttles', 'Lake Atitlán Shuttles & Transfers | Nómada Fantasma',
            'Compare shared shuttles from San Pedro La Laguna to destinations across Guatemala. Check prices and schedules, then request availability.')
        : localizedMetadata(locale, '/shuttles', 'Shuttles y transporte desde Atitlán | Nómada Fantasma',
            'Consulta precios y horarios de shuttles desde San Pedro La Laguna hacia destinos de Guatemala y solicita disponibilidad.');
}
export default async function ShuttlesPage() {
    return <ShuttlesClient initialShuttles={(await getShuttleCatalog()) ?? []} />;
}
