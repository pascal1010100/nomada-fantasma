import { Resend } from 'resend';
import type { ReactElement } from 'react';
import ReservationTemplate from '../components/emails/ReservationTemplate';
import ShuttleRequestTemplate from '../components/emails/ShuttleRequestTemplate';
import ShuttleConfirmationEmail from '../components/emails/ShuttleConfirmationEmail';
import ShuttleAdminNotification from '../components/emails/ShuttleAdminNotification';
import ShuttleAgencyNotification from '../components/emails/ShuttleAgencyNotification';
import ShuttleCancellationNotice from '../components/emails/ShuttleCancellationNotice';
import ShuttleProviderConfirmationEmail from '../components/emails/ShuttleProviderConfirmationEmail';
import CustomerActionEmail from '../components/emails/CustomerActionEmail';
import TourLeadNotification from '../components/emails/TourLeadNotification';
import TourCancellationNotice from '../components/emails/TourCancellationNotice';
import TourProviderConfirmationEmail from '../components/emails/TourProviderConfirmationEmail';
import logger from './logger';
import { emailIdempotencyOptions, getEmailDeliveryMode, getUnavailableEmailResult } from './email-delivery';
import { isExplicitRateLimitRejection } from './notification-retry';

const emailMode = getEmailDeliveryMode(process.env);
const resendApiKey = process.env.RESEND_API_KEY?.trim();
const resend = emailMode === 'live' && resendApiKey ? new Resend(resendApiKey) : null;
const RESEND_FROM = (process.env.RESEND_FROM || process.env.FROM_EMAIL || 'onboarding@resend.dev').trim();
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://nomadafantasma.com';
const EMAIL_SEND_SPACING_MS = 650;
const EMAIL_RATE_LIMIT_RETRY_MS = 1200;
const EMAIL_RATE_LIMIT_MAX_RETRIES = 2;

type TFunction = (key: string, values?: Record<string, string | number>) => string;

interface SendConfirmationEmailProps {
    requestKind?: 'tour' | 'guide';
    to: string;
    agencyEmail?: string | null;
    reservationId: string;
    customerName: string;
    customerPhone?: string | null;
    customerNotes?: string | null;
    tourName: string;
    bookingOptionName?: string | null;
    date: string;
    requestedTime?: string | null;
    meetingPoint?: string | null;
    guests: number;
    totalPrice: number;
    locale?: string;
    t: TFunction;
}

interface SendShuttleRequestEmailProps {
    customerName: string;
    customerEmail: string;
    routeOrigin: string;
    routeDestination: string;
    date: string;
    time: string;
    passengers: number;
    pickupLocation: string;
    type?: 'shared' | 'private';
}

type SendEmailResult = {
    success: boolean;
    error?: unknown;
    id?: string;
    retryable?: boolean;
};

type RecipientDeliveryResult = {
    label: string;
    to: string;
    subject: string;
    success: boolean;
    id?: string;
    error?: unknown;
    retryable?: boolean;
};

type MultiRecipientSendResult = {
    success: boolean;
    recipients: RecipientDeliveryResult[];
    error?: unknown;
};

type TourInitialNotificationLabel =
    | 'tour_customer'
    | 'tour_admin'
    | 'tour_agency'
    | 'guide_customer'
    | 'guide_admin'
    | 'guide_agency';

type ShuttleInitialNotificationLabel = 'shuttle_customer' | 'shuttle_admin' | 'shuttle_agency';

type ManualCustomerEmailTemplate = 'payment_instructions' | 'not_available' | 'booking_confirmed' | 'booking_cancelled';

type ManualCustomerEmailProps = {
    requestId: string;
    to: string;
    subject: string;
    react: ReactElement;
    label: string;
};

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendEmailWithRetry(
    label: string,
    send: () => Promise<{ data?: { id?: string } | null; error?: unknown | null }>
): Promise<SendEmailResult> {
    let attempt = 0;
    while (attempt <= EMAIL_RATE_LIMIT_MAX_RETRIES) {
        let response: Awaited<ReturnType<typeof send>>;
        try {
            response = await send();
        } catch (error) {
            // An ambiguous transport failure must not be blindly retried.
            return { success: false, error };
        }
        const error = response?.error ?? null;
        if (!error) {
            return response?.data?.id
                ? { success: true, id: response.data.id }
                : { success: false, error: new Error('Email provider did not return a message ID.') };
        }

        const retryable = isExplicitRateLimitRejection(error);
        if (!retryable || attempt === EMAIL_RATE_LIMIT_MAX_RETRIES) {
            // Only returned provider rate-limit responses prove that the email was not accepted.
            return retryable ? { success: false, error, retryable: true } : { success: false, error };
        }

        attempt += 1;
        const waitMs = EMAIL_RATE_LIMIT_RETRY_MS * attempt;
        logger.warn(`[email:${label}] rate limit detected, retrying in ${waitMs}ms`);
        await sleep(waitMs);
    }

    return { success: false, error: new Error('Unknown email retry state') };
}

export async function sendShuttleRequestEmail(data: SendShuttleRequestEmailProps) {
    const adminEmail = process.env.ADMIN_EMAIL || 'operaciones@nomadafantasma.com';

    if (!resend) return getUnavailableEmailResult(emailMode);

    try {
        const { data: emailData, error } = await resend.emails.send({
            from: RESEND_FROM,
            to: [adminEmail],
            replyTo: data.customerEmail,
            subject: `🚐 Solicitud de Shuttle: ${data.routeOrigin} ➡️ ${data.routeDestination}`,
            react: ShuttleRequestTemplate(data),
        });

        if (error) {
            logger.error('Error sending shuttle email:', error);
            return { success: false, error };
        }

        return emailData?.id ? { success: true, id: emailData.id } : { success: false, error: new Error('Email provider did not return a message ID.') };
    } catch (error) {
        logger.error('Exception sending shuttle email:', error);
        return { success: false, error };
    }
}

export async function sendConfirmationEmail(data: SendConfirmationEmailProps) {
    if (!resend) return getUnavailableEmailResult(emailMode);

    try {
        return await sendEmailWithRetry('generic_confirmation', () =>
            resend.emails.send({
                from: RESEND_FROM,
                to: [data.to],
                subject: data.t('preview', { tourName: data.tourName }),
                react: ReservationTemplate(data),
            }, emailIdempotencyOptions('generic_confirmation', data.reservationId, data.to))
        );
    } catch (error) {
        logger.error('Exception sending email:', error);
        return { success: false, error };
    }
}

export async function sendManualCustomerEmail(data: ManualCustomerEmailProps): Promise<SendEmailResult> {
    if (!resend) return getUnavailableEmailResult(emailMode);

    try {
        return await sendEmailWithRetry(data.label, () =>
            resend.emails.send({
                from: RESEND_FROM,
                to: [data.to],
                subject: data.subject,
                react: data.react,
            }, emailIdempotencyOptions(data.label, data.requestId, data.to))
        );
    } catch (error) {
        logger.error(`Exception sending manual customer email (${data.label}):`, error);
        return { success: false, error };
    }
}

type CustomerActionEmailContent = {
    subject: string;
    react: ReactElement;
};

type PaymentOption = {
    title: string;
    details: string[];
    ctaLabel?: string;
    ctaHref?: string;
    isPrimary?: boolean;
};

type BuildCustomerActionEmailInput = {
    template: ManualCustomerEmailTemplate;
    locale: string;
    customerName: string;
    kind: 'tour' | 'guide' | 'shuttle';
    serviceName: string;
    bookingOptionName?: string;
    date: string;
    travelers?: number;
    price?: number;
    priceText?: string;
    priceBreakdown?: string[];
    priceLabelOverride?: string;
    requestId: string;
    paymentOptions?: PaymentOption[];
    pickupTime?: string;
    pickupLocation?: string;
    meetingPoint?: string;
    travelTime?: string;
    cancellationReason?: string;
};

function formatEmailDate(value: string, locale: string) {
    const trimmed = value.trim();
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
        ? new Date(`${trimmed}T12:00:00`)
        : new Date(trimmed);

    if (Number.isNaN(parsed.getTime())) return value;

    return parsed.toLocaleDateString(locale.startsWith('en') ? 'en-US' : 'es-GT', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
}

export function buildCustomerActionEmail(data: BuildCustomerActionEmailInput): CustomerActionEmailContent {
    const isEnglish = data.locale.startsWith('en');
    const serviceKindLabel = isEnglish
        ? data.kind === 'tour' ? 'Tour' : data.kind === 'guide' ? 'Guide' : 'Shuttle'
        : data.kind === 'tour' ? 'Tour' : data.kind === 'guide' ? 'Guía' : 'Shuttle';
    const formattedDate = formatEmailDate(data.date, data.locale);
    const travelerValue =
        typeof data.travelers === 'number'
            ? isEnglish
                ? `${data.travelers} ${data.travelers === 1 ? 'traveler' : 'travelers'}`
                : `${data.travelers} ${data.travelers === 1 ? 'viajero' : 'viajeros'}`
            : undefined;

    const eyebrow = 'Nómada Fantasma';
    const requestIdLabel = isEnglish ? 'Request ID' : 'ID de solicitud';
    const summaryTitle = isEnglish ? 'Booking summary' : 'Resumen de tu reserva';
    const serviceLabel = isEnglish ? serviceKindLabel : serviceKindLabel;
    const dateLabel = isEnglish ? 'Date' : 'Fecha';
    const travelersLabel = isEnglish ? 'Travelers' : 'Viajeros';
    const optionLabel = isEnglish ? 'Ride option' : 'Modalidad';
    const defaultPriceLabel = isEnglish
        ? data.kind === 'shuttle' ? 'Quoted price' : 'Total'
        : data.kind === 'shuttle' ? 'Precio cotizado' : 'Total';
    const priceLabel = data.priceLabelOverride ?? defaultPriceLabel;
    const priceValue =
        typeof data.priceText === 'string' && data.priceText.trim()
            ? data.priceText.trim()
            : typeof data.price === 'number'
                ? `Q${data.price.toFixed(2)}`
                : undefined;
    const contactTitle = isEnglish ? 'Need help?' : '¿Necesitas ayuda?';
    const contactLine = isEnglish
        ? 'If you have questions, reply to this email or contact our team directly.'
        : 'Si tienes preguntas, responde a este correo o contacta directamente a nuestro equipo.';
    const contactWhatsAppLabel = isEnglish ? 'Open WhatsApp' : 'Abrir WhatsApp';
    const footerNote = isEnglish
        ? 'This email was sent by the Nómada Fantasma team.'
        : 'Este correo fue enviado por el equipo de Nómada Fantasma.';
    const footerSignature = isEnglish
        ? 'Nómada Fantasma - Epic Travels in Guatemala'
        : 'Nómada Fantasma - Viajes Épicos en Guatemala';

    if (data.template === 'payment_instructions') {
        const subject = isEnglish
            ? `How to pay for your booking: ${data.serviceName}`
            : `Cómo pagar tu reserva: ${data.serviceName}`;

        return {
            subject,
            react: CustomerActionEmail({
                preview: subject,
                eyebrow,
                title: isEnglish ? 'Your spot is ready to be secured' : 'Tu espacio está listo para asegurarse',
                subtitle: isEnglish
                    ? 'We confirmed availability. Use one of the payment methods below to secure your booking.'
                    : 'Confirmamos disponibilidad. Usa uno de los métodos de pago de abajo para asegurar tu reserva.',
                greeting: isEnglish ? `Hi ${data.customerName},` : `Hola ${data.customerName},`,
                intro: isEnglish
                    ? 'Your date is available. To finish the booking, please make the payment and share the receipt with our team.'
                    : 'Tu fecha está disponible. Para terminar la reserva, realiza el pago y comparte el comprobante con nuestro equipo.',
                summaryTitle,
                serviceLabel,
                serviceValue: data.serviceName,
                optionLabel: data.bookingOptionName ? optionLabel : undefined,
                optionValue: data.bookingOptionName,
                dateLabel,
                dateValue: formattedDate,
                travelersLabel,
                travelersValue: travelerValue,
                priceLabel,
                priceValue,
                priceBreakdown: data.priceBreakdown,
                requestIdLabel,
                requestId: data.requestId,
                infoTitle: isEnglish ? 'Next step' : 'Siguiente paso',
                infoBody: isEnglish
                    ? 'Once we confirm the payment, we will send the final details for your experience.'
                    : 'Cuando confirmemos el pago, te enviaremos los detalles finales de tu experiencia.',
                paymentTitle: isEnglish ? 'Available payment methods' : 'Métodos de pago disponibles',
                paymentOptions: data.paymentOptions,
                contactTitle,
                contactLine,
                contactWhatsAppLabel,
                footerNote,
                footerSignature,
            }),
        };
    }

    if (data.template === 'not_available') {
        const subject = isEnglish
            ? `We need to adjust your booking: ${data.serviceName}`
            : `Necesitamos ajustar tu reserva: ${data.serviceName}`;
        return {
            subject,
            react: CustomerActionEmail({
                preview: subject,
                eyebrow,
                title: isEnglish ? 'This option is not available' : 'Esta opción no está disponible',
                subtitle: isEnglish
                    ? 'We could not confirm the requested date or conditions for this booking.'
                    : 'No pudimos confirmar la fecha o las condiciones solicitadas para esta reserva.',
                greeting: isEnglish ? `Hi ${data.customerName},` : `Hola ${data.customerName},`,
                intro: isEnglish
                    ? 'Our team reviewed your booking and we cannot confirm it exactly as requested.'
                    : 'Revisamos tu reserva y no podemos confirmarla exactamente como fue solicitada.',
                summaryTitle,
                serviceLabel,
                serviceValue: data.serviceName,
                optionLabel: data.bookingOptionName ? optionLabel : undefined,
                optionValue: data.bookingOptionName,
                dateLabel,
                dateValue: formattedDate,
                travelersLabel,
                travelersValue: travelerValue,
                priceLabel,
                priceValue,
                priceBreakdown: data.priceBreakdown,
                requestIdLabel,
                requestId: data.requestId,
                infoTitle: isEnglish ? 'What happens next' : 'Qué sigue ahora',
                infoBody: isEnglish
                    ? 'Reply to this email or contact us on WhatsApp and we will help you find an alternative date, route or experience.'
                    : 'Responde a este correo o contáctanos por WhatsApp y con gusto te ayudaremos a encontrar una fecha, ruta o experiencia alternativa.',
                contactTitle,
                contactLine,
                contactWhatsAppLabel,
                footerNote,
                footerSignature,
            }),
        };
    }

    if (data.template === 'booking_cancelled') {
        const subject = isEnglish
            ? `Booking cancelled: ${data.serviceName}`
            : `Reserva cancelada: ${data.serviceName}`;
        return {
            subject,
            react: CustomerActionEmail({
                preview: subject,
                eyebrow,
                title: isEnglish ? 'Your booking has been cancelled' : 'Tu reserva ha sido cancelada',
                subtitle: isEnglish
                    ? 'We are sorry, but this booking can no longer move forward under the requested conditions.'
                    : 'Lo sentimos, pero esta reserva ya no puede continuar bajo las condiciones solicitadas.',
                greeting: isEnglish ? `Hi ${data.customerName},` : `Hola ${data.customerName},`,
                intro: isEnglish
                    ? 'Our operations team has closed this booking and the reservation is now cancelled.'
                    : 'Nuestro equipo de operaciones cerró esta gestión y la reserva quedó cancelada.',
                summaryTitle,
                serviceLabel,
                serviceValue: data.serviceName,
                optionLabel: data.bookingOptionName ? optionLabel : undefined,
                optionValue: data.bookingOptionName,
                dateLabel,
                dateValue: formattedDate,
                travelersLabel,
                travelersValue: travelerValue,
                priceLabel,
                priceValue,
                priceBreakdown: data.priceBreakdown,
                requestIdLabel,
                requestId: data.requestId,
                infoTitle: isEnglish ? 'Cancellation details' : 'Detalle de la cancelación',
                infoBody: data.cancellationReason
                    ? isEnglish
                        ? `Reason shared by operations: ${data.cancellationReason}\n\nIf you would like us to help you find an alternative, reply to this email or contact us on WhatsApp.`
                        : `Motivo registrado por operaciones: ${data.cancellationReason}\n\nSi quieres que te ayudemos a encontrar una alternativa, responde a este correo o escríbenos por WhatsApp.`
                    : isEnglish
                        ? 'If you would like us to help you find an alternative, reply to this email or contact us on WhatsApp.'
                        : 'Si quieres que te ayudemos a encontrar una alternativa, responde a este correo o escríbenos por WhatsApp.',
                contactTitle,
                contactLine,
                contactWhatsAppLabel,
                footerNote,
                footerSignature,
            }),
        };
    }

    const subject = isEnglish
        ? `Booking confirmed: ${data.serviceName}`
        : `Reserva confirmada: ${data.serviceName}`;

    const infoBody = isEnglish
        ? 'Please keep this email as your confirmation reference. If there are any final adjustments, our team will contact you directly.'
        : 'Guarda este correo como referencia de confirmación. Si existe algún ajuste final, nuestro equipo te contactará directamente.';

    // Elite logistics for voucher
    const infoTitle = isEnglish ? 'Trip details' : 'Detalles del viaje';
    let eliteInfoBody = infoBody;

    if (data.kind === 'shuttle' && (data.travelTime || data.pickupLocation)) {
        const timeLabel = isEnglish ? 'Time' : 'Hora';
        const locLabel = isEnglish ? 'Pickup' : 'Recogida';
        eliteInfoBody = `${infoBody}\n\n• ${timeLabel}: ${data.travelTime || '-'}\n• ${locLabel}: ${data.pickupLocation || '-'}`;
    } else if ((data.kind === 'tour' || data.kind === 'guide') && (data.pickupTime || data.meetingPoint)) {
        const timeLabel = isEnglish ? 'Pickup Time' : 'Hora de recogida';
        const meetLabel = isEnglish ? 'Meeting Point' : 'Punto de encuentro';
        eliteInfoBody = `${infoBody}\n\n• ${timeLabel}: ${data.pickupTime || '-'}\n• ${meetLabel}: ${data.meetingPoint || '-'}`;
    }

    return {
        subject,
        react: CustomerActionEmail({
            preview: subject,
            eyebrow,
            title: isEnglish ? 'Your booking is confirmed' : 'Tu reserva está confirmada',
            subtitle: isEnglish
                ? 'Your payment has been received and the reservation is now confirmed.'
                : 'Ya recibimos tu pago y la reserva quedó confirmada.',
            greeting: isEnglish ? `Hi ${data.customerName},` : `Hola ${data.customerName},`,
            intro: isEnglish
                ? 'Thank you for completing the process. Your booking is confirmed and our team will contact you if anything else is needed.'
                : 'Gracias por completar el proceso. Tu reserva ya está confirmada y nuestro equipo te contactará si hace falta algo más.',
            summaryTitle,
            serviceLabel,
            serviceValue: data.serviceName,
            optionLabel: data.bookingOptionName ? optionLabel : undefined,
            optionValue: data.bookingOptionName,
            dateLabel,
            dateValue: formattedDate,
            travelersLabel,
            travelersValue: travelerValue,
            priceLabel,
            priceValue,
            priceBreakdown: data.priceBreakdown,
            requestIdLabel,
            requestId: data.requestId,
            infoTitle: infoTitle,
            infoBody: eliteInfoBody,
            contactTitle,
            contactLine,
            contactWhatsAppLabel,
            footerNote,
            footerSignature,
        }),
    };
}

type TourCancellationAgencyEmailProps = {
    serviceKind?: 'tour' | 'guide';
    to: string;
    reservationId: string;
    tourName: string;
    tourDate: string;
    customerName: string;
    customerEmail: string;
    customerWhatsapp?: string | null;
    guests?: number;
    cancellationReason: string;
};

type ShuttleCancellationAgencyEmailProps = {
    to: string;
    bookingId: string;
    origin: string;
    destination: string;
    travelDate: string;
    travelTime?: string | null;
    passengers: number;
    pickupLocation: string;
    customerName: string;
    customerEmail: string;
    customerWhatsapp?: string | null;
    cancellationReason: string;
};

type ShuttleProviderConfirmationEmailProps = {
    to: string;
    bookingId: string;
    origin: string;
    destination: string;
    travelDate: string;
    travelTime?: string | null;
    passengers: number;
    pickupLocation: string;
    type?: string | null;
    customerName: string;
    customerEmail: string;
    customerWhatsapp?: string | null;
};

type TourProviderConfirmationEmailProps = {
    serviceKind?: 'tour' | 'guide';
    to: string;
    reservationId: string;
    tourName: string;
    bookingOptionName?: string | null;
    tourDate: string;
    requestedTime?: string | null;
    meetingPoint?: string | null;
    customerName: string;
    customerEmail: string;
    customerWhatsapp?: string | null;
    customerNotes?: string | null;
    guests?: number;
};

export async function sendTourCancellationAgencyEmail(data: TourCancellationAgencyEmailProps): Promise<SendEmailResult> {
    const serviceKind = data.serviceKind ?? 'tour';
    const subjectPrefix = serviceKind === 'guide' ? 'Reserva de guía cancelada' : 'Reserva de tour cancelada';
    const retryLabel = serviceKind === 'guide' ? 'guide_provider_cancellation' : 'tour_agency_cancellation';

    if (!resend) return getUnavailableEmailResult(emailMode);

    try {
        return await sendEmailWithRetry(retryLabel, () =>
            resend.emails.send({
                from: RESEND_FROM,
                to: [data.to],
                subject: `${subjectPrefix}: ${data.tourName}`,
                react: TourCancellationNotice(data),
            }, emailIdempotencyOptions(retryLabel, data.reservationId, data.to))
        );
    } catch (error) {
        logger.error('Error sending tour cancellation agency email:', error);
        return { success: false, error };
    }
}

export async function sendTourProviderConfirmationEmail(data: TourProviderConfirmationEmailProps): Promise<SendEmailResult> {
    const serviceKind = data.serviceKind ?? 'tour';
    const subjectPrefix = serviceKind === 'guide' ? 'Reserva confirmada para guía' : 'Reserva confirmada para tour';
    const retryLabel = serviceKind === 'guide' ? 'guide_provider_booking_confirmed' : 'tour_agency_booking_confirmed';

    if (!resend) return getUnavailableEmailResult(emailMode);

    try {
        return await sendEmailWithRetry(retryLabel, () =>
            resend.emails.send({
                from: RESEND_FROM,
                to: [data.to],
                subject: `${subjectPrefix}: ${data.tourName}`,
                react: TourProviderConfirmationEmail(data),
            }, emailIdempotencyOptions(retryLabel, data.reservationId, data.to))
        );
    } catch (error) {
        logger.error('Error sending tour provider confirmation email:', error);
        return { success: false, error };
    }
}

export async function sendShuttleProviderConfirmationEmail(data: ShuttleProviderConfirmationEmailProps): Promise<SendEmailResult> {
    if (!resend) return getUnavailableEmailResult(emailMode);

    try {
        return await sendEmailWithRetry('shuttle_agency_booking_confirmed', () =>
            resend.emails.send({
                from: RESEND_FROM,
                to: [data.to],
                subject: `Reserva de shuttle confirmada: ${data.origin} -> ${data.destination}`,
                react: ShuttleProviderConfirmationEmail(data),
            }, emailIdempotencyOptions('shuttle_agency_booking_confirmed', data.bookingId, data.to))
        );
    } catch (error) {
        logger.error('Error sending shuttle provider confirmation email:', error);
        return { success: false, error };
    }
}

export async function sendShuttleCancellationAgencyEmail(data: ShuttleCancellationAgencyEmailProps): Promise<SendEmailResult> {
    if (!resend) return getUnavailableEmailResult(emailMode);

    try {
        return await sendEmailWithRetry('shuttle_agency_cancellation', () =>
            resend.emails.send({
                from: RESEND_FROM,
                to: [data.to],
                subject: `Reserva de shuttle cancelada: ${data.origin} -> ${data.destination}`,
                react: ShuttleCancellationNotice(data),
            }, emailIdempotencyOptions('shuttle_agency_cancellation', data.bookingId, data.to))
        );
    } catch (error) {
        logger.error('Error sending shuttle cancellation agency email:', error);
        return { success: false, error };
    }
}

interface SendShuttleConfirmationEmailsProps {
    customerName: string;
    customerEmail: string;
    customerWhatsapp?: string | null;
    agencyEmail?: string | null;
    origin: string;
    destination: string;
    travelDate: string;
    travelTime?: string;
    passengers: number;
    pickupLocation: string;
    type: string;
    price?: number;
    createdAt?: string;
    t: TFunction;
    locale?: string;
}

function buildShuttleOpsSubject(prefix: string, origin: string, destination: string, travelDate: string) {
    return `${prefix}: ${origin} -> ${destination} • ${travelDate}`;
}

export async function sendTourInitialNotificationEmail(
    data: SendConfirmationEmailProps & {
        label: TourInitialNotificationLabel;
        recipientEmail: string;
    }
): Promise<RecipientDeliveryResult> {
    const adminEmail = process.env.ADMIN_EMAIL || 'operaciones@nomadafantasma.com';
    const requestKind = data.requestKind ?? 'tour';
    const isGuide = requestKind === 'guide';
    const requestLabel = isGuide ? 'guía' : 'tour';
    const adminLabel = isGuide ? 'guide_admin' : 'tour_admin';
    const agencyLabel = isGuide ? 'guide_agency' : 'tour_agency';
    const adminSubject = `Nueva reserva de ${requestLabel}: ${data.tourName}`;
    const agencySubject = `¿Puedes operar esta reserva de ${requestLabel}?: ${data.tourName}`;
    const isCustomer = data.label.endsWith('_customer');
    const subject = isCustomer
        ? data.t('preview', { tourName: data.tourName })
        : data.label === agencyLabel
            ? agencySubject
            : adminSubject;

    if (!resend) return { label: data.label, to: data.recipientEmail, subject, ...getUnavailableEmailResult(emailMode) };

    const roleLabel =
        data.label === adminLabel
            ? 'ADMIN'
            : data.label === agencyLabel
                ? 'AGENCIA'
                : undefined;
    const reactComponent = isCustomer
        ? ReservationTemplate(data)
        : TourLeadNotification({
            customerName: data.customerName,
            customerEmail: data.to,
            customerWhatsapp: data.customerPhone || '',
            tourName: data.tourName,
            bookingOptionName: data.bookingOptionName,
            tourDate: data.date,
            serviceKind: requestKind,
            requestedTime: data.requestedTime,
            guests: data.guests,
            totalPrice: data.totalPrice,
            meetingPoint: data.meetingPoint,
            notes: data.customerNotes || undefined,
            reservationId: data.reservationId,
            operationsEmail: adminEmail,
            adminPanelUrl: data.label === adminLabel ? `${SITE_URL}/es/internal/recepcion` : undefined,
            roleLabel,
            showAdminPanel: data.label === adminLabel,
            showAgencyInstructions: data.label === agencyLabel,
        });

    const result = await sendEmailWithRetry(data.label, () =>
        resend.emails.send({
            from: RESEND_FROM,
            to: [data.recipientEmail],
            subject,
            react: reactComponent,
        }, emailIdempotencyOptions(`received_${data.label}`, data.reservationId, data.recipientEmail))
    );

    return {
        label: data.label,
        to: data.recipientEmail,
        subject,
        success: result.success,
        id: result.id,
        error: result.error,
        retryable: result.retryable,
    };
}

export async function sendShuttleInitialNotificationEmail(
    data: SendShuttleConfirmationEmailsProps & {
        bookingId?: string;
        label: ShuttleInitialNotificationLabel;
        recipientEmail: string;
    }
): Promise<RecipientDeliveryResult> {
    const adminEmail = process.env.ADMIN_EMAIL || 'operaciones@nomadafantasma.com';
    const subject = data.label === 'shuttle_customer'
        ? data.t('subject', { origin: data.origin, destination: data.destination })
        : data.label === 'shuttle_admin'
            ? buildShuttleOpsSubject('Nueva reserva de shuttle', data.origin, data.destination, data.travelDate)
            : buildShuttleOpsSubject('¿Puedes operar este shuttle?', data.origin, data.destination, data.travelDate);

    if (!resend) return { label: data.label, to: data.recipientEmail, subject, ...getUnavailableEmailResult(emailMode) };

    const reactComponent =
        data.label === 'shuttle_customer'
            ? ShuttleConfirmationEmail({
                bookingId: data.bookingId,
                customerName: data.customerName,
                origin: data.origin,
                destination: data.destination,
                travelDate: data.travelDate,
                travelTime: data.travelTime,
                passengers: data.passengers,
                pickupLocation: data.pickupLocation,
                type: data.type,
                price: data.price,
                t: data.t,
                locale: data.locale,
            })
            : data.label === 'shuttle_admin'
                ? ShuttleAdminNotification({
                    bookingId: data.bookingId,
                    customerName: data.customerName,
                    customerEmail: data.customerEmail,
                    customerWhatsapp: data.customerWhatsapp,
                    origin: data.origin,
                    destination: data.destination,
                    travelDate: data.travelDate,
                    travelTime: data.travelTime,
                    passengers: data.passengers,
                    pickupLocation: data.pickupLocation,
                    type: data.type,
                    price: data.price,
                    createdAt: data.createdAt,
                    adminPanelUrl: `${SITE_URL}/es/internal/recepcion`,
                })
                : ShuttleAgencyNotification({
                    bookingId: data.bookingId,
                    customerName: data.customerName,
                    customerEmail: data.customerEmail,
                    customerWhatsapp: data.customerWhatsapp,
                    origin: data.origin,
                    destination: data.destination,
                    travelDate: data.travelDate,
                    travelTime: data.travelTime,
                    passengers: data.passengers,
                    pickupLocation: data.pickupLocation,
                    type: data.type,
                    createdAt: data.createdAt,
                    operationsEmail: adminEmail,
                });

    const result = await sendEmailWithRetry(data.label, () =>
        resend.emails.send({
            from: RESEND_FROM,
            to: [data.recipientEmail],
            subject,
            react: reactComponent,
        }, emailIdempotencyOptions(`received_${data.label}`, data.bookingId, data.recipientEmail))
    );

    return {
        label: data.label,
        to: data.recipientEmail,
        subject,
        success: result.success,
        id: result.id,
        error: result.error,
        retryable: result.retryable,
    };
}

export async function sendTourConfirmationEmails(data: SendConfirmationEmailProps): Promise<MultiRecipientSendResult> {
    const adminEmail = process.env.ADMIN_EMAIL || 'operaciones@nomadafantasma.com';
    const agencyEmail = data.agencyEmail?.trim() || null;
    const requestKind = data.requestKind ?? 'tour';
    const isGuide = requestKind === 'guide';
    const requestLabel = isGuide ? 'guía' : 'tour';
    const customerLabel = isGuide ? 'guide_customer' : 'tour_customer';
    const adminLabel = isGuide ? 'guide_admin' : 'tour_admin';
    const agencyLabel = isGuide ? 'guide_agency' : 'tour_agency';
    const adminSubject = `Nueva reserva de ${requestLabel}: ${data.tourName}`;
    const agencySubject = `¿Puedes operar esta reserva de ${requestLabel}?: ${data.tourName}`;

    if (!resend) {
        const recipients: RecipientDeliveryResult[] = [
            { label: customerLabel, to: data.to, subject: data.t('preview', { tourName: data.tourName }), ...getUnavailableEmailResult(emailMode) },
            { label: adminLabel, to: adminEmail, subject: adminSubject, ...getUnavailableEmailResult(emailMode) },
        ];
        if (agencyEmail) recipients.push({
            label: agencyLabel, to: agencyEmail, subject: agencySubject, ...getUnavailableEmailResult(emailMode),
        });
        const failure = recipients.find(recipient => !recipient.success);
        return { success: !failure, recipients, error: failure?.error };
    }

    try {
        const queue: Array<{
            label: string;
            to: string;
            subject: string;
            kind: 'customer' | 'operations';
        }> = [
                {
                    label: customerLabel,
                    to: data.to,
                    subject: data.t('preview', { tourName: data.tourName }),
                    kind: 'customer',
                },
                {
                    label: adminLabel,
                    to: adminEmail,
                    subject: adminSubject,
                    kind: 'operations',
                },
            ];

        if (agencyEmail) {
            queue.push({
                label: agencyLabel,
                to: agencyEmail,
                subject: agencySubject,
                kind: 'operations',
            });
        }

        const recipients: RecipientDeliveryResult[] = [];

        for (let i = 0; i < queue.length; i += 1) {
            const item = queue[i];
            const roleLabel =
                item.label === adminLabel
                    ? 'ADMIN'
                    : item.label === agencyLabel
                        ? 'AGENCIA'
                        : undefined;
            const reactComponent =
                item.kind === 'customer'
                    ? ReservationTemplate({
                        ...data,
                    })
                    : TourLeadNotification({
                        customerName: data.customerName,
                        customerEmail: data.to,
                        customerWhatsapp: data.customerPhone || '',
                        tourName: data.tourName,
                        bookingOptionName: data.bookingOptionName,
                        tourDate: data.date,
                        serviceKind: requestKind,
                        requestedTime: data.requestedTime,
                        guests: data.guests,
                        totalPrice: data.totalPrice,
                        meetingPoint: data.meetingPoint,
                        notes: data.customerNotes || undefined,
                        reservationId: data.reservationId,
                        operationsEmail: adminEmail,
                        adminPanelUrl: item.label === adminLabel
                            ? `${SITE_URL}/es/internal/recepcion`
                            : undefined,
                        roleLabel,
                        showAdminPanel: item.label === adminLabel,
                        showAgencyInstructions: item.label === agencyLabel,
                    });

            const result = await sendEmailWithRetry(item.label, () =>
                resend.emails.send({
                    from: RESEND_FROM,
                    to: [item.to],
                    subject: item.subject,
                    react: reactComponent,
                }, emailIdempotencyOptions(`received_${item.label}`, data.reservationId, item.to))
            );
            recipients.push({
                label: item.label,
                to: item.to,
                subject: item.subject,
                success: result.success,
                id: result.id,
                error: result.error,
                retryable: result.retryable,
            });

            if (i < queue.length - 1) {
                await sleep(EMAIL_SEND_SPACING_MS);
            }
        }

        const allOk = recipients.every((entry) => entry.success);
        return {
            success: allOk,
            recipients,
            error: allOk ? undefined : recipients.find((entry) => !entry.success)?.error,
        };
    } catch (error) {
        logger.error('Error sending tour confirmation emails:', error);
        return { success: false, recipients: [], error };
    }
}

export async function sendShuttleConfirmationEmails(data: SendShuttleConfirmationEmailsProps & { bookingId?: string }): Promise<MultiRecipientSendResult> {
    const adminEmail = process.env.ADMIN_EMAIL || 'operaciones@nomadafantasma.com';
    const agencyEmail = data.agencyEmail?.trim() || null;

    if (!resend) {
        const recipients: RecipientDeliveryResult[] = [
            { label: 'shuttle_customer', to: data.customerEmail, subject: data.t('subject', { origin: data.origin, destination: data.destination }), ...getUnavailableEmailResult(emailMode) },
            { label: 'shuttle_admin', to: adminEmail, subject: buildShuttleOpsSubject('Nueva reserva de shuttle', data.origin, data.destination, data.travelDate), ...getUnavailableEmailResult(emailMode) },
        ];
        if (agencyEmail) recipients.push({
            label: 'shuttle_agency', to: agencyEmail, subject: buildShuttleOpsSubject('¿Puedes operar este shuttle?', data.origin, data.destination, data.travelDate), ...getUnavailableEmailResult(emailMode),
        });
        const failure = recipients.find(recipient => !recipient.success);
        return { success: !failure, recipients, error: failure?.error };
    }

    try {
        const queue: Array<{
            label: string;
            to: string;
            subject: string;
            kind: 'customer' | 'operations';
        }> = [
                {
                    label: 'shuttle_customer',
                    to: data.customerEmail,
                    subject: data.t('subject', { origin: data.origin, destination: data.destination }),
                    kind: 'customer',
                },
                {
                    label: 'shuttle_admin',
                    to: adminEmail,
                    subject: buildShuttleOpsSubject('Nueva reserva de shuttle', data.origin, data.destination, data.travelDate),
                    kind: 'operations',
                },
            ];

        if (agencyEmail) {
            queue.push({
                label: 'shuttle_agency',
                to: agencyEmail,
                subject: buildShuttleOpsSubject('¿Puedes operar este shuttle?', data.origin, data.destination, data.travelDate),
                kind: 'operations',
            });
        }

        const recipients: RecipientDeliveryResult[] = [];

        for (let i = 0; i < queue.length; i += 1) {
            const item = queue[i];
            const reactComponent =
                item.kind === 'customer'
                    ? ShuttleConfirmationEmail({
                        bookingId: data.bookingId,
                        customerName: data.customerName,
                        origin: data.origin,
                        destination: data.destination,
                        travelDate: data.travelDate,
                        travelTime: data.travelTime,
                        passengers: data.passengers,
                        pickupLocation: data.pickupLocation,
                        type: data.type,
                        price: data.price,
                        t: data.t,
                        locale: data.locale,
                    })
                    : item.label === 'shuttle_admin'
                        ? ShuttleAdminNotification({
                            bookingId: data.bookingId,
                            customerName: data.customerName,
                            customerEmail: data.customerEmail,
                            customerWhatsapp: data.customerWhatsapp,
                            origin: data.origin,
                            destination: data.destination,
                            travelDate: data.travelDate,
                            travelTime: data.travelTime,
                            passengers: data.passengers,
                            pickupLocation: data.pickupLocation,
                            type: data.type,
                            price: data.price,
                            createdAt: data.createdAt,
                            adminPanelUrl: `${SITE_URL}/es/internal/recepcion`,
                        })
                        : ShuttleAgencyNotification({
                            bookingId: data.bookingId,
                            customerName: data.customerName,
                            customerEmail: data.customerEmail,
                            customerWhatsapp: data.customerWhatsapp,
                            origin: data.origin,
                            destination: data.destination,
                            travelDate: data.travelDate,
                            travelTime: data.travelTime,
                            passengers: data.passengers,
                            pickupLocation: data.pickupLocation,
                            type: data.type,
                            createdAt: data.createdAt,
                            operationsEmail: adminEmail,
                        });

            const result = await sendEmailWithRetry(item.label, () =>
                resend.emails.send({
                    from: RESEND_FROM,
                    to: [item.to],
                    subject: item.subject,
                    react: reactComponent,
                }, emailIdempotencyOptions(`received_${item.label}`, data.bookingId, item.to))
            );
            recipients.push({
                label: item.label,
                to: item.to,
                subject: item.subject,
                success: result.success,
                id: result.id,
                error: result.error,
                retryable: result.retryable,
            });

            if (i < queue.length - 1) {
                await sleep(EMAIL_SEND_SPACING_MS);
            }
        }

        const allOk = recipients.every((entry) => entry.success);
        return {
            success: allOk,
            recipients,
            error: allOk ? undefined : recipients.find((entry) => !entry.success)?.error,
        };
    } catch (error) {
        logger.error('Error sending shuttle confirmation emails:', error);
        return { success: false, recipients: [], error };
    }
}
