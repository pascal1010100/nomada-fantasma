import test from 'node:test';
import assert from 'node:assert/strict';
import { runNotificationQueue } from '../app/lib/notification-queue.ts';

const clock = () => new Date('2026-12-21T12:00:00.000Z');
const job = (id, extra = {}) => ({ id, status: 'failed', attempts: 1, max_attempts: 5, ...extra });

function memoryStore(initial) {
  const rows = structuredClone(initial);
  const store = {
    async recoverExpired(now) {
      for (const row of rows) {
        if (row.status === 'processing' && row.lockedAt && Date.parse(row.lockedAt) < Date.parse(now) - 300000) {
          row.status = 'cancelled';
          row.lockedAt = null;
        }
      }
    },
    async listDue(offset, take) {
      return structuredClone(rows.filter(row => ['pending', 'failed'].includes(row.status)).slice(offset, offset + take));
    },
    async claim(snapshot, lease) {
      const row = rows.find(row => row.id === snapshot.id);
      if (row.status !== snapshot.status || row.attempts !== snapshot.attempts) return false;
      Object.assign(row, { status: 'processing', attempts: lease.attempts, lockedAt: lease.lockedAt });
      return true;
    },
    async finish(snapshot, lease, result) {
      const row = rows.find(row => row.id === snapshot.id);
      if (row.status !== 'processing' || row.attempts !== lease.attempts || row.lockedAt !== lease.lockedAt) return false;
      Object.assign(row, { status: result.success ? 'sent' : 'failed', lockedAt: null });
      return true;
    },
  };
  return { rows, store };
}

test('retries an eligible failure and records success', async () => {
  const { rows, store } = memoryStore([job('one')]);
  const result = await runNotificationQueue(store, async () => ({ success: true }), 20, clock);
  assert.deepEqual(result, { processed: 1, sent: 1, failed: 0, skipped: 0 });
  assert.equal(rows[0].attempts, 2);
});

test('two simultaneous workers dispatch one job only once', async () => {
  const { rows, store } = memoryStore([job('one')]);
  let sends = 0;
  const dispatch = async () => { sends += 1; return { success: true }; };
  await Promise.all([runNotificationQueue(store, dispatch, 20, clock), runNotificationQueue(store, dispatch, 20, clock)]);
  assert.equal(sends, 1);
  assert.equal(rows[0].status, 'sent');
});

test('pages beyond more than one full page of exhausted jobs', async () => {
  const { store } = memoryStore([
    ...Array.from({ length: 205 }, (_, i) => job(`exhausted-${i}`, { attempts: 5 })),
    job('eligible'),
  ]);
  const sent = [];
  const result = await runNotificationQueue(store, async row => { sent.push(row.id); return { success: true }; }, 1, clock);
  assert.deepEqual(sent, ['eligible']);
  assert.equal(result.skipped, 205);
});

test('collects the batch before mutating pagination results', async () => {
  const { store } = memoryStore(Array.from({ length: 30 }, (_, i) => job(String(i))));
  const result = await runNotificationQueue(store, async () => ({ success: true }), 20, clock);
  assert.equal(result.sent, 20);
});

test('quarantines expired processing jobs without blindly resending', async () => {
  const { rows, store } = memoryStore([
    job('expired', { status: 'processing', lockedAt: '2026-12-21T11:00:00.000Z' }),
    job('active', { status: 'processing', lockedAt: '2026-12-21T11:59:00.000Z' }),
    job('normal'),
  ]);
  const sent = [];
  await runNotificationQueue(store, async row => { sent.push(row.id); return { success: true }; }, 20, clock);
  assert.deepEqual(sent, ['normal']);
  assert.equal(rows[0].status, 'cancelled');
  assert.equal(rows[1].status, 'processing');
});

test('a stale worker cannot overwrite a later lease', async () => {
  const { rows, store } = memoryStore([job('one')]);
  const result = await runNotificationQueue(store, async () => {
    rows[0].attempts += 1;
    rows[0].lockedAt = '2026-12-21T12:01:00.000Z';
    return { success: true };
  }, 20, clock);
  assert.equal(result.processed, 0);
  assert.equal(result.skipped, 1);
  assert.equal(rows[0].status, 'processing');
});

test('does not send if the database claim fails', async () => {
  const { store } = memoryStore([job('one')]);
  store.claim = async () => { throw new Error('database unavailable'); };
  let sends = 0;
  await assert.rejects(runNotificationQueue(store, async () => { sends += 1; return { success: true }; }, 20, clock), /database unavailable/);
  assert.equal(sends, 0);
});

test('leaves an uncertain finalization for reconciliation rather than retrying immediately', async () => {
  const { rows, store } = memoryStore([job('one')]);
  store.finish = async () => { throw new Error('write outcome unknown'); };
  await assert.rejects(runNotificationQueue(store, async () => ({ success: true }), 20, clock), /write outcome unknown/);
  assert.equal(rows[0].status, 'processing');
});

test('keeps a known send failure eligible for the normal retry policy', async () => {
  const { rows, store } = memoryStore([job('one')]);
  const result = await runNotificationQueue(store, async () => ({ success: false }), 20, clock);
  assert.equal(result.failed, 1);
  assert.equal(rows[0].status, 'failed');
  assert.equal(rows[0].attempts, 2);
});
