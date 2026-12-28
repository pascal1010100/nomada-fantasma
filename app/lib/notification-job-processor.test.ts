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

function createUpdateQuery(updateSpy: ReturnType<typeof vi.fn>, data: unknown = { id: 'job-1' }, error: unknown = null) {
  const result = { data, error };
  const query = {
    eq: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
    // Non-returning Supabase updates resolve the chain itself.
    then: (resolve: (value: typeof result) => void) => Promise.resolve(result).then(resolve),
  };
  return { update: updateSpy.mockReturnValue(query) };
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
      last_error: '{"statusCode":429,"message":"rate limited"}',
      provider_message_id: null,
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
        if (notificationJobCalls === 2) return createUpdateQuery(processingUpdate);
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
  const baseJob = {
    id: 'job-1', request_kind: 'shuttle', request_id: 'booking-1',
    recipient_type: 'customer', recipient_email: 'customer@example.com',
    template: 'booking_received_customer', status: 'pending', attempts: 0,
    max_attempts: 5, payload: {}, last_error: null, provider_message_id: null,
  };

  function setupWorker(job: Record<string, unknown>, booking: Record<string, unknown>, claimData: unknown = { id: 'job-1' }, persistError: unknown = null) {
    const claimSpy = vi.fn();
    const resultSpy = vi.fn();
    let calls = 0;
    mocks.from.mockImplementation((table: string) => {
      if (table === 'notification_jobs') {
        calls += 1;
        if (calls === 1) return createJobSelectQuery([job]);
        if (calls === 2) return createUpdateQuery(claimSpy, claimData);
        return createUpdateQuery(resultSpy, persistError ? null : { id: 'job-1' }, persistError);
      }
      if (table === 'shuttle_bookings') return createSingleSelectQuery({ data: booking, error: null });
      throw new Error(`Unexpected table ${table}`);
    });
    return { claimSpy, resultSpy };
  }

  it('does not send when another worker won the claim', async () => {
    const { resultSpy } = setupWorker(baseJob, {}, null);
    expect(await processDueNotificationJobs(5)).toMatchObject({ sent: 0, skipped: 1 });
    expect(mocks.sendShuttleInitialNotificationEmail).not.toHaveBeenCalled();
    expect(resultSpy).not.toHaveBeenCalled();
  });

  it.each([
    { travel_date: '2000-01-01', status: 'processing' },
    { travel_date: '2099-01-01', status: 'confirmed' },
  ])('cancels obsolete initial notices without sending ($status $travel_date)', async (booking) => {
    const { resultSpy } = setupWorker(baseJob, booking);
    expect(await processDueNotificationJobs(5)).toMatchObject({ sent: 0, skipped: 1 });
    expect(mocks.sendShuttleInitialNotificationEmail).not.toHaveBeenCalled();
    expect(resultSpy).toHaveBeenCalledWith(expect.objectContaining({ status: 'cancelled' }));
  });

  it.each([
    '{"statusCode":401}', '{"statusCode":403}', 'Plunk send failed',
  ])('blocks authentication failures and ambiguous prior outcomes without resending (%s)', async (last_error) => {
    const { resultSpy } = setupWorker({ ...baseJob, status: 'failed', attempts: 1, last_error }, {});
    expect(await processDueNotificationJobs(5)).toMatchObject({ sent: 0, failed: 1 });
    expect(mocks.sendShuttleInitialNotificationEmail).not.toHaveBeenCalled();
    expect(resultSpy).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed', max_attempts: 2 }));
  });

  it('does not requeue a provider-accepted message when database persistence fails', async () => {
    const { resultSpy } = setupWorker(baseJob, { travel_date: '2099-01-01', status: 'pending' }, { id: 'job-1' }, new Error('Database unavailable'));
    mocks.sendShuttleInitialNotificationEmail.mockResolvedValue({ success: true, id: 'mail-1', subject: 'Booking received' });
    expect(await processDueNotificationJobs(5)).toMatchObject({ sent: 0, failed: 1 });
    expect(mocks.sendShuttleInitialNotificationEmail).toHaveBeenCalledTimes(1);
    expect(resultSpy).toHaveBeenCalledTimes(1);
    expect(resultSpy).toHaveBeenCalledWith(expect.objectContaining({ status: 'sent', provider_message_id: 'mail-1' }));
    expect(mocks.recordInternalNotification).not.toHaveBeenCalled();
  });

  it('records a new auth rejection as failed and stops automatic retries', async () => {
    const { resultSpy } = setupWorker(baseJob, { travel_date: '2099-01-01', status: 'pending' });
    mocks.sendShuttleInitialNotificationEmail.mockResolvedValue({ success: false, subject: 'Booking received', error: { statusCode: 401 } });
    expect(await processDueNotificationJobs(5)).toMatchObject({ sent: 0, failed: 1 });
    expect(resultSpy).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed', max_attempts: 1 }));
  });

});
