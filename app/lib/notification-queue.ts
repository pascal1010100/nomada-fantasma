// Transport-independent worker policy. Database adapters must implement claim
// and finish as conditional writes, not a read followed by an unconditional write.
export type QueueJob = {
  id: string;
  status: 'pending' | 'processing' | 'sent' | 'failed' | 'cancelled';
  attempts: number;
  max_attempts: number;
};

export type QueueLease = { attempts: number; lockedAt: string };
export type QueueSummary = { processed: number; sent: number; failed: number; skipped: number };

export interface QueueStore<Job extends QueueJob, Result extends { success: boolean }> {
  recoverExpired(now: string): Promise<void>;
  listDue(offset: number, take: number, now: string): Promise<Job[]>;
  claim(job: Job, lease: QueueLease): Promise<boolean>;
  finish(job: Job, lease: QueueLease, result: Result): Promise<boolean>;
}

export async function runNotificationQueue<Job extends QueueJob, Result extends { success: boolean }>(
  store: QueueStore<Job, Result>,
  dispatch: (job: Job) => Promise<Result>,
  limit = 20,
  clock: () => Date = () => new Date(),
): Promise<QueueSummary> {
  const batchLimit = Number.isFinite(limit) ? Math.min(50, Math.max(1, Math.trunc(limit))) : 20;
  const summary: QueueSummary = { processed: 0, sent: 0, failed: 0, skipped: 0 };
  const now = clock().toISOString();
  await store.recoverExpired(now);

  // Collect before mutating the result set. Page past exhausted jobs instead of
  // allowing the first page of terminal failures to starve later pending jobs.
  const jobs: Job[] = [];
  const seen = new Set<string>();
  const pageSize = 100;
  for (let offset = 0; jobs.length < batchLimit; offset += pageSize) {
    const page = await store.listDue(offset, pageSize, now);
    for (const job of page) {
      if (seen.has(job.id)) continue;
      seen.add(job.id);
      if (job.attempts >= job.max_attempts) {
        summary.skipped += 1;
        continue;
      }
      jobs.push(job);
      if (jobs.length === batchLimit) break;
    }
    if (page.length < pageSize) break;
  }

  for (const job of jobs) {
    const lease = { attempts: job.attempts + 1, lockedAt: clock().toISOString() };
    if (!(await store.claim(job, lease))) {
      summary.skipped += 1;
      continue;
    }
    const result = await dispatch(job);
    // A slow, expired worker must not overwrite the result of a newer lease.
    if (!(await store.finish(job, lease, result))) {
      summary.skipped += 1;
      continue;
    }
    summary.processed += 1;
    if (result.success) summary.sent += 1;
    else summary.failed += 1;
  }
  return summary;
}
