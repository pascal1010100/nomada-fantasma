// app/contacto/page.tsx
import { localizedMetadata } from '@/app/lib/seo';
import ContactoClient from "../../components/contact/ContactoClient";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return locale === 'en'
        ? localizedMetadata(locale, "/contacto", "Contact & Travel Assistance | Nómada Fantasma", "Contact our team for help planning local experiences and shuttle transfers in Guatemala.")
        : localizedMetadata(locale, "/contacto", "Contacto y asistencia de viaje | Nómada Fantasma", "Contacta con nuestro equipo para planificar experiencias locales y transporte en Guatemala.");
}

export default function ContactoPage() {
  return <ContactoClient />;
}
