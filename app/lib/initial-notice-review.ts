/** Evidence for initial emails only. A saved request and an accepted email
 * are different; absence of a record cannot prove the provider failed. */
type NoticeRole = 'customer' | 'operations';
type NoticeState = 'missing' | 'failed' | 'pending' | 'not_requested';
type NoticeStatus = 'sent' | 'failed' | 'pending' | 'processing' | 'cancelled';
type NoticeRecord = { recipient_type: 'customer' | 'admin' | 'agency'; recipient_email: string; template: string };
export type NoticeIssue = { role: NoticeRole; state: NoticeState };
type NoticeInput = {
  emailStatus: string | null;
  notifications: Array<NoticeRecord & { delivery_status: 'sent' | 'failed' }>;
  notificationJobs: Array<NoticeRecord & { status: NoticeStatus }>;
};

export function initialNoticeIssues(item: NoticeInput): NoticeIssue[] {
  const byRole: Record<NoticeRole, Map<string, Set<NoticeStatus>>> = {
    customer: new Map(), operations: new Map(),
  };
  const add = (row: NoticeRecord, status: NoticeStatus) => {
    const role: NoticeRole = row.recipient_type === 'customer' ? 'customer' : 'operations';
    const expectedTemplate = role === 'customer' ? 'booking_received_customer' : 'booking_received_ops';
    if (row.template !== expectedTemplate) return;
    const email = row.recipient_email.trim().toLowerCase();
    if (!email) return;
    const statuses = byRole[role].get(email) ?? new Set<NoticeStatus>();
    statuses.add(status);
    byRole[role].set(email, statuses);
  };
  for (const row of item.notifications) add(row, row.delivery_status);
  for (const row of item.notificationJobs) add(row, row.status);

  const issues: NoticeIssue[] = [];
  for (const role of ['customer', 'operations'] as const) {
    const recipients = [...byRole[role].values()];
    if (recipients.length === 0) {
      issues.push({ role, state: item.emailStatus === 'not_requested' ? 'not_requested' : 'missing' });
      continue;
    }
    // One issue per request/role. A successful retry supplies evidence for
    // the same recipient; it does not cover a different recipient.
    const unresolved = recipients.filter(statuses => !statuses.has('sent'));
    if (!unresolved.length) continue;
    if (unresolved.some(statuses => statuses.has('failed'))) issues.push({ role, state: 'failed' });
    else if (unresolved.some(statuses => statuses.has('pending') || statuses.has('processing'))) issues.push({ role, state: 'pending' });
    else issues.push({ role, state: 'missing' });
  }
  return issues;
}

export function noticeIssueLabel(issue: NoticeIssue): string {
  const role = issue.role === 'customer' ? 'Viajero' : 'Operaciones';
  const state = { missing: 'sin registro visible', failed: 'fallo registrado', pending: 'envío pendiente', not_requested: 'aviso no solicitado' }[issue.state];
  return role + ': ' + state;
}
