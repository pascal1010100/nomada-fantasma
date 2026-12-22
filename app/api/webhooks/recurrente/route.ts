import { NextResponse } from 'next/server';
import { parseSandboxPayment, retrieveSandboxCheckout, SandboxError, sandboxConfig, verifyWebhook } from '@/app/lib/recurrente-sandbox';
import { getQaStore, type QaAttempt } from '@/app/lib/recurrente-qa-store';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const config = sandboxConfig();
    const secret = process.env.RECURRENTE_WEBHOOK_SECRET;
    if (!secret) throw new SandboxError('Webhook signing secret is not configured.');
    const length = request.headers.get('content-length');
    if (length && Number(length) > 262144) return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 262144) return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
    const messageId = verifyWebhook(raw, request.headers, secret);
    const event = parseSandboxPayment(raw, config.sandboxId);
    if (!event) return NextResponse.json({ accepted: true, ignored: true });

    const db = getQaStore();
    const found = await db.from('recurrente_qa_checkouts').select('*')
      .eq('sandbox_id', config.sandboxId).eq('checkout_id', event.checkoutId).maybeSingle();
    if (found.error) throw new SandboxError('QA ledger unavailable.');
    // An event may arrive before checkout attachment: return non-2xx for a safe provider retry.
    if (!found.data) throw new SandboxError('Checkout not associated in QA ledger.');
    const attempt = found.data as QaAttempt;
    if (attempt.total_amount_cents !== event.amountCents) throw new SandboxError('Event amount mismatch.', 409);

    // A signed event alone is not fulfillment: independently retrieve the provider checkout.
    if (event.eventType === 'intent.succeeded') {
      const checkout = await retrieveSandboxCheckout(config, event.checkoutId, event.amountCents, attempt.id);
      if (checkout.status !== 'paid') throw new SandboxError('Provider has not confirmed paid status.');
    }
    const applied = await db.rpc('recurrente_qa_apply_event', {
      p_message_id: messageId, p_sandbox_id: config.sandboxId, p_checkout_id: event.checkoutId,
      p_intent_id: event.intentId, p_event_type: event.eventType, p_amount_cents: event.amountCents,
    });
    if (applied.error) throw new SandboxError('Failed to accept event durably.');
    return NextResponse.json({ accepted: true, result: applied.data });
  } catch (error) {
    return NextResponse.json({ error: error instanceof SandboxError ? error.message : 'Webhook processing failed.' },
      { status: error instanceof SandboxError ? error.status : 500 });
  }
}
