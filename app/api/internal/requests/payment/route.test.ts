import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAuthorizedAdminContext: vi.fn(),
  from: vi.fn(),
}));

vi.mock('@/app/lib/admin-auth', () => ({
  getAuthorizedAdminContext: mocks.getAuthorizedAdminContext,
}));

vi.mock('@/app/lib/supabase/server', () => ({
  supabaseAdmin: {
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

const { PATCH } = await import('./route');

function createRequest(body: unknown): Request {
  return new Request('http://localhost/api/internal/requests/payment', {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      'x-admin-actor': 'Recepcion Unit',
    },
    body: JSON.stringify(body),
  });
}

function createSelectThenUpdateQuery(rowResult: unknown, updateResult: unknown, updateSpy = vi.fn()) {
  return {
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ single: vi.fn().mockResolvedValue(rowResult) }),
    }),
    update: updateSpy.mockReturnValue({
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue(updateResult),
      }),
    }),
    updateSpy,
  };
}

describe('PATCH /api/internal/requests/payment', () => {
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
  });

  it('rejects unauthenticated payment updates', async () => {
    mocks.getAuthorizedAdminContext.mockResolvedValue(null);

    const response = await PATCH(createRequest({
      kind: 'tour',
      id: 'reservation-1',
      paymentStatus: 'paid',
    }));

    expect(response.status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('marks a tour reservation as paid with its stored total', async () => {
    const updateSpy = vi.fn();
    const query = createSelectThenUpdateQuery(
      {
        data: {
          id: 'reservation-1',
          admin_notes: null,
          payment_amount: null,
          payment_confirmed_at: null,
          total_price: 700,
        },
        error: null,
      },
      {
        data: {
          id: 'reservation-1',
          payment_status: 'paid',
          payment_amount: 700,
        },
        error: null,
      },
      updateSpy
    );

    mocks.from.mockImplementation((table: string) => {
      if (table === 'reservations') return query;
      throw new Error(`Unexpected table ${table}`);
    });

    const response = await PATCH(createRequest({
      kind: 'tour',
      id: 'reservation-1',
      paymentStatus: 'paid',
      paymentMethod: 'bank_transfer',
    }));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toMatchObject({ success: true });
    expect(updateSpy).toHaveBeenCalledWith(expect.objectContaining({
      payment_status: 'paid',
      payment_method: 'bank_transfer',
      payment_amount: 700,
      payment_confirmed_at: expect.any(String),
      admin_notes: expect.stringContaining('payment:paid method:bank_transfer amount:700'),
    }));
  });

  it('requires an explicit verified shuttle payment matching the stored due amount', async () => {
    const updateSpy = vi.fn();
    const query = createSelectThenUpdateQuery(
      {
        data: {
          id: 'shuttle-1',
          admin_notes: null,
          payment_amount: 448,
          payment_status: 'payment_requested',
          status: 'processing',
          payment_updated_at: null,
          payment_receipt_reference: null,
          payment_method: 'card',
          payment_confirmed_at: null,
          price: 200,
          passengers: 2,
          type: 'shared',
        },
        error: null,
      },
      {
        data: {
          id: 'shuttle-1',
          payment_status: 'paid',
          payment_amount: 448,
        },
        error: null,
      },
      updateSpy
    );

    mocks.from.mockImplementation((table: string) => {
      if (table === 'shuttle_bookings') return query;
      throw new Error(`Unexpected table ${table}`);
    });

    const body = { kind: 'shuttle', id: 'shuttle-1', paymentStatus: 'paid', paymentMethod: 'card', verifiedGuateRaw: true, receiptReference: '#RECEIPT-448' };
    expect((await PATCH(createRequest(body))).status).toBe(409);
    expect((await PATCH(createRequest({ ...body, paymentAmount: 400 }))).status).toBe(409);
    expect(updateSpy).not.toHaveBeenCalled();
    const response = await PATCH(createRequest({ ...body, paymentAmount: 448 }));

    expect(response.status).toBe(200);
    expect(updateSpy).toHaveBeenCalledWith(expect.objectContaining({
      payment_status: 'paid',
      payment_amount: 448,
      payment_receipt_reference: 'RECEIPT-448',
      payment_confirmed_at: expect.any(String),
    }));
  });
  const externalRow = {
    id: 'shuttle-legacy', status: 'pending', price: 425, passengers: 2, type: 'shared',
    payment_status: 'unpaid', payment_method: null, payment_amount: null,
    payment_updated_at: null, payment_confirmed_at: null, payment_receipt_reference: null, admin_notes: null,
  };
  const externalBody = {
    kind: 'shuttle', id: 'shuttle-legacy', paymentStatus: 'paid', paymentMethod: 'card',
    paymentAmount: 952, verifiedGuateRaw: true, receiptReference: '#QA-RCPT-01',
  };

  it('reconciles an external legacy payment at original frozen quote without a checkout or status change', async () => {
    const query = createSelectThenUpdateQuery({data: externalRow, error: null}, {data: {id: externalRow.id}, error: null});
    mocks.from.mockReturnValue(query);
    const response = await PATCH(createRequest(externalBody));
    expect(response.status).toBe(200);
    const update = query.updateSpy.mock.calls[0][0];
    expect(update).toMatchObject({ payment_status: 'paid', payment_amount: 952, payment_receipt_reference: 'QA-RCPT-01' });
    expect(update).not.toHaveProperty('status');
    expect(update).not.toHaveProperty('price');
    const guarded = query.updateSpy.mock.results[0].value;
    expect(guarded.eq).toHaveBeenCalledWith('payment_status', 'unpaid');
    expect(guarded.eq).toHaveBeenCalledWith('status', 'pending');
    expect(guarded.is).toHaveBeenCalledWith('payment_receipt_reference', null);
    expect(guarded.is).toHaveBeenCalledWith('admin_notes', null);
  });

  it('requires the verified receipt and exact total, cannot overwrite paid history', async () => {
    const query = createSelectThenUpdateQuery({ data: externalRow, error: null }, { data: null, error: null });
    mocks.from.mockReturnValue(query);
    for (const body of [
      { ...externalBody, paymentAmount: 1090 },
      { ...externalBody, paymentAmount: 952.001 },
      { ...externalBody, receiptReference: '' },
      { ...externalBody, verifiedGuateRaw: false },
    ]) expect((await PATCH(createRequest(body))).status).toBe(409);
    expect(query.updateSpy).not.toHaveBeenCalled();
    mocks.from.mockReturnValue(createSelectThenUpdateQuery({ data: { ...externalRow, payment_status: 'paid' }, error: null }, { data: null, error: null }));
    expect((await PATCH(createRequest(externalBody))).status).toBe(409);
  });

  it('returns conflict instead of misleading success for duplicate receipt and concurrent change', async () => {
    const duplicate = createSelectThenUpdateQuery({data: externalRow,error:null},{data:null,error:{code:'23505'}});
    mocks.from.mockReturnValue(duplicate);
    expect((await PATCH(createRequest(externalBody))).status).toBe(409);
    const changed = createSelectThenUpdateQuery({data: externalRow,error:null},{data:null,error:null});
    mocks.from.mockReturnValue(changed);
    expect((await PATCH(createRequest(externalBody))).status).toBe(409);
  });

  it('never writes a payment from a deployed preview', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview');
    try {
      expect((await PATCH(createRequest(externalBody))).status).toBe(403);
      expect(mocks.from).not.toHaveBeenCalled();
    } finally { vi.unstubAllEnvs(); }
  });

});
