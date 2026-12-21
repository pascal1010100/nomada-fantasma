import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/app/lib/supabase/server';
import { checkRateLimitShared, getClientIP } from '@/app/lib/rate-limit';
import { sendContactInquiryEmail } from '@/app/lib/email';

const schema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(1).max(4000),
  locale: z.enum(['es', 'en']),
});

export async function POST(request: Request) {
  const limit = await checkRateLimitShared('contact:' + getClientIP(request));
  if (!limit.allowed) return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  const raw = await request.text();
  if (raw.length > 20000) return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid inquiry' }, { status: 400 });
  const inquiry = parsed.data;
  const inserted = await supabaseAdmin.from('contact_inquiries' as never).insert(inquiry as never);
  if (inserted.error) {
    if (inserted.error.code === '23505') {
      const existing = await supabaseAdmin.from('contact_inquiries' as never).select('name,email,message,locale').eq('id', inquiry.id).maybeSingle();
      const row = existing.data as unknown as Omit<typeof inquiry, 'id'> | null;
      if (!existing.error && row && row.name === inquiry.name && row.email === inquiry.email && row.message === inquiry.message && row.locale === inquiry.locale) return NextResponse.json({ accepted: true });
      return NextResponse.json({ error: 'Request conflict' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Unable to save inquiry' }, { status: 503 });
  }
  let queued = false;
  try { queued = await sendContactInquiryEmail(inquiry); } catch { /* persisted inquiry remains available */ }
  await supabaseAdmin.from('contact_inquiries' as never).update({ notification_status: queued ? 'queued' : 'failed' } as never).eq('id', inquiry.id);
  return NextResponse.json({ accepted: true }, { status: 201 });
}
