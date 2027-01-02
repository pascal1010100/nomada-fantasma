import { afterEach, describe, expect, it, vi } from 'vitest';

describe('tour initial delivery evidence without a mail provider', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); });

  it.each(['tour', 'guide'] as const)('returns each intended %s recipient even when Plunk is unavailable', async (kind) => {
    vi.resetModules();
    vi.stubEnv('PLUNK_SECRET_KEY', '');
    vi.stubEnv('ADMIN_EMAIL', 'ops@example.com');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { sendTourConfirmationEmails } = await import('./email');
    const data = { requestKind:kind, to:'traveler@example.com', agencyEmail:'provider@example.com', reservationId:'fixture-1', customerName:'Fixture', tourName:'Fixture activity', date:'2099-01-01', guests:2, totalPrice:300, t:(key:string)=>key };
    const result = await sendTourConfirmationEmails(data);
    expect(result.success).toBe(false);
    expect(result.recipients).toMatchObject([
      {label:kind+'_customer',to:'traveler@example.com',success:false},
      {label:kind+'_admin',to:'ops@example.com',success:false},
      {label:kind+'_agency',to:'provider@example.com',success:false},
    ]);
    const withoutAgency = await sendTourConfirmationEmails({...data,agencyEmail:null});
    expect(withoutAgency.recipients).toHaveLength(2);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
