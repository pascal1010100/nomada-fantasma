import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getTranslations: vi.fn(),
  checkRateLimitShared: vi.fn(),
  getClientIP: vi.fn(),
  sendShuttleConfirmationEmails: vi.fn(),
  recordInternalNotification: vi.fn(),
  recordNotificationJobsForRecipients: vi.fn(),
  from: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: mocks.getTranslations,
}));

vi.mock('@/app/lib/rate-limit', () => ({
  checkRateLimitShared: mocks.checkRateLimitShared,
  getClientIP: mocks.getClientIP,
}));

vi.mock('@/app/lib/email', () => ({
  sendShuttleConfirmationEmails: mocks.sendShuttleConfirmationEmails,
}));

vi.mock('@/app/lib/internal-notifications', () => ({
  recordInternalNotification: mocks.recordInternalNotification,
}));

vi.mock('@/app/lib/notification-jobs', () => ({
  recordNotificationJobsForRecipients: mocks.recordNotificationJobsForRecipients,
}));

vi.mock('@/app/lib/supabase/server', () => ({
  supabaseAdmin: {
    schema: vi.fn(() => ({ from: mocks.from })),
    from: mocks.from,
  },
}));

vi.mock('@/app/lib/logger', () => ({
  default: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
  },
}));

const { POST } = await import('./route');
const { shuttleReleaseIds } = await import('@/app/[locale]/shuttles/lib/catalog-activation');

const validBody = {
  customerName: 'E2E Shuttle Unit',
  customerEmail: 'shuttle-unit@example.com',
  customerWhatsapp: '50255550000',
  routeOrigin: 'San Pedro La Laguna',
  routeDestination: 'Antigua Guatemala',
  date: '2099-05-03',
  time: '5:00 AM → 8:30 AM',
  passengers: 2,
  pickupLocation: 'Hotel Unit Test San Pedro',
  type: 'shared',
};

function createRequest(body: unknown): Request {
  return new Request('http://localhost/api/shuttles/reserve', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'accept-language': 'es',
      'x-forwarded-for': '203.0.113.10',
    },
    body: JSON.stringify(body),
  });
}

function createSelectQuery(result: unknown) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    contains: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
}

function createInsertQuery(result: unknown, insertSpy = vi.fn()) {
  return {
    insert: insertSpy.mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue(result),
      }),
    }),
  };
}

function createUpdateQuery(result: unknown, updateSpy = vi.fn()) {
  return {
    update: updateSpy.mockReturnValue({
      eq: vi.fn().mockResolvedValue(result),
    }),
  };
}

describe('POST /api/shuttles/reserve', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('SHUTTLE_CATALOG_QA_READ_ONLY', 'false');
    vi.stubEnv('SHUTTLE_FINAL_PRICE_CATALOG', JSON.stringify({
      'san-pedro-chichi-market': 245,
      'san-pedro-guatemala': 350,
      'san-pedro-flores': 700,
      'new-catalog-route': 435,
    }));

    mocks.getTranslations.mockResolvedValue((key: string) => key);
    mocks.getClientIP.mockReturnValue('203.0.113.10');
    mocks.checkRateLimitShared.mockResolvedValue({
      allowed: true,
      remaining: 4,
      resetAt: Date.now() + 60_000,
    });
    mocks.sendShuttleConfirmationEmails.mockResolvedValue({
      success: true,
      recipients: [
        { label: 'shuttle_customer', to: 'shuttle-unit@example.com', subject: 'Customer', success: true, id: 'mail_1' },
        { label: 'shuttle_admin', to: 'ops@example.com', subject: 'Admin', success: true, id: 'mail_2' },
        { label: 'shuttle_agency', to: 'agency@example.com', subject: 'Agency', success: true, id: 'mail_3' },
      ],
    });
    mocks.recordInternalNotification.mockResolvedValue({ error: null });
    mocks.recordNotificationJobsForRecipients.mockResolvedValue(undefined);
  });

  afterEach(() => vi.unstubAllEnvs());

  it('blocks read-only catalog preview POST before rate limiting, DB or email',async()=>{
    vi.stubEnv('SHUTTLE_CATALOG_QA_READ_ONLY','true');
    expect((await POST(createRequest(validBody))).status).toBe(403);
    expect(mocks.checkRateLimitShared).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.sendShuttleConfirmationEmails).not.toHaveBeenCalled();
  });

  it.each([
    ['san-pedro-antigua', 200, false],
    ['san-pedro-chichi-market', 245, true],
    ['san-pedro-guatemala', 350, true],
    ['san-pedro-flores', 700, true],
    ['new-catalog-route', 435, true],
  ] as const)('persists route metadata and final-price policy for %s at %s (%s)', async (routeId, price, finalPrice) => {
    const insertSpy = vi.fn();
    const updateSpy = vi.fn();
    const routeQuery = createSelectQuery({
      data: {
        id: routeId,
        agency_id: null,
        price,
        schedule: ['5:00 AM → 8:30 AM', '7:00 AM → 10:30 AM'],
      },
      error: null,
    });
    const insertQuery = createInsertQuery({
      data: {
        id: 'booking-1',
        created_at: '2099-05-01T00:00:00Z',
        email_attempts: 0,
      },
      error: null,
    }, insertSpy);
    const updateQuery = createUpdateQuery({ error: null }, updateSpy);

    mocks.from.mockImplementation((table: string) => {
      if (table === 'shuttle_routes') return routeQuery;
      if (table === 'shuttle_bookings') {
        return insertSpy.mock.calls.length === 0 ? insertQuery : updateQuery;
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const response = await POST(createRequest({ ...validBody, routeId, displayedUnitPrice: price }));
    const json = await response.json();

    expect(routeQuery.eq).toHaveBeenCalledWith('id', routeId);
    expect(response.status).toBe(200);
    expect(json).toMatchObject({
      success: true,
      bookingId: 'booking-1',
      email: {
        sent: true,
        status: 'sent',
      },
    });
    expect(insertSpy).toHaveBeenCalledWith(expect.objectContaining({
      route_id: routeId,
      price,
      customer_locale: 'es',
      admin_notes: expect.stringContaining(`[[meta:price=${price.toFixed(2)}]]`),
    }));
    expect(insertSpy.mock.calls[0][0].admin_notes.includes('[[meta:shuttle_price_policy=final_v1]]')).toBe(finalPrice);
    expect(mocks.sendShuttleConfirmationEmails).toHaveBeenCalledWith(expect.objectContaining({
      bookingId: 'booking-1',
      price,
    }));
    expect(mocks.recordInternalNotification).toHaveBeenCalledTimes(3);
    expect(mocks.recordNotificationJobsForRecipients).toHaveBeenCalledWith(expect.objectContaining({
      requestKind: 'shuttle',
      requestId: 'booking-1',
      recipients: expect.arrayContaining([
        expect.objectContaining({ label: 'shuttle_customer', to: 'shuttle-unit@example.com' }),
      ]),
      triggeredBy: 'system',
      payload: expect.objectContaining({
        locale: 'es',
        route_id: routeId,
      }),
    }));
    expect(updateSpy).toHaveBeenCalledWith(expect.objectContaining({
      email_delivery_status: 'sent',
      email_attempts: 1,
      email_last_error: null,
    }));
  });

  it.each(['san-pedro-paredon','san-pedro-lanquin-stopover'])('rejects a held legacy route %s before insert or email',async(routeId)=>{
    vi.stubEnv('SHUTTLE_FINAL_PRICE_CATALOG',JSON.stringify(Object.fromEntries(shuttleReleaseIds.map(id=>[id,123]))));
    mocks.from.mockImplementation((table:string)=>{
      if(table==='shuttle_routes') return createSelectQuery({data:{id:routeId,agency_id:null,price:123,schedule:[validBody.time]},error:null});
      throw new Error('Unexpected table '+table);
    });
    const response=await POST(createRequest({...validBody,routeId,displayedUnitPrice:123}));
    expect(response.status).toBe(400);
    expect(mocks.sendShuttleConfirmationEmails).not.toHaveBeenCalled();
  });

  it('rejects a stale displayed price before inserting or emailing', async () => {
    const routeQuery = createSelectQuery({
      data: { id: 'new-catalog-route', agency_id: null, price: 435, schedule: [validBody.time] },
      error: null,
    });
    mocks.from.mockImplementation((table: string) => {
      if (table === 'shuttle_routes') return routeQuery;
      throw new Error(`Unexpected table ${table}`);
    });
    const response = await POST(createRequest({ ...validBody, routeId: 'new-catalog-route', displayedUnitPrice: 400 }));
    expect(response.status).toBe(409);
    expect(mocks.sendShuttleConfirmationEmails).not.toHaveBeenCalled();
  });

  it('rejects unsynchronized configured prices instead of applying a legacy surcharge', async () => {
    const routeQuery = createSelectQuery({
      data: { id: 'new-catalog-route', agency_id: null, price: 400, schedule: [validBody.time] },
      error: null,
    });
    mocks.from.mockImplementation((table: string) => {
      if (table === 'shuttle_routes') return routeQuery;
      throw new Error(`Unexpected table ${table}`);
    });
    const response = await POST(createRequest({ ...validBody, routeId: 'new-catalog-route', displayedUnitPrice: 400 }));
    expect(response.status).toBe(409);
    expect(mocks.sendShuttleConfirmationEmails).not.toHaveBeenCalled();
  });

  it('rejects an unavailable shared route before inserting', async () => {
    mocks.from.mockImplementation((table: string) => {
      if (table === 'shuttle_routes') return createSelectQuery({ data: null, error: null });
      throw new Error(`Unexpected table ${table}`);
    });

    const response = await POST(createRequest(validBody));
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Esta ruta de shuttle no está disponible.');
    expect(mocks.sendShuttleConfirmationEmails).not.toHaveBeenCalled();
  });

  it('returns rate-limit headers when blocked', async () => {
    mocks.checkRateLimitShared.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetAt: Date.now() + 600_000,
      retryAfter: 600,
    });

    const response = await POST(createRequest(validBody));
    const json = await response.json();

    expect(response.status).toBe(429);
    expect(json).toMatchObject({
      error: 'rateLimitExceeded',
      retryAfter: 600,
    });
    expect(response.headers.get('Retry-After')).toBe('600');
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it.each(['provider throws', 'notification trace throws'])('keeps a saved shuttle successful when %s', async (failure) => {
    const insertSpy = vi.fn();
    const updateSpy = vi.fn();
    const routeId = 'new-catalog-route';
    const routeQuery = createSelectQuery({ data: { id: routeId, agency_id: null, price: 435, schedule: [validBody.time] }, error: null });
    const insertQuery = createInsertQuery({ data: { id:'booking-1', created_at:'2099-05-01T00:00:00Z', email_attempts:0 }, error:null }, insertSpy);
    const updateQuery = createUpdateQuery({ error:null }, updateSpy);
    mocks.from.mockImplementation((table: string) => {
      if (table === 'shuttle_routes') return routeQuery;
      if (table === 'shuttle_bookings') return insertSpy.mock.calls.length === 0 ? insertQuery : updateQuery;
      throw new Error('Unexpected table ' + table);
    });
    if (failure === 'provider throws') mocks.sendShuttleConfirmationEmails.mockRejectedValueOnce(new Error('simulated outage'));
    else mocks.recordNotificationJobsForRecipients.mockRejectedValueOnce(new Error('simulated trace outage'));
    const response = await POST(createRequest({...validBody, routeId, displayedUnitPrice:435}));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({success:true,bookingId:'booking-1',email:{sent:failure !== 'provider throws'}});
    expect(insertSpy).toHaveBeenCalledTimes(1);
    expect(updateSpy).toHaveBeenCalledWith(expect.objectContaining({email_delivery_status:failure === 'provider throws' ? 'failed':'sent'}));
    expect(mocks.sendShuttleConfirmationEmails).toHaveBeenCalledTimes(1);
  });

});
