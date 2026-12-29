import { NextResponse } from 'next/server';
import { getAuthorizedAdminContext } from '@/app/lib/admin-auth';
import { fixedTotalCents, createSandboxCheckout, isUuid, SandboxError, sandboxConfig, type RequestKind } from '@/app/lib/recurrente-sandbox';
import { getQaStore, type QaAttempt } from '@/app/lib/recurrente-qa-store';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const config = sandboxConfig();
    const admin = await getAuthorizedAdminContext(request);
    if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
      return NextResponse.json({ error: 'JSON required' }, { status: 415 });
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin)
      return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
    const body = await request.json().catch(() => null);
    const kind = body?.kind as RequestKind;
    const id = body?.id;
    if (!['tour', 'guide', 'shuttle'].includes(kind) || !isUuid(id))
      return NextResponse.json({ error: 'Invalid QA reservation reference' }, { status: 422 });

    const db = getQaStore();
    // SQL derives and freezes price from the QA booking, never from client input.
    const started = await db.rpc('recurrente_qa_begin_checkout', { p_sandbox_id: config.sandboxId, p_kind: kind, p_request_id: id });
    if (started.error || !started.data) throw new SandboxError('QA booking is unavailable or ledger is not installed.', 409);
    const attempt = started.data as QaAttempt;
    if (attempt.total_amount_cents !== fixedTotalCents(attempt.base_amount_cents))
      throw new SandboxError('QA ledger price mismatch.', 409);
    if (attempt.checkout_id && attempt.checkout_url)
      return NextResponse.json({ mode: 'sandbox', attemptId: attempt.id, checkoutId: attempt.checkout_id,
        checkoutUrl: attempt.checkout_url, totalCents: attempt.total_amount_cents, status: attempt.status });

    // Recurrente only guarantees checkout idempotency for 24h. Fail closed on stale, ambiguous attempts.
    if (Date.now() - Date.parse(attempt.created_at) > 23 * 60 * 60 * 1000)
      throw new SandboxError('Ambiguous checkout attempt: reconcile manually before retrying.', 409);
    const checkout = await createSandboxCheckout(config, {
      id: attempt.id, requestKind: kind, requestId: id, totalCents: attempt.total_amount_cents,
    });
    const saved = await db.rpc('recurrente_qa_attach_checkout', {
      p_attempt_id: attempt.id, p_checkout_id: checkout.id, p_checkout_url: checkout.checkoutUrl,
    });
    if (saved.error) throw new SandboxError('Checkout created but not saved; retry the same reference.');
    return NextResponse.json({ mode: 'sandbox', attemptId: attempt.id, checkoutId: checkout.id,
      checkoutUrl: checkout.checkoutUrl, totalCents: checkout.totalCents, status: 'ready' }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof SandboxError ? error.message : 'Recurrente QA request failed.' },
      { status: error instanceof SandboxError ? error.status : 500 });
  }
}
