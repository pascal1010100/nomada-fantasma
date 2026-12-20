import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
    eq: vi.fn().mockReturnThis(),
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

function createUpdateQuery(updateSpy: ReturnType<typeof vi.fn>, row: { id: string } | null = { id: 'job-1' }) {
  const chain = {
    eq: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: row, error: null }),
  };
  return { update: updateSpy.mockReturnValue(chain), chain };
}

describe('processDueNotificationJobs', () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTranslations.mockResolvedValue((key: string) => key);
    mocks.recordInternalNotification.mockResolvedValue(undefined);
  });

  it('atomically claims a pending shuttle job and marks it sent', async () => {
    const processingUpdate = vi.fn();
    const resultUpdate = vi.fn();
    const jobs = [{
      id: 'job-1',
      request_kind: 'shuttle',
      request_id: '550e8400-e29b-41d4-a716-446655440000',
      recipient_type: 'agency',
      recipient_email: 'agency@example.com',
      template: 'booking_received_ops',
      status: 'pending',
      attempts: 0,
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

    const selectQuery = createJobSelectQuery(jobs);
    const claimQuery = createUpdateQuery(processingUpdate);
    const terminalQuery = createUpdateQuery(resultUpdate);
    let notificationJobCalls = 0;
    mocks.from.mockImplementation((table: string) => {
      if (table === 'notification_jobs') {
        notificationJobCalls += 1;
        if (notificationJobCalls === 1) return selectQuery;
        if (notificationJobCalls === 2) return claimQuery;
        return terminalQuery;
      }
      if (table === 'shuttle_bookings') {
        return createSingleSelectQuery({
          data: {
            id: '550e8400-e29b-41d4-a716-446655440000',
            status: 'pending',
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
      attempts: 1,
    }));
    expect(selectQuery.eq).toHaveBeenCalledWith('status', 'pending');
    expect(claimQuery.chain.eq).toHaveBeenCalledWith('status', 'pending');
    expect(claimQuery.chain.eq).toHaveBeenCalledWith('attempts', 0);
    expect(terminalQuery.chain.eq).toHaveBeenCalledWith('status', 'processing');
    expect(terminalQuery.chain.eq).toHaveBeenCalledWith('attempts', 1);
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
  it('filters only pending jobs instead of automatically retrying historical failures', async () => {
    const query = createJobSelectQuery([]);
    mocks.from.mockReturnValue(query);
    expect(await processDueNotificationJobs(5)).toEqual({ processed: 0, sent: 0, failed: 0, skipped: 0 });
    expect(query.eq).toHaveBeenCalledWith('status', 'pending');
    expect(mocks.sendShuttleInitialNotificationEmail).not.toHaveBeenCalled();
    expect(mocks.sendTourInitialNotificationEmail).not.toHaveBeenCalled();
  });

  it('does not dispatch or overwrite when another worker has claimed the row', async () => {
    const query = createJobSelectQuery([{
      id: 'job-1', request_kind: 'shuttle', request_id: 'booking-1',
      recipient_type: 'customer', recipient_email: 'customer@example.com',
      template: 'booking_received_customer', status: 'pending', attempts: 0, max_attempts: 5, payload: {},
    }]);
    const claimQuery = createUpdateQuery(vi.fn(), null);
    mocks.from.mockReturnValueOnce(query).mockReturnValueOnce(claimQuery);
    expect(await processDueNotificationJobs(5)).toEqual({ processed: 0, sent: 0, failed: 0, skipped: 1 });
    expect(claimQuery.chain.eq).toHaveBeenCalledWith('status', 'pending');
    expect(claimQuery.chain.eq).toHaveBeenCalledWith('attempts', 0);
    expect(mocks.sendShuttleInitialNotificationEmail).not.toHaveBeenCalled();
    expect(mocks.recordInternalNotification).not.toHaveBeenCalled();
    expect(mocks.from).toHaveBeenCalledTimes(2);
  });
  it.each([
    { previousAttempts: 1, retryable: true, expectedStatus: 'pending' },
    { previousAttempts: 2, retryable: true, expectedStatus: 'failed' },
    { previousAttempts: 1, retryable: undefined, expectedStatus: 'failed' },
  ])('handles current admin failures: $expectedStatus after $previousAttempts past attempts', async ({ previousAttempts, retryable, expectedStatus }) => {
    vi.stubEnv('ADMIN_EMAIL', 'admin@example.com');
    const jobs = [{
      id: 'job-1', request_kind: 'shuttle', request_id: 'booking-1',
      recipient_type: 'admin', recipient_email: 'admin@example.com',
      template: 'booking_received_ops', status: 'pending', attempts: previousAttempts,
      max_attempts: 3, payload: {},
    }];
    const update = vi.fn();
    mocks.from
      .mockReturnValueOnce(createJobSelectQuery(jobs))
      .mockReturnValueOnce(createUpdateQuery(vi.fn()))
      .mockReturnValueOnce(createSingleSelectQuery({
        data: { status: 'pending', travel_date: '2099-05-05', customer_email: 'customer@example.com' },
        error: null,
      }))
      .mockReturnValueOnce(createUpdateQuery(update));
    mocks.sendShuttleInitialNotificationEmail.mockResolvedValue({
      label: 'shuttle_admin', to: 'admin@example.com', subject: 'Nueva reserva',
      success: false, retryable, error: retryable ? { name: 'rate_limit_exceeded' } : new Error('Unknown timeout'),
    });
    expect(await processDueNotificationJobs(5)).toEqual({ processed: 1, sent: 0, failed: 1, skipped: 0 });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      status: expectedStatus, locked_at: null, scheduled_at: expect.any(String), last_error: expect.any(String),
    }));
    expect(mocks.recordInternalNotification).toHaveBeenCalledWith(expect.objectContaining({ deliveryStatus: 'failed' }));
  });

  it('does not send a pending admin alert to an obsolete configured address', async () => {
    vi.stubEnv('ADMIN_EMAIL', 'current@example.com');
    const jobs = [{
      id: 'job-1', request_kind: 'shuttle', request_id: 'booking-1',
      recipient_type: 'admin', recipient_email: 'obsolete@example.com',
      template: 'booking_received_ops', status: 'pending', attempts: 1,
      max_attempts: 3, payload: {},
    }];
    const update = vi.fn();
    mocks.from.mockReturnValueOnce(createJobSelectQuery(jobs))
      .mockReturnValueOnce(createUpdateQuery(vi.fn()))
      .mockReturnValueOnce(createUpdateQuery(update));
    expect(await processDueNotificationJobs(5)).toEqual({ processed: 1, sent: 0, failed: 1, skipped: 0 });
    expect(mocks.sendShuttleInitialNotificationEmail).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      status: 'failed', last_error: expect.stringContaining('configured address'),
    }));
  });

});
