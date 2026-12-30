import Link from 'next/link';
import { CONTACT_INFO } from '@/app/lib/constants';
import { localizedMetadata } from '@/app/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return localizedMetadata(locale, '/privacidad',
        locale === 'es' ? 'Privacidad | Nómada Fantasma' : 'Privacy | Nómada Fantasma',
        locale === 'es' ? 'Cómo usamos la información de tus consultas y las herramientas de medición.' : 'How we use your inquiry information and analytics tools.');
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const es = locale === 'es';
    const sections = es ? [
        ['Consultas y reservas', 'Cuando nos contactas o solicitas un viaje, podemos recibir tu nombre, correo, teléfono, itinerario, fecha, cantidad de viajeros y otros datos que compartas. Usamos esta información para responderte, comprobar disponibilidad, coordinar tu viaje y comunicarte el estado de la reserva.'],
        ['Servicios que nos ayudan a operar', 'Utilizamos Vercel para alojar el sitio, Supabase para gestionar registros de solicitudes y reservas, y Plunk para enviar comunicaciones relacionadas con tu solicitud. Compartimos con los proveedores turísticos los datos necesarios para gestionar el servicio. Si eliges WhatsApp o un enlace de pago externo, esos servicios manejan la información conforme a sus propias políticas. Los datos de tu tarjeta se introducen en la plataforma de pago, no en nuestro formulario de reserva.'],
        ['Medición y cookies', 'Utilizamos Vercel Web Analytics para estadísticas de tráfico. Google Analytics es opcional: solo se activa al aceptar la medición. Emplea cookies e identificadores de navegador para medir visitas, rutas consultadas, clics de contacto y solicitudes completadas. No enviamos a Google nombres, correo, teléfono, datos de tarjetas ni identificadores privados de reserva. Google puede tratar datos técnicos del dispositivo y la navegación. No habilitamos funciones publicitarias en esta integración.'],
        ['Tus preferencias', 'Puedes rechazar Google Analytics o cambiar tu elección en cualquier momento desde “Preferencias de privacidad” en el pie de página. Guardamos esa elección de forma local en tu navegador. Rechazar la medición opcional no impide solicitar una reserva. Algunas cookies o almacenamiento pueden ser necesarios para funciones del sitio, como preferencias o acceso administrativo.'],
        ['Consultas sobre tus datos', 'Si quieres consultar, corregir o solicitar la eliminación de tu información, comunícate con Nómada Fantasma. Revisaremos la solicitud considerando las necesidades de gestión del viaje y las obligaciones aplicables.'],
    ] : [
        ['Inquiries and bookings', 'When you contact us or request a trip, we may receive your name, email, phone number, itinerary, travel date, party size and other information you share. We use it to respond, check availability, coordinate your trip and communicate your booking status.'],
        ['Services that help us operate', 'We use Vercel to host the site, Supabase for inquiry and booking records, and Plunk for messages related to your request. We share the information necessary to arrange the service with travel providers. If you use WhatsApp or an external payment link, those services handle information under their own policies. Card details are entered on the payment platform, not in our booking form.'],
        ['Analytics and cookies', 'We use Vercel Web Analytics for traffic statistics. Google Analytics is optional and activates only if you accept measurement. It uses cookies and browser identifiers to measure visits, routes viewed, contact clicks and completed inquiries. We do not send names, email addresses, phone numbers, card details or private booking identifiers to Google. Google may process technical device and browsing information. Advertising features are not enabled in this integration.'],
        ['Your preferences', 'You can decline Google Analytics or change your choice at any time using “Privacy preferences” in the footer. Your choice is stored locally in your browser. Declining optional measurement does not prevent booking requests. Other cookies or storage may be needed for site features such as preferences or administrative access.'],
        ['Questions about your data', 'To ask about, correct or request deletion of your information, contact Nómada Fantasma. We will review your request in light of trip administration needs and applicable obligations.'],
    ];
    return (
        <article className="nf-page-safe-loose mx-auto max-w-3xl px-5 pb-16 sm:px-8">
            <p className="mb-3 text-sm font-medium text-primary">Nómada Fantasma</p>
            <h1 className="mb-8 text-4xl font-semibold tracking-tight sm:text-5xl">{es ? 'Política de privacidad' : 'Privacy policy'}</h1>
            {sections.map(([title, paragraph]) => <section key={title} className="mb-7"><h2 className="mb-2 text-xl font-semibold">{title}</h2><p className="leading-relaxed text-muted-foreground">{paragraph}</p></section>)}
            <p className="mb-4"><a className="text-primary underline" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">{es ? 'Cómo utiliza Google los datos de sitios que usan sus servicios' : 'How Google uses data from sites that use its services'}</a></p>
            <p className="mb-6"><a className="text-primary underline" href={`mailto:${CONTACT_INFO.email}`}>{CONTACT_INFO.email}</a></p>
            <Link className="text-primary underline" href={`/${locale}/contacto`}>{es ? 'Contáctanos' : 'Contact us'}</Link>
        </article>
    );
}
