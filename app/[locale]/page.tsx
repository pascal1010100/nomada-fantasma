import { localizedMetadata } from '@/app/lib/seo';
// app/page.tsx
import Hero from "../components/Hero";
import HomeConversionSections from "../components/HomeConversionSections";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, "", "Lake Atitlán Tours & Shuttles | Nómada Fantasma", "Explore Lake Atitlán, find local experiences and plan shuttle transfers in Guatemala. Request bookings with local assistance.")
        : localizedMetadata(locale, "", "Tours y shuttles en Lago de Atitlán | Nómada Fantasma", "Explora el Lago de Atitlán, descubre experiencias locales y planifica tus traslados en Guatemala con asistencia local.");
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <>
      <Hero />
      <HomeConversionSections locale={locale} />
    </>
  );
}
