import { describe, expect, it } from 'vitest';
import { initialNoticeIssues, noticeIssueLabel } from './initial-notice-review';

const customer = { recipient_type: 'customer' as const, recipient_email: 'traveler@example.com', template: 'booking_received_customer' };
const admin = { recipient_type: 'admin' as const, recipient_email: 'ops@example.com', template: 'booking_received_ops' };
const second = { ...admin, recipient_email: 'ops2@example.com' };
const trace = (row: typeof customer | typeof admin, delivery_status: 'sent' | 'failed') => ({ ...row, delivery_status });
const job = (row: typeof customer | typeof admin, status: 'sent' | 'failed' | 'pending' | 'processing' | 'cancelled') => ({ ...row, status });

describe('initial reservation email evidence', () => {
  it('flags a saved reservation when no recipient or retry job was recorded', () => {
    expect(initialNoticeIssues({ emailStatus:'failed', notifications:[], notificationJobs:[] }))
      .toEqual([{role:'customer',state:'missing'},{role:'operations',state:'missing'}]);
  });
  it('detects missing operations even when the customer email was accepted', () => {
    expect(initialNoticeIssues({ emailStatus:'sent', notifications:[trace(customer,'sent')], notificationJobs:[] }))
      .toEqual([{role:'operations',state:'missing'}]);
  });
  it('does not confuse accepted email with delivery', () => {
    expect(initialNoticeIssues({ emailStatus:'sent', notifications:[trace(customer,'sent'),trace(admin,'sent')], notificationJobs:[] })).toEqual([]);
  });
  it('distinguishes a failed customer from pending operations', () => {
    expect(initialNoticeIssues({ emailStatus:'failed', notifications:[], notificationJobs:[job(customer,'failed'),job(admin,'pending')] }))
      .toEqual([{role:'customer',state:'failed'},{role:'operations',state:'pending'}]);
  });
  it('deduplicates historical failures for a successful retry but not other recipients', () => {
    expect(initialNoticeIssues({emailStatus:'failed', notifications:[trace(customer,'sent'),trace(admin,'failed')], notificationJobs:[job(admin,'sent'),job(second,'failed')]}))
      .toEqual([{role:'operations',state:'failed'}]);
  });
  it('ignores final confirmation as evidence of the initial notice', () => {
    expect(initialNoticeIssues({emailStatus:'sent', notifications:[trace({...customer,template:'booking_confirmed'},'sent'),trace(admin,'sent')],notificationJobs:[]}))
      .toEqual([{role:'customer',state:'missing'}]);
  });
  it('distinguishes a deliberate no-email state from an error', () => {
    const issues=initialNoticeIssues({emailStatus:'not_requested',notifications:[],notificationJobs:[]});
    expect(issues).toEqual([{role:'customer',state:'not_requested'},{role:'operations',state:'not_requested'}]);
    expect(noticeIssueLabel(issues[0])).toBe('Viajero: aviso no solicitado');
  });
  it('historical agency notices are operations evidence', () => {
    expect(initialNoticeIssues({emailStatus:'sent',notifications:[trace(customer,'sent'),{...admin,recipient_type:'agency',delivery_status:'sent'}],notificationJobs:[]}))
      .toEqual([]);
  });
});
