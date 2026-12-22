import { localizedMetadata } from '@/app/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, "/sobre-nosotros", "How Nómada Fantasma Works | Atitlán Travel", "Learn how we help travelers explore Lake Atitlán and coordinate local experiences and transport.")
        : localizedMetadata(locale, "/sobre-nosotros", "Cómo funciona Nómada Fantasma | Viajes en Atitlán", "Conoce cómo te ayudamos a explorar el Lago de Atitlán y coordinar experiencias y transporte local.");
}

export default function AboutLayout({ children }: { children: React.ReactNode }) {
    return children;
}
