// app/contacto/page.tsx
import { findLocalExperience, localExperienceHref } from '@/app/lib/local-experiences';
import { redirect } from 'next/navigation';
import { localizedMetadata } from '@/app/lib/seo';
import ContactoClient from "../../components/contact/ContactoClient";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, "/contacto", "Contact & Travel Assistance | Nómada Fantasma", "Contact our team for help planning local experiences and shuttle transfers in Guatemala.")
        : localizedMetadata(locale, "/contacto", "Contacto y asistencia de viaje | Nómada Fantasma", "Contacta con nuestro equipo para planificar experiencias locales y transporte en Guatemala.");
}

export default async function ContactoPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ experience?: string | string[] }> }) {
  const [{ locale }, { experience: slug }] = await Promise.all([params, searchParams]);
  const experience = typeof slug === 'string' ? findLocalExperience(slug) : undefined;
  if (experience) redirect(localExperienceHref(experience, locale));
  return <ContactoClient initialMessage="" />;
}
