import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAuthorizedAdminContext: vi.fn(),
  getTranslations: vi.fn(),
  from: vi.fn(),
  buildCustomerActionEmail: vi.fn(),
  sendManualCustomerEmail: vi.fn(),
  sendShuttleProviderConfirmationEmail: vi.fn(),
  sendTourProviderConfirmationEmail: vi.fn(),
  recordInternalNotification: vi.fn(),
  prepareShuttleReview: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: mocks.getTranslations,
}));

vi.mock('@/app/lib/admin-auth', () => ({
  getAuthorizedAdminContext: mocks.getAuthorizedAdminContext,
}));

vi.mock('@/app/lib/supabase/server', () => ({
  supabaseAdmin: {
    from: mocks.from,
  },
}));

vi.mock('@/app/lib/email', () => ({
  buildCustomerActionEmail: mocks.buildCustomerActionEmail,
  sendManualCustomerEmail: mocks.sendManualCustomerEmail,
  sendShuttleProviderConfirmationEmail: mocks.sendShuttleProviderConfirmationEmail,
  sendTourProviderConfirmationEmail: mocks.sendTourProviderConfirmationEmail,
}));

vi.mock('@/app/lib/internal-notifications', () => ({
  recordInternalNotification: mocks.recordInternalNotification,
}));

vi.mock('@/app/lib/shuttle-payment-review', () => ({ prepareShuttleReview: mocks.prepareShuttleReview }));

vi.mock('@/app/lib/logger', () => ({
  default: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
  },
}));

const { POST } = await import('./route');

function createRequest(body: unknown): Request {
  return new Request('http://localhost/api/internal/requests/send-email', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-admin-actor': 'Recepcion Unit',
    },
    body: JSON.stringify(body),
  });
}

function createSingleSelectQuery(result: unknown) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function createMaybeSingleSelectQuery(result: unknown) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
}

function createUpdateQuery(result: unknown, updateSpy = vi.fn()) {
  return {
    update: updateSpy.mockReturnValue({
      eq: vi.fn().mockResolvedValue(result),
    }),
  };
}

describe('POST /api/internal/requests/send-email', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthorizedAdminContext.mockResolvedValue({
      actor: 'Recepcion Unit',
      email: 'ops@example.com',
      role: 'admin',
      displayName: 'Recepcion Unit',
      source: 'env_fallback',
      user: {},
    });
    mocks.getTranslations.mockResolvedValue(Object.assign((key: string) => key, { has: () => false }));
    mocks.buildCustomerActionEmail.mockReturnValue({
      subject: 'Instrucciones de pago',
      react: 'email-template',
    });
    mocks.sendManualCustomerEmail.mockResolvedValue({
      success: true,
      id: 'email-1',
    });
    mocks.sendShuttleProviderConfirmationEmail.mockResolvedValue({
      success: true,
      id: 'provider-email-1',
    });
    mocks.recordInternalNotification.mockResolvedValue({ error: null });
    mocks.prepareShuttleReview.mockResolvedValue({ ok: true, url: 'https://nomadafantasma.com/payment/es#private-review-capability', notes: '[[meta:locale=es]]', total: 336 });
  });

  it('rejects unauthenticated manual email requests', async () => {
    mocks.getAuthorizedAdminContext.mockResolvedValue(null);

    const response = await POST(createRequest({
      kind: 'shuttle',
      id: 'shuttle-1',
      template: 'payment_instructions',
    }));
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe('Unauthorized');
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('rejects templates outside the whitelist', async () => {
    const response = await POST(createRequest({
      kind: 'shuttle',
      id: 'shuttle-1',
      template: 'surprise_email',
    }));
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('template inválido.');
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('sends a shuttle customer email and records delivery status', async () => {
    const updateSpy = vi.fn();
    const shuttle = {
      id: 'shuttle-1',
      customer_name: 'Shuttle Customer',
      customer_email: 'customer@nomadafantasma.com',
      route_origin: 'Panajachel',
      route_destination: 'Antigua Guatemala',
      travel_date: '2099-05-05',
      travel_time: '09:00',
      passengers: 2,
      pickup_location: 'Hotel Unit',
      type: 'shared',
      price: 150,
      status: 'processing',
      payment_status: 'unpaid',
      customer_locale: 'es',
      admin_notes: '[[meta:locale=es]]',
    };
    let shuttleCalls = 0;

    mocks.from.mockImplementation((table: string) => {
      if (table === 'shuttle_bookings') {
        shuttleCalls += 1;
        return shuttleCalls === 1
          ? createSingleSelectQuery({ data: shuttle, error: null })
          : createUpdateQuery({ error: null }, updateSpy);
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const response = await POST(createRequest({
      kind: 'shuttle',
      id: 'shuttle-1',
      template: 'payment_instructions',
      paymentUrl: 'https://app.recurrente.com/s/nomada-fantasma/shuttle-booking',
      paymentReviewed: true,
      expectedAmount: 336,
    }));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toMatchObject({
      success: true,
      subject: 'Instrucciones de pago',
    });
    expect(mocks.buildCustomerActionEmail).toHaveBeenCalledWith(expect.objectContaining({
      template: 'payment_instructions',
      kind: 'shuttle',
      serviceName: 'Panajachel → Antigua Guatemala',
      price: 336,
      priceText: 'Q336.00',
      paymentOptions: [expect.objectContaining({ ctaHref: 'https://nomadafantasma.com/payment/es#private-review-capability', isPrimary: true, details: ['Servicio: Q300.00', 'Recargo con tarjeta (12%): Q36.00', 'Total a pagar: Q336.00 GTQ'] })],
      priceBreakdown: ['Q150.00 por persona x 2 pasajeros'],
      priceLabelOverride: 'Total a pagar',
      travelTime: '09:00',
      pickupLocation: 'Hotel Unit',
    }));
    expect(mocks.prepareShuttleReview).toHaveBeenCalledWith(shuttle, expect.objectContaining({ expectedAmount: 336, reviewed: true }), 'Recepcion Unit');
    expect(mocks.sendManualCustomerEmail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'customer@nomadafantasma.com',
      subject: 'Instrucciones de pago',
      label: 'manual_payment_instructions_shuttle',
    }));
    expect(mocks.recordInternalNotification).toHaveBeenCalledWith(expect.objectContaining({
      requestKind: 'shuttle',
      requestId: 'shuttle-1',
      recipientType: 'customer',
      deliveryStatus: 'sent',
      triggeredBy: 'Recepcion Unit',
    }));
    expect(updateSpy).toHaveBeenCalledWith(expect.objectContaining({
      email_delivery_status: 'sent',
    }));
  });

  it('sends a reviewed shuttle availability notice without requesting or marking payment', async () => {
    const updateSpy = vi.fn();
    const shuttle = {
      id: 'shuttle-1', customer_name: 'Shuttle Customer', customer_email: 'customer@nomadafantasma.com',
      route_origin: 'San Pedro La Laguna', route_destination: 'Antigua Guatemala',
      travel_date: '2099-05-05', travel_time: '09:30', passengers: 4, pickup_location: 'Hotel Unit',
      type: 'shared', price: 200, status: 'processing', payment_status: 'unpaid',
      customer_locale: 'es', admin_notes: '[[meta:locale=es]]',
    };
    let calls = 0;
    mocks.from.mockImplementation(() => ++calls === 1
      ? createSingleSelectQuery({ data: shuttle, error: null })
      : createUpdateQuery({ error: null }, updateSpy));
    const response = await POST(createRequest({
      kind: 'shuttle', id: 'shuttle-1', template: 'availability_confirmed',
      confirmedDepartureTime: '09:00', availabilityReviewed: true,
    }));
    expect(response.status).toBe(200);
    expect(mocks.buildCustomerActionEmail).toHaveBeenCalledWith(expect.objectContaining({
      template: 'availability_confirmed', confirmedDepartureTime: '09:00',
      travelTime: '09:30', pickupLocation: 'Hotel Unit', paymentOptions: undefined,
    }));
    expect(mocks.sendManualCustomerEmail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'customer@nomadafantasma.com', label: 'manual_availability_confirmed_shuttle',
    }));
    expect(mocks.recordInternalNotification).toHaveBeenCalledWith(expect.objectContaining({
      template: 'availability_confirmed', deliveryStatus: 'sent',
    }));
    expect(mocks.prepareShuttleReview).not.toHaveBeenCalled();
    expect(updateSpy).toHaveBeenCalledWith(expect.objectContaining({ email_delivery_status: 'sent' }));
    expect(updateSpy.mock.calls[0][0]).not.toHaveProperty('payment_status');
    expect(updateSpy.mock.calls[0][0]).not.toHaveProperty('status');
  });

  it('rejects availability notices without a reviewed valid departure time', async () => {
    const response = await POST(createRequest({
      kind: 'shuttle', id: 'shuttle-1', template: 'availability_confirmed',
      confirmedDepartureTime: '25:00', availabilityReviewed: true,
    }));
    expect(response.status).toBe(400);
    expect(mocks.sendManualCustomerEmail).not.toHaveBeenCalled();
  });

  it('rejects a payment request when link or manual review is missing', async () => {
    const response = await POST(createRequest({ kind: 'shuttle', id: 'shuttle-1', template: 'payment_instructions' }));
    expect(response.status).toBe(400);
    expect(mocks.sendManualCustomerEmail).not.toHaveBeenCalled();
  });

  it('rejects payment requests with an invalid link, amount or already requested payment', async () => {
    const paymentUrl = 'https://app.recurrente.com/s/nomada-fantasma/shuttle-booking';
    const body = { kind: 'shuttle', id: 'shuttle-1', template: 'payment_instructions', paymentUrl, paymentReviewed: true, expectedAmount: 336 };
    const shuttle = { id: 'shuttle-1', customer_name: 'Customer', customer_email: 'customer@nomadafantasma.com', status: 'processing', payment_status: 'unpaid', route_origin: 'San Pedro', route_destination: 'Guatemala', price: 300, passengers: 1, type: 'shared' };
    mocks.from.mockImplementation(() => createSingleSelectQuery({ data: shuttle, error: null }));
    expect((await POST(createRequest({ ...body, paymentUrl: 'https://example.org' }))).status).toBe(400);
    expect((await POST(createRequest({ ...body, expectedAmount: 330 }))).status).toBe(409);
    mocks.from.mockImplementation(() => createSingleSelectQuery({ data: { ...shuttle, payment_status: 'payment_requested' }, error: null }));
    expect((await POST(createRequest(body))).status).toBe(409);
    expect(mocks.sendManualCustomerEmail).not.toHaveBeenCalled();
  });

  it('sends a shuttle provider confirmation email and records agency notification', async () => {
    const updateSpy = vi.fn();
    const shuttle = {
      id: 'shuttle-1',
      agency_id: 'agency-1',
      status: 'confirmed',
      payment_status: 'paid',
      customer_name: 'Shuttle Customer',
      customer_email: 'customer@example.com',
      customer_whatsapp: '50255550000',
      route_origin: 'Panajachel',
      route_destination: 'Antigua Guatemala',
      travel_date: '2099-05-05',
      travel_time: '09:00',
      passengers: 2,
      pickup_location: 'Hotel Unit',
      type: 'shared',
      admin_notes: null,
    };
    let shuttleCalls = 0;

    mocks.from.mockImplementation((table: string) => {
      if (table === 'shuttle_bookings') {
        shuttleCalls += 1;
        return shuttleCalls === 1
          ? createSingleSelectQuery({ data: shuttle, error: null })
          : createUpdateQuery({ error: null }, updateSpy);
      }
      if (table === 'agencies') {
        return createMaybeSingleSelectQuery({
          data: { email: 'agency@example.com', is_active: true },
          error: null,
        });
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const response = await POST(createRequest({
      kind: 'shuttle',
      id: 'shuttle-1',
      template: 'provider_confirmation',
    }));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toMatchObject({
      success: true,
      subject: 'Reserva de shuttle confirmada: Panajachel -> Antigua Guatemala',
    });
    expect(mocks.sendShuttleProviderConfirmationEmail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'agency@example.com',
      bookingId: 'shuttle-1',
      origin: 'Panajachel',
      destination: 'Antigua Guatemala',
      customerWhatsapp: '50255550000',
    }));
    expect(mocks.recordInternalNotification).toHaveBeenCalledWith(expect.objectContaining({
      requestKind: 'shuttle',
      requestId: 'shuttle-1',
      recipientType: 'agency',
      recipientEmail: 'agency@example.com',
      template: 'booking_confirmed_provider',
      deliveryStatus: 'sent',
      triggeredBy: 'Recepcion Unit',
    }));
    expect(updateSpy).toHaveBeenCalledWith(expect.objectContaining({
      admin_notes: expect.stringContaining('email:provider_confirmation'),
    }));
  });

  it.each([
    { locale: 'es', amount: 448, label: 'Total pagado', priceText: 'Q448.00' },
    { locale: 'en', amount: 448, label: 'Total paid', priceText: 'Q448.00' },
    { locale: 'es', amount: null, label: 'Total pagado', priceText: undefined },
  ])('sends a paid shuttle confirmation with the recorded amount ($locale, $amount)', async ({ locale, amount, label, priceText }) => {
    const updateSpy = vi.fn();
    const shuttle = {
      id: 'shuttle-1',
      customer_name: 'Shuttle Customer',
      customer_email: 'customer@nomadafantasma.com',
      route_origin: 'San Pedro La Laguna',
      route_destination: 'Antigua Guatemala',
      travel_date: '2099-05-05',
      travel_time: '09:00',
      passengers: 2,
      pickup_location: 'Hotel Unit',
      type: 'shared',
      price: 200,
      status: 'confirmed',
      payment_status: 'paid',
      payment_amount: amount,
      payment_confirmed_at: '2099-05-01T10:00:00Z',
      customer_locale: locale,
      admin_notes: null,
    };
    let shuttleCalls = 0;

    mocks.from.mockImplementation((table: string) => {
      if (table === 'shuttle_bookings') {
        shuttleCalls += 1;
        return shuttleCalls === 1
          ? createSingleSelectQuery({ data: shuttle, error: null })
          : createUpdateQuery({ error: null }, updateSpy);
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const response = await POST(createRequest({
      kind: 'shuttle',
      id: 'shuttle-1',
      template: 'booking_confirmed',
    }));

    expect(response.status).toBe(200);
    expect(mocks.buildCustomerActionEmail).toHaveBeenCalledWith(expect.objectContaining({
      template: 'booking_confirmed',
      price: amount ?? undefined,
      priceText,
      priceLabelOverride: label,
      priceBreakdown: undefined,
      paymentOptions: undefined,
    }));
    expect(updateSpy).toHaveBeenCalledWith(expect.objectContaining({
      admin_notes: expect.stringContaining('email:booking_confirmed'),
      email_delivery_status: 'sent',
    }));
    const updatePayload = updateSpy.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(updatePayload.payment_status).toBeUndefined();
    expect(updatePayload.payment_amount).toBeUndefined();
    expect(updatePayload.payment_confirmed_at).toBeUndefined();
  });
  it.each(['tour', 'guide'])('rejects a premature %s confirmation', async (kind) => {
    mocks.from.mockImplementation(() => createSingleSelectQuery({
      data: { id: 'reservation-1', status: 'processing', payment_status: 'unpaid' },
      error: null,
    }));
    const response = await POST(createRequest({
      kind, id: 'reservation-1', template: 'booking_confirmed',
    }));
    expect(response.status).toBe(409);
    expect(mocks.sendManualCustomerEmail).not.toHaveBeenCalled();
  });
});
