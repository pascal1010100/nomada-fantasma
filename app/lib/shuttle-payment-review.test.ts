import { describe, expect, it, vi } from 'vitest';
import type { Database } from '@/types/database.types';

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/app/lib/supabase/server', () => ({ supabaseAdmin: { from: mocks.from } }));

import { getShuttleReviewQuote } from './shuttle-payment-review';

type Shuttle = Database['public']['Tables']['shuttle_bookings']['Row'];
const base = { passengers: 2, type: 'shared' } as Shuttle;

describe('shuttle reservation price snapshot', () => {
  it('does not infer an original price from the current catalog', async () => {
    expect(await getShuttleReviewQuote({ ...base, price: null, admin_notes: null })).toBeNull();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('preserves historical and final price snapshots independently of catalog edits', async () => {
    expect(await getShuttleReviewQuote({ ...base, price: 425, admin_notes: null })).toEqual({base: 850, fee: 102, total: 952});
    expect(await getShuttleReviewQuote({ ...base, price: 435, admin_notes: '[[meta:price=435.00]]\n[[meta:shuttle_price_policy=final_v1]]' })).toEqual({base: 870, fee: 0, total: 870});
    expect(await getShuttleReviewQuote({ ...base, price: null, admin_notes: '[[meta:price=435.00]]\n[[meta:shuttle_price_policy=final_v1]]' })).toEqual({base: 870, fee: 0, total: 870});
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
