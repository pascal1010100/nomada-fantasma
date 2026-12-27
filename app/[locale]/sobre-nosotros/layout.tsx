import { localizedMetadata } from '@/app/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, "/sobre-nosotros", "How Nómada Fantasma Works | Atitlán Travel", "Learn how to request local transport and experiences, check availability, review your details, pay securely and receive your confirmation.")
        : localizedMetadata(locale, "/sobre-nosotros", "Cómo funciona Nómada Fantasma | Viajes en Atitlán", "Conoce cómo solicitar transporte y experiencias, consultar disponibilidad, revisar tu viaje, pagar de forma segura y recibir tu confirmación.");
}

export default function AboutLayout({ children }: { children: React.ReactNode }) {
    return children;
}
