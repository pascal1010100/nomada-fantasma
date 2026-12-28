import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  getTranslations: vi.fn(),
  sendShuttleInitialNotificationEmail: vi.fn(),
  sendTourInitialNotificationEmail: vi.fn(),
  recordInternalNotification: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: mocks.getTranslations,
}));

vi.mock('@/app/lib/supabase/server', () => ({
  supabaseAdmin: {
    from: mocks.from,
  },
}));

vi.mock('@/app/lib/email', () => ({
  sendShuttleInitialNotificationEmail: mocks.sendShuttleInitialNotificationEmail,
  sendTourInitialNotificationEmail: mocks.sendTourInitialNotificationEmail,
}));

vi.mock('@/app/lib/internal-notifications', () => ({
  recordInternalNotification: mocks.recordInternalNotification,
}));

vi.mock('@/app/lib/logger', () => ({
  default: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
  },
}));

const { processDueNotificationJobs } = await import('./notification-job-processor');

function createJobSelectQuery(data: unknown[]) {
  return {
    select: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({ data, error: null }),
  };
}

function createSingleSelectQuery(result: unknown) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

function createUpdateQuery(updateSpy: ReturnType<typeof vi.fn>) {
  return {
    update: updateSpy.mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    }),
  };
}

function createClaimQuery(updateSpy: ReturnType<typeof vi.fn>, claimed = true) {
  return {
    update: updateSpy.mockReturnValue({
      eq: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: claimed ? { id: 'job-1' } : null, error: null }),
    }),
  };
}

describe('processDueNotificationJobs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTranslations.mockResolvedValue((key: string) => key);
    mocks.recordInternalNotification.mockResolvedValue(undefined);
  });

  it('retries a failed shuttle job and marks it sent', async () => {
    const processingUpdate = vi.fn();
    const resultUpdate = vi.fn();
    const jobs = [{
      id: 'job-1',
      request_kind: 'shuttle',
      request_id: '550e8400-e29b-41d4-a716-446655440000',
      recipient_type: 'agency',
      recipient_email: 'agency@example.com',
      template: 'booking_received_ops',
      status: 'failed',
      attempts: 1,
      max_attempts: 5,
      payload: {},
    }];

    mocks.sendShuttleInitialNotificationEmail.mockResolvedValue({
      label: 'shuttle_agency',
      to: 'agency@example.com',
      subject: '¿Puedes operar este shuttle?',
      success: true,
      id: 'mail_2',
    });

    let notificationJobCalls = 0;
    mocks.from.mockImplementation((table: string) => {
      if (table === 'notification_jobs') {
        notificationJobCalls += 1;
        if (notificationJobCalls === 1) return createJobSelectQuery(jobs);
        if (notificationJobCalls === 2) return createClaimQuery(processingUpdate);
        return createUpdateQuery(resultUpdate);
      }
      if (table === 'shuttle_bookings') {
        return createSingleSelectQuery({
          data: {
            id: '550e8400-e29b-41d4-a716-446655440000',
            customer_name: 'Cliente',
            customer_email: 'cliente@example.com',
            customer_whatsapp: '50255550000',
            route_origin: 'San Pedro La Laguna',
            route_destination: 'Antigua Guatemala',
            travel_date: '2099-05-05',
            travel_time: '09:00',
            passengers: 2,
            pickup_location: 'Hotel Unit',
            type: 'shared',
            price: 150,
            created_at: '2099-05-01T00:00:00Z',
            customer_locale: 'es',
            admin_notes: '[[meta:locale=es,price=150.00]]',
          },
          error: null,
        });
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const summary = await processDueNotificationJobs(5);

    expect(summary).toEqual({
      processed: 1,
      sent: 1,
      failed: 0,
      skipped: 0,
    });
    expect(processingUpdate).toHaveBeenCalledWith(expect.objectContaining({
      status: 'processing',
      attempts: 2,
    }));
    expect(mocks.sendShuttleInitialNotificationEmail).toHaveBeenCalledWith(expect.objectContaining({
      label: 'shuttle_agency',
      recipientEmail: 'agency@example.com',
      bookingId: '550e8400-e29b-41d4-a716-446655440000',
      price: 150,
    }));
    expect(resultUpdate).toHaveBeenCalledWith(expect.objectContaining({
      status: 'sent',
      subject: '¿Puedes operar este shuttle?',
      provider_message_id: 'mail_2',
      last_error: null,
    }));
    expect(mocks.recordInternalNotification).toHaveBeenCalledWith(expect.objectContaining({
      requestKind: 'shuttle',
      requestId: '550e8400-e29b-41d4-a716-446655440000',
      recipientType: 'agency',
      recipientEmail: 'agency@example.com',
      deliveryStatus: 'sent',
      triggeredBy: 'notification_worker',
    }));
  });
  it('does not send if another worker already claimed the job', async () => {
    const job = { id: 'job-1', request_kind: 'shuttle', request_id: 'request-1',
      recipient_type: 'customer', recipient_email: 'test@example.com',
      template: 'booking_received_customer', status: 'failed', attempts: 1, max_attempts: 5, payload: {} };
    mocks.from.mockReturnValueOnce(createJobSelectQuery([job]))
      .mockReturnValueOnce(createClaimQuery(vi.fn(), false));

    expect(await processDueNotificationJobs()).toEqual({ processed: 0, sent: 0, failed: 0, skipped: 1 });
    expect(mocks.sendShuttleInitialNotificationEmail).not.toHaveBeenCalled();
  });

  it.each([
    { name: 'authentication rejection', error: { statusCode: 401, message: 'Invalid key' }, retry: false },
    { name: 'ambiguous response', error: new Error('Plunk send failed'), retry: false },
    { name: 'rate limiting', error: { statusCode: 429 }, retry: true },
  ])('handles $name without unsafe retries', async ({ error, retry }) => {
    const job = { id: 'job-1', request_kind: 'shuttle', request_id: 'request-1',
      recipient_type: 'customer', recipient_email: 'test@example.com',
      template: 'booking_received_customer', status: 'pending', attempts: 0, max_attempts: 5, payload: {} };
    const resultUpdate = vi.fn();
    mocks.from.mockReturnValueOnce(createJobSelectQuery([job]))
      .mockReturnValueOnce(createClaimQuery(vi.fn()))
      .mockReturnValueOnce(createSingleSelectQuery({ data: { travel_date: '2099-05-05', status: 'pending' }, error: null }))
      .mockReturnValueOnce(createUpdateQuery(resultUpdate));
    mocks.sendShuttleInitialNotificationEmail.mockResolvedValue({ success: false, error, subject: 'Booking' });

    expect(await processDueNotificationJobs()).toEqual({ processed: 1, sent: 0, failed: 1, skipped: 0 });
    expect(resultUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed' }));
    if (retry) expect(resultUpdate.mock.calls[0][0]).not.toHaveProperty('max_attempts');
    else expect(resultUpdate).toHaveBeenCalledWith(expect.objectContaining({ max_attempts: 1 }));
  });

  it('cancels expired booking notices without contacting the recipient', async () => {
    const job = { id: 'job-1', request_kind: 'shuttle', request_id: 'request-1',
      recipient_type: 'customer', recipient_email: 'test@example.com',
      template: 'booking_received_customer', status: 'failed', attempts: 1, max_attempts: 5, payload: {} };
    const cancelled = vi.fn();
    mocks.from.mockReturnValueOnce(createJobSelectQuery([job]))
      .mockReturnValueOnce(createClaimQuery(vi.fn()))
      .mockReturnValueOnce(createSingleSelectQuery({ data: { travel_date: '2000-01-01', status: 'processing' }, error: null }))
      .mockReturnValueOnce(createUpdateQuery(cancelled));

    expect(await processDueNotificationJobs()).toEqual({ processed: 1, sent: 0, failed: 0, skipped: 1 });
    expect(cancelled).toHaveBeenCalledWith(expect.objectContaining({ status: 'cancelled' }));
    expect(mocks.sendShuttleInitialNotificationEmail).not.toHaveBeenCalled();
  });

  it('does not requeue an accepted email when writing the result fails', async () => {
    const job = { id: 'job-1', request_kind: 'shuttle', request_id: 'request-1',
      recipient_type: 'customer', recipient_email: 'test@example.com',
      template: 'booking_received_customer', status: 'pending', attempts: 0, max_attempts: 5, payload: {} };
    const resultUpdate = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: { message: 'Database unavailable' } }) });
    mocks.from.mockReturnValueOnce(createJobSelectQuery([job]))
      .mockReturnValueOnce(createClaimQuery(vi.fn()))
      .mockReturnValueOnce(createSingleSelectQuery({ data: { travel_date: '2099-05-05', status: 'pending' }, error: null }))
      .mockReturnValueOnce({ update: resultUpdate });
    mocks.sendShuttleInitialNotificationEmail.mockResolvedValue({ success: true, id: 'mail-1', subject: 'Booking' });

    expect(await processDueNotificationJobs()).toEqual({ processed: 1, sent: 0, failed: 1, skipped: 0 });
    expect(mocks.from).toHaveBeenCalledTimes(4);
    expect(mocks.sendShuttleInitialNotificationEmail).toHaveBeenCalledTimes(1);
  });

});
