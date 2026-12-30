import { brandJsonLd, localizedMetadata } from '@/app/lib/seo';
// app/page.tsx
import Hero from "../components/Hero";
import HomeConversionSections from "../components/HomeConversionSections";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, "", "Lake Atitlán Tours & Shuttles | Nómada Fantasma", "Explore Lake Atitlán, find local experiences and plan shuttle transfers in Guatemala. Request bookings with local assistance.", { title: "Nómada Fantasma | Explore Guatemala", description: "Discover Atitlán through local experiences, magical routes and reliable shuttle transfers." })
        : localizedMetadata(locale, "", "Tours y shuttles en Lago de Atitlán | Nómada Fantasma", "Explora el Lago de Atitlán, descubre experiencias locales y planifica tus traslados en Guatemala con asistencia local.", { title: "Nómada Fantasma | Explora Guatemala", description: "Descubre Atitlán a través de experiencias locales, rutas mágicas y transporte confiable." });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: brandJsonLd() }} />
      <Hero />
      <HomeConversionSections locale={locale} />
    </>
  );
}
