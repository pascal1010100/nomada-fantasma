import { NextResponse } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { supabaseAdmin } from '@/app/lib/supabase/server';
import { getAuthorizedAdminContext } from '@/app/lib/admin-auth';
import logger from '@/app/lib/logger';
import {
  buildCustomerActionEmail,
  sendManualCustomerEmail,
  sendShuttleProviderConfirmationEmail,
  sendTourProviderConfirmationEmail,
} from '@/app/lib/email';
import { recordInternalNotification } from '@/app/lib/internal-notifications';
import { normalizeLocale } from '@/app/lib/locale';
import { parseRequestMetadata } from '@/app/lib/request-metadata';
import { getShuttleCustomerPriceDetails } from '@/app/lib/shuttle-pricing';
import { canRequestRecurrentePayment, getRecurrenteQuote, normalizeRecurrentePaymentUrl, RECURRENTE_CARD_FEE_PERCENT } from '@/app/lib/recurrente-payment';
import type { Database } from '@/types/database.types';
import { prepareShuttleReview } from '@/app/lib/shuttle-payment-review';

type RequestKind = 'tour' | 'guide' | 'shuttle';
type ManualTemplate = 'payment_instructions' | 'not_available' | 'booking_confirmed' | 'provider_confirmation' | 'availability_confirmed';
type ReservationRow = Database['public']['Tables']['reservations']['Row'];
type ShuttleBookingRow = Database['public']['Tables']['shuttle_bookings']['Row'];

type ReservationEmailRow = ReservationRow & {
  customer_locale?: string | null;
};

type ShuttleEmailRow = ShuttleBookingRow & {
  customer_locale?: string | null;
};

type GuidePriceDetails = {
  price?: number;
  priceText?: string;
  priceLabelOverride?: string;
};

const TEMPLATE_WHITELIST: ManualTemplate[] = ['payment_instructions', 'not_available', 'booking_confirmed', 'provider_confirmation', 'availability_confirmed'];

type ProviderContext = {
  email: string | null;
  meetingPoint: string | null;
};

function normalizeActor(raw: string | null): string {
  const value = (raw ?? '').trim();
  return value ? value.slice(0, 80) : 'recepcion';
}

function normalizeEmail(value: string | null | undefined): string | null {
  const candidate = value?.trim();
  if (!candidate) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate) ? candidate : null;
}

function isTestEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return normalized.endsWith('@example.com') || normalized.endsWith('@example.org') || normalized.endsWith('@example.net');
}

function getFallbackAgencyEmail(): string | null {
  return normalizeEmail(process.env.DEFAULT_AGENCY_EMAIL) ?? normalizeEmail(process.env.ADMIN_EMAIL);
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error.trim()) return error;
  if (error && typeof error === 'object') {
    const typed = error as { message?: unknown; error?: unknown; details?: unknown; name?: unknown; statusCode?: unknown };
    const message = [typed.message, typed.error, typed.details]
      .find((value) => typeof value === 'string' && value.trim());
    if (typeof message === 'string') return message;
    if (typeof typed.name === 'string' && typeof typed.statusCode === 'number') {
      return `${typed.name} (${typed.statusCode})`;
    }
  }
  return fallback;
}

type PaymentOption = {
  title: string;
  details: string[];
  ctaLabel?: string;
  ctaHref?: string;
  isPrimary?: boolean;
};

function formatMoney(value: number): string {
  return `Q${value.toFixed(2)}`;
}

// Final confirmations must reflect the recorded payment, not the booking estimate.
function confirmedPaymentDetails(template: ManualTemplate, amount: number | null | undefined, locale: string) {
  if (template !== 'booking_confirmed') return {};
  const paidAmount = typeof amount === 'number' && Number.isFinite(amount) && amount > 0 ? amount : undefined;
  return {
    price: paidAmount,
    priceText: paidAmount === undefined ? undefined : formatMoney(paidAmount),
    priceLabelOverride: locale.startsWith('en') ? 'Total paid' : 'Total pagado',
    priceBreakdown: undefined,
  };
}

function getPaymentOptions(locale: string, paymentUrl: string, quote: NonNullable<ReturnType<typeof getRecurrenteQuote>>): PaymentOption[] {
  const isEnglish = locale.startsWith('en');
  return [{
    title: isEnglish ? 'Secure card payment via Recurrente' : 'Pago seguro con tarjeta mediante Recurrente',
    details: [
      isEnglish ? `Service: ${formatMoney(quote.base)}` : `Servicio: ${formatMoney(quote.base)}`,
      isEnglish ? `Card fee (${RECURRENTE_CARD_FEE_PERCENT}%): ${formatMoney(quote.fee)}` : `Recargo con tarjeta (${RECURRENTE_CARD_FEE_PERCENT}%): ${formatMoney(quote.fee)}`,
      isEnglish ? `Total to pay: ${formatMoney(quote.total)} GTQ` : `Total a pagar: ${formatMoney(quote.total)} GTQ`,
    ],
    ctaLabel: isEnglish ? 'Pay securely' : 'Pagar de forma segura',
    ctaHref: paymentUrl,
    isPrimary: true,
  }];
}

function validatePaymentRequest(
  status: string | null | undefined,
  paymentStatus: string | null | undefined,
  basePrice: number | undefined,
  expectedAmount: unknown,
  paymentUrl: string | null,
) {
  const quote = getRecurrenteQuote(basePrice);
  if (status !== 'processing') return { error: 'La reserva debe estar en seguimiento activo.', quote: null };
  if (!canRequestRecurrentePayment(paymentStatus)) return { error: 'Ya existe una solicitud de pago o el pago fue registrado. Revisa su estado antes de emitir otro enlace.', quote: null };
  if (!quote || !paymentUrl || expectedAmount !== quote.total) return { error: 'Revisa el enlace de Recurrente y el monto total de la reserva.', quote: null };
  return { quote, error: null };
}

async function getGuidePriceDetails(
  reservation: ReservationEmailRow,
  locale: string,
  metadataPrice?: number
): Promise<GuidePriceDetails> {
  if (typeof reservation.total_price === 'number') {
    return { price: reservation.total_price };
  }

  if (typeof metadataPrice === 'number') {
    return { price: metadataPrice };
  }

  if (!reservation.guide_service_id) {
    return {};
  }

  const serviceResult = await supabaseAdmin
    .from('guide_services')
    .select('price_from, price_to')
    .eq('id', reservation.guide_service_id)
    .maybeSingle<{ price_from: number | null; price_to: number | null }>();

  if (serviceResult.error) {
    logger.warn('Unable to resolve guide service price for manual email:', serviceResult.error);
    return {};
  }

  const from = serviceResult.data?.price_from;
  const to = serviceResult.data?.price_to;

  if (typeof from === 'number' && typeof to === 'number') {
    if (from === to) {
      return { price: from };
    }

    return {
      priceText: `Q${from.toFixed(2)} - Q${to.toFixed(2)}`,
      priceLabelOverride: locale.startsWith('en') ? 'Estimated range' : 'Rango estimado',
    };
  }

  if (typeof from === 'number') {
    return { price: from };
  }

  if (typeof to === 'number') {
    return { price: to };
  }

  return {};
}


async function getShuttleRoutePrice(origin: string, destination: string, type: string): Promise<number | undefined> {
  const routeResult = await supabaseAdmin
    .from('shuttle_routes')
    .select('price')
    .eq('origin', origin)
    .eq('destination', destination)
    .eq('type', type)
    .limit(1)
    .maybeSingle<{ price: number | null }>();

  if (routeResult.error) {
    logger.warn('Unable to resolve shuttle route price for manual email:', routeResult.error);
    return undefined;
  }

  return typeof routeResult.data?.price === 'number' ? routeResult.data.price : undefined;
}

function appendAuditNote(previous: string | null, actor: string, template: ManualTemplate): string {
  const line = `[${new Date().toISOString()}] (${actor}) email:${template}`;
  return previous?.trim() ? `${previous.trim()}\n${line}` : line;
}

function normalizeTemplate(value: unknown): ManualTemplate | null {
  return typeof value === 'string' && TEMPLATE_WHITELIST.includes(value as ManualTemplate)
    ? (value as ManualTemplate)
    : null;
}

async function getTourAgencyEmail(tourId: string | null | undefined): Promise<string | null> {
  const fallbackAgencyEmail = getFallbackAgencyEmail();
  if (!tourId) return fallbackAgencyEmail;

  const tourResult = await supabaseAdmin
    .from('tours')
    .select('agency_id')
    .eq('id', tourId)
    .maybeSingle<{ agency_id: string | null }>();

  if (tourResult.error) {
    logger.warn('Unable to resolve tour provider for manual provider email:', tourResult.error);
    return fallbackAgencyEmail;
  }

  const agencyId = tourResult.data?.agency_id;
  if (!agencyId) return fallbackAgencyEmail;

  const agencyResult = await supabaseAdmin
    .from('agencies')
    .select('email, is_active')
    .eq('id', agencyId)
    .maybeSingle<{ email: string | null; is_active: boolean | null }>();

  if (agencyResult.error) {
    logger.warn('Unable to resolve tour provider email for manual provider email:', agencyResult.error);
    return fallbackAgencyEmail;
  }

  if (!agencyResult.data?.is_active) return fallbackAgencyEmail;
  return normalizeEmail(agencyResult.data.email) ?? fallbackAgencyEmail;
}

async function getAgencyEmailById(agencyId: string): Promise<string | null> {
  const fallbackAgencyEmail = getFallbackAgencyEmail();
  const agencyResult = await supabaseAdmin
    .from('agencies')
    .select('email, is_active')
    .eq('id', agencyId)
    .maybeSingle<{ email: string | null; is_active: boolean | null }>();

  if (agencyResult.error) {
    logger.warn('Unable to resolve provider email by agency id:', agencyResult.error);
    return fallbackAgencyEmail;
  }

  if (!agencyResult.data?.is_active) return fallbackAgencyEmail;
  return normalizeEmail(agencyResult.data.email) ?? fallbackAgencyEmail;
}

async function getShuttleAgencyEmail(
  origin: string,
  destination: string,
  type: string,
  agencyIdOverride?: string | null
): Promise<string | null> {
  const fallbackAgencyEmail = getFallbackAgencyEmail();
  if (agencyIdOverride) return getAgencyEmailById(agencyIdOverride);

  const routeResult = await supabaseAdmin
    .from('shuttle_routes')
    .select('agency_id')
    .eq('origin', origin)
    .eq('destination', destination)
    .eq('type', type)
    .limit(1)
    .maybeSingle<{ agency_id: string | null }>();

  if (routeResult.error) {
    logger.warn('Unable to resolve shuttle provider for manual provider email:', routeResult.error);
    return fallbackAgencyEmail;
  }

  const agencyId = routeResult.data?.agency_id;
  if (!agencyId) return fallbackAgencyEmail;
  return getAgencyEmailById(agencyId);
}

async function getGuideProviderContext(
  guideId: string | null | undefined,
  guideServiceId: string | null | undefined
): Promise<ProviderContext> {
  const fallbackEmail = getFallbackAgencyEmail();
  let providerEmail: string | null = fallbackEmail;
  let meetingPoint: string | null = null;

  if (guideId) {
    const guideResult = await supabaseAdmin
      .from('guides')
      .select('agency_id, email, is_active')
      .eq('id', guideId)
      .maybeSingle<{ agency_id: string | null; email: string | null; is_active: boolean | null }>();

    if (guideResult.error) {
      logger.warn('Unable to resolve guide provider for manual provider email:', guideResult.error);
    } else if (guideResult.data?.is_active) {
      const guideEmail = normalizeEmail(guideResult.data.email);
      if (guideEmail) {
        providerEmail = guideEmail;
      } else if (guideResult.data.agency_id) {
        const agencyResult = await supabaseAdmin
          .from('agencies')
          .select('email, is_active')
          .eq('id', guideResult.data.agency_id)
          .maybeSingle<{ email: string | null; is_active: boolean | null }>();

        if (agencyResult.error) {
          logger.warn('Unable to resolve guide agency for manual provider email:', agencyResult.error);
        } else if (agencyResult.data?.is_active) {
          providerEmail = normalizeEmail(agencyResult.data.email) ?? fallbackEmail;
        }
      }
    }
  }

  if (guideServiceId) {
    const serviceResult = await supabaseAdmin
      .from('guide_services')
      .select('meeting_point')
      .eq('id', guideServiceId)
      .maybeSingle<{ meeting_point: string | null }>();

    if (serviceResult.error) {
      logger.warn('Unable to resolve guide meeting point for manual provider email:', serviceResult.error);
    } else {
      meetingPoint = serviceResult.data?.meeting_point ?? null;
    }
  }

  return { email: providerEmail, meetingPoint };
}

export async function POST(request: Request) {
  try {
    const adminContext = await getAuthorizedAdminContext(request);
    if (!adminContext) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const kind = body?.kind as RequestKind | undefined;
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const template = normalizeTemplate(body?.template);
    const actor = normalizeActor(adminContext.actor);

    if (!kind || !['tour', 'guide', 'shuttle'].includes(kind)) {
      return NextResponse.json({ error: 'kind es requerido (tour, guide o shuttle).' }, { status: 400 });
    }
    if (!id) {
      return NextResponse.json({ error: 'id es requerido.' }, { status: 400 });
    }
    if (!template) {
      return NextResponse.json({ error: 'template inválido.' }, { status: 400 });
    }

    const confirmedDepartureTime = typeof body?.confirmedDepartureTime === 'string' ? body.confirmedDepartureTime : undefined;
    if (template === 'availability_confirmed' && (kind !== 'shuttle' || !confirmedDepartureTime || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(confirmedDepartureTime) || body?.availabilityReviewed !== true)) {
      return NextResponse.json({ error: 'Confirma disponibilidad y una hora de salida válida para el shuttle.' }, { status: 400 });
    }

    const paymentUrl = template === 'payment_instructions' ? normalizeRecurrentePaymentUrl(body?.paymentUrl) : null;
    if (template === 'payment_instructions' && (!paymentUrl || body?.paymentReviewed !== true)) {
      return NextResponse.json({ error: 'Debes proporcionar y revisar un enlace de pago real de Recurrente.' }, { status: 400 });
    }

    if (kind === 'tour' || kind === 'guide') {
      const reservationResult = await supabaseAdmin
        .from('reservations')
        .select('*')
        .eq('id', id)
        .single<ReservationEmailRow>();

      if (reservationResult.error || !reservationResult.data) {
        return NextResponse.json({ error: 'Reserva no encontrada.' }, { status: 404 });
      }

      const reservation = reservationResult.data;
      if ((template === 'booking_confirmed' || template === 'provider_confirmation') &&
          (reservation.payment_status !== 'paid' || !['confirmed', 'completed'].includes(reservation.status ?? ''))) {
        return NextResponse.json({ error: 'Solo se puede notificar una confirmación de reserva pagada y confirmada.' }, { status: 409 });
      }
      const metadata = parseRequestMetadata(reservation.admin_notes);
      const locale = normalizeLocale(reservation.customer_locale ?? metadata.locale);
      const fallbackService =
        kind === 'guide'
          ? reservation.guide_service_name || reservation.tour_name || (locale.startsWith('en') ? 'Nomada Fantasma guide service' : 'Servicio de guía Nómada Fantasma')
          : reservation.tour_name || (locale.startsWith('en') ? 'Nomada Fantasma tour' : 'Tour Nómada Fantasma');
      let serviceName = fallbackService;
      if (kind === 'tour') {
        const tTours = await getTranslations({ locale, namespace: 'Data.tours' });
        const tourKey = reservation.tour_name?.toLowerCase().replace(/\s+/g, '-') || '';
        serviceName = tourKey && tTours.has(`${tourKey}.title`) ? tTours(`${tourKey}.title`) : fallbackService;
      }

      if (template === 'provider_confirmation') {
        const guideProviderContext =
          kind === 'guide'
            ? await getGuideProviderContext(reservation.guide_id, reservation.guide_service_id)
            : null;
        const providerEmail = kind === 'guide'
          ? guideProviderContext?.email ?? null
          : await getTourAgencyEmail(reservation.tour_id);

        if (!providerEmail) {
          return NextResponse.json({ error: 'Falta el correo del proveedor para esta reserva.' }, { status: 400 });
        }

        let meetingPoint: string | null = null;
        if (kind === 'guide') {
          meetingPoint = guideProviderContext?.meetingPoint ?? null;
        } else if (reservation.tour_id) {
          const tourResult = await supabaseAdmin
            .from('tours')
            .select('meeting_point')
            .eq('id', reservation.tour_id)
            .maybeSingle<{ meeting_point: string | null }>();

          if (tourResult.error) {
            logger.warn('Unable to resolve meeting point for manual provider email:', tourResult.error);
          } else {
            meetingPoint = tourResult.data?.meeting_point ?? null;
          }
        }

        const providerResult = await sendTourProviderConfirmationEmail({
          serviceKind: kind,
          to: providerEmail,
          reservationId: reservation.id,
          tourName: fallbackService,
          bookingOptionName: metadata.bookingOptionName,
          tourDate: reservation.date,
          requestedTime: reservation.requested_time,
          meetingPoint,
          customerName: reservation.full_name,
          customerEmail: reservation.email,
          customerWhatsapp: reservation.whatsapp,
          customerNotes: reservation.notes,
          guests: reservation.number_of_people,
        });
        const subject = `${kind === 'guide' ? 'Reserva confirmada para guía' : 'Reserva confirmada para tour'}: ${fallbackService}`;

        await recordInternalNotification({
          requestKind: kind,
          requestId: reservation.id,
          recipientType: 'agency',
          recipientEmail: providerEmail,
          template: 'booking_confirmed_provider',
          deliveryStatus: providerResult.success ? 'sent' : 'failed',
          subject,
          providerMessageId: providerResult.id,
          errorMessage: providerResult.success ? null : getErrorMessage(providerResult.error, 'No se pudo enviar la confirmación al proveedor.'),
          triggeredBy: actor,
        });

        if (!providerResult.success) {
          return NextResponse.json(
            { error: getErrorMessage(providerResult.error, 'No se pudo enviar la confirmación al proveedor.') },
            { status: 502 }
          );
        }

        await supabaseAdmin
          .from('reservations')
          .update({
            admin_notes: appendAuditNote(reservation.admin_notes, actor, template),
          } as Database['public']['Tables']['reservations']['Update'])
          .eq('id', reservation.id);

        return NextResponse.json({
          success: true,
          subject,
          recipientEmail: providerEmail,
          simulated: providerResult.id?.startsWith('simulated_') ?? false,
        });
      }

      const guidePriceDetails =
        kind === 'guide'
          ? await getGuidePriceDetails(reservation, locale, metadata.price)
          : {};

      let pickupTime: string | undefined;
      let meetingPoint: string | undefined;

      if (kind === 'tour' && reservation.tour_id) {
          const { data: tourData } = await supabaseAdmin
              .from('tours')
              .select('pickup_time, meeting_point')
              .eq('id', reservation.tour_id)
              .maybeSingle();
          if (tourData) {
              pickupTime = tourData.pickup_time ? tourData.pickup_time.toString().slice(0, 5) : undefined;
              meetingPoint = tourData.meeting_point || undefined;
          }
      }

      const customerEmail = normalizeEmail(reservation.email);
      if (!customerEmail) {
        return NextResponse.json({ error: 'Falta un correo válido del cliente para enviar este mensaje.' }, { status: 400 });
      }
      if (isTestEmail(customerEmail)) {
        return NextResponse.json({ error: 'Esta reserva usa un correo de prueba. Cambia el cliente a un correo real antes de enviar.' }, { status: 400 });
      }

      const customerTotal =
        kind === 'guide'
          ? guidePriceDetails.price
          : typeof reservation.total_price === 'number'
            ? reservation.total_price
            : metadata.price;
      const payment = template === 'payment_instructions'
        ? validatePaymentRequest(reservation.status, reservation.payment_status, customerTotal, body?.expectedAmount, paymentUrl)
        : null;
      if (payment?.error) return NextResponse.json({ error: payment.error }, { status: 409 });
      const quote = payment?.quote;
      const { subject, react } = buildCustomerActionEmail({
        template,
        locale,
        customerName: reservation.full_name,
        kind,
        serviceName,
        bookingOptionName: metadata.bookingOptionName,
        date: reservation.date,
        travelers: reservation.number_of_people,
        price: quote?.total ?? customerTotal,
        priceText: quote ? formatMoney(quote.total) : kind === 'guide' ? guidePriceDetails.priceText : undefined,
        priceLabelOverride: quote ? (locale.startsWith('en') ? 'Total to pay' : 'Total a pagar') : kind === 'guide' ? guidePriceDetails.priceLabelOverride : undefined,
        ...confirmedPaymentDetails(template, reservation.payment_amount, locale),
        requestId: reservation.id,
        paymentOptions: quote && paymentUrl ? getPaymentOptions(locale, paymentUrl, quote) : undefined,
        pickupTime,
        meetingPoint,
      });

      const emailResult = await sendManualCustomerEmail({
        to: customerEmail,
        subject,
        react,
        label: `manual_${template}_${kind}`,
      });

      if (!emailResult.success) {
        const errorMessage = getErrorMessage(emailResult.error, 'No se pudo enviar el correo manual.');
        await recordInternalNotification({
          requestKind: kind,
          requestId: reservation.id,
          recipientType: 'customer',
          recipientEmail: customerEmail,
          template,
          deliveryStatus: 'failed',
          subject,
          providerMessageId: emailResult.id,
          errorMessage,
          triggeredBy: actor,
        });
        return NextResponse.json({ error: errorMessage }, { status: 502 });
      }

      await recordInternalNotification({
        requestKind: kind,
        requestId: reservation.id,
        recipientType: 'customer',
        recipientEmail: customerEmail,
        template,
        deliveryStatus: 'sent',
        subject,
        providerMessageId: emailResult.id,
        triggeredBy: actor,
      });

      const paymentUpdate =
        template === 'payment_instructions'
          ? {
              payment_status: 'payment_requested',
              payment_amount: quote?.total,
              payment_method: 'card' as const,
              payment_updated_at: new Date().toISOString(),
            }
          : {};

      await supabaseAdmin
        .from('reservations')
        .update({
          admin_notes: appendAuditNote(reservation.admin_notes, actor, template),
          email_delivery_status: 'sent',
          ...paymentUpdate,
        } as Database['public']['Tables']['reservations']['Update'])
        .eq('id', reservation.id);

      return NextResponse.json({
        success: true,
        subject,
        simulated: emailResult.id?.startsWith('simulated_') ?? false,
      });
    }

    const shuttleResult = await supabaseAdmin
      .from('shuttle_bookings')
      .select('*')
      .eq('id', id)
      .single<ShuttleEmailRow>();

    if (shuttleResult.error || !shuttleResult.data) {
      return NextResponse.json({ error: 'Shuttle no encontrado.' }, { status: 404 });
    }

    const shuttle = shuttleResult.data;
    if (template === 'availability_confirmed' && (shuttle.status !== 'processing' || !canRequestRecurrentePayment(shuttle.payment_status))) {
      return NextResponse.json({ error: 'El aviso requiere una reserva en gestión sin pago solicitado.' }, { status: 409 });
    }
    if ((template === 'booking_confirmed' || template === 'provider_confirmation') && (shuttle.payment_status !== 'paid' || !['confirmed', 'completed'].includes(shuttle.status ?? ''))) {
      return NextResponse.json({ error: 'Solo se puede notificar una confirmación de shuttle pagado y confirmado.' }, { status: 409 });
    }

    if (template === 'provider_confirmation') {
      const agencyEmail = await getShuttleAgencyEmail(
        shuttle.route_origin,
        shuttle.route_destination,
        shuttle.type ?? 'shared',
        shuttle.agency_id
      );

      if (!agencyEmail) {
        return NextResponse.json({ error: 'No hay correo de proveedor asignado para este shuttle.' }, { status: 400 });
      }

      const providerResult = await sendShuttleProviderConfirmationEmail({
        to: agencyEmail,
        bookingId: shuttle.id,
        origin: shuttle.route_origin,
        destination: shuttle.route_destination,
        travelDate: shuttle.travel_date,
        travelTime: shuttle.travel_time,
        passengers: shuttle.passengers,
        pickupLocation: shuttle.pickup_location,
        type: shuttle.type,
        customerName: shuttle.customer_name,
        customerEmail: shuttle.customer_email,
        customerWhatsapp: shuttle.customer_whatsapp,
      });
      const subject = `Reserva de shuttle confirmada: ${shuttle.route_origin} -> ${shuttle.route_destination}`;

      await recordInternalNotification({
        requestKind: 'shuttle',
        requestId: shuttle.id,
        recipientType: 'agency',
        recipientEmail: agencyEmail,
        template: 'booking_confirmed_provider',
        deliveryStatus: providerResult.success ? 'sent' : 'failed',
        subject,
        providerMessageId: providerResult.id,
        errorMessage: providerResult.success ? null : getErrorMessage(providerResult.error, 'No se pudo enviar la confirmación final al proveedor.'),
        triggeredBy: actor,
      });

      if (!providerResult.success) {
        return NextResponse.json(
          { error: getErrorMessage(providerResult.error, 'No se pudo enviar la confirmación final al proveedor.') },
          { status: 502 }
        );
      }

      await supabaseAdmin
        .from('shuttle_bookings')
        .update({
          admin_notes: appendAuditNote(shuttle.admin_notes, actor, template),
        } as Database['public']['Tables']['shuttle_bookings']['Update'])
        .eq('id', shuttle.id);

      return NextResponse.json({
        success: true,
        subject,
        simulated: providerResult.id?.startsWith('simulated_') ?? false,
      });
    }

    const metadata = parseRequestMetadata(shuttle.admin_notes);
    const locale = normalizeLocale(shuttle.customer_locale ?? metadata.locale);
    const serviceName = `${shuttle.route_origin} → ${shuttle.route_destination}`;
    const price = typeof shuttle.price === 'number'
      ? shuttle.price
      : typeof metadata.price === 'number'
      ? metadata.price
      : await getShuttleRoutePrice(shuttle.route_origin, shuttle.route_destination, shuttle.type ?? 'shared');
    const priceDetails = getShuttleCustomerPriceDetails(price, shuttle.passengers, shuttle.type, locale);
    const payment = template === 'payment_instructions'
      ? validatePaymentRequest(shuttle.status, shuttle.payment_status, priceDetails.price, body?.expectedAmount, paymentUrl)
      : null;
    if (payment?.error) return NextResponse.json({ error: payment.error }, { status: 409 });
    const quote = payment?.quote;
    const customerEmail = normalizeEmail(shuttle.customer_email);
    if (!customerEmail) {
      return NextResponse.json({ error: 'Falta un correo válido del cliente para enviar este mensaje.' }, { status: 400 });
    }
    if (isTestEmail(customerEmail)) {
      return NextResponse.json({ error: 'Esta reserva usa un correo de prueba. Cambia el cliente a un correo real antes de enviar.' }, { status: 400 });
    }

    // Persist the reviewed payment before dispatch so the customer never receives a dead link.
    const prepared = quote && paymentUrl
      ? await prepareShuttleReview(shuttle, {
          paymentUrl, expectedAmount: quote.total, reviewed: body?.paymentReviewed,
          pickupTime: body?.pickupTime, connection: body?.connection, dropoff: body?.dropoff,
        }, actor)
      : null;
    if (prepared && !prepared.ok) return NextResponse.json({ error: prepared.error }, { status: prepared.status });
    const reviewUrl = prepared?.ok ? prepared.url : null;
    const { subject, react } = buildCustomerActionEmail({
      template,
      locale,
      customerName: shuttle.customer_name,
      kind: 'shuttle',
      serviceName,
      date: shuttle.travel_date,
      travelers: shuttle.passengers,
      price: quote?.total ?? priceDetails.price,
      priceText: quote ? formatMoney(quote.total) : priceDetails.priceText,
      priceBreakdown: priceDetails.priceBreakdown,
      priceLabelOverride: priceDetails.priceLabelOverride,
      ...confirmedPaymentDetails(template, shuttle.payment_amount, locale),
      requestId: shuttle.id,
      paymentOptions: quote && reviewUrl ? getPaymentOptions(locale, reviewUrl, quote) : undefined,
      travelTime: shuttle.travel_time,
      pickupLocation: shuttle.pickup_location,
      confirmedDepartureTime: template === 'availability_confirmed' ? confirmedDepartureTime : undefined,
    });

    const emailResult = await sendManualCustomerEmail({
      to: customerEmail,
      subject,
      react,
      label: `manual_${template}_shuttle`,
    });

    if (!emailResult.success) {
      const errorMessage = getErrorMessage(emailResult.error, 'No se pudo enviar el correo manual.');
      await recordInternalNotification({
        requestKind: 'shuttle',
        requestId: shuttle.id,
        recipientType: 'customer',
        recipientEmail: customerEmail,
        template,
        deliveryStatus: 'failed',
        subject,
        providerMessageId: emailResult.id,
        errorMessage,
        triggeredBy: actor,
      });
      return NextResponse.json({ error: errorMessage, ...(reviewUrl ? { reviewUrl, paymentPrepared: true } : {}) }, { status: 502 });
    }

    await recordInternalNotification({
      requestKind: 'shuttle',
      requestId: shuttle.id,
      recipientType: 'customer',
      recipientEmail: customerEmail,
      template,
      deliveryStatus: 'sent',
      subject,
      providerMessageId: emailResult.id,
      triggeredBy: actor,
    });

    // Payment state was committed before sending. Never overwrite a concurrently changed payment status.
    if (prepared?.ok) {
      await supabaseAdmin.from('shuttle_bookings')
        .update({ email_delivery_status: 'sent' })
        .eq('id', shuttle.id);
    } else {
      await supabaseAdmin.from('shuttle_bookings')
        .update({ admin_notes: appendAuditNote(shuttle.admin_notes, actor, template), email_delivery_status: 'sent' })
        .eq('id', shuttle.id);
    }

    return NextResponse.json({
      success: true,
      subject,
      ...(reviewUrl ? { reviewUrl } : {}),
      simulated: emailResult.id?.startsWith('simulated_') ?? false,
    });
  } catch (error) {
    logger.error('Unexpected error sending manual customer email:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
