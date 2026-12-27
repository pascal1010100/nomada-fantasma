// app/contacto/page.tsx
import { findPartnerExperience, partnerInquiryMessage } from '@/app/lib/partner-experiences';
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
  const experience = typeof slug === 'string' ? findPartnerExperience(slug) : undefined;
  const message = experience ? partnerInquiryMessage(experience, locale) : null;
  return <ContactoClient key={message ? experience?.slug : 'contact'} initialMessage={message ?? ''} />;
}
