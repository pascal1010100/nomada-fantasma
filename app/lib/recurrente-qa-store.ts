import { createClient } from '@supabase/supabase-js';
import { SandboxError, sandboxConfig } from '@/app/lib/recurrente-sandbox';

// Explicitly separate credentials; never fall back to the application database.
const PRODUCTION_PROJECT = 'eyuetrktltiodbxytmga';
export function getQaStore() {
  sandboxConfig();
  const url = process.env.RECURRENTE_QA_SUPABASE_URL;
  const key = process.env.RECURRENTE_QA_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new SandboxError('Configure an isolated QA Supabase project.');
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new SandboxError('Invalid QA database URL.'); }
  if (parsed.protocol !== 'https:' || !/^[a-z0-9]+\.supabase\.co$/.test(parsed.hostname) ||
      parsed.hostname === PRODUCTION_PROJECT + '.supabase.co' || parsed.pathname !== '/' ||
      parsed.username || parsed.password || parsed.search || parsed.hash)
    throw new SandboxError('QA database must be an isolated Supabase project.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export type QaAttempt = {
  id: string;
  sandbox_id: string;
  request_kind: 'tour' | 'guide' | 'shuttle';
  request_id: string;
  base_amount_cents: number;
  total_amount_cents: number;
  checkout_id: string | null;
  checkout_url: string | null;
  status: 'creating' | 'ready' | 'failed' | 'paid' | 'review_required';
  created_at: string;
};
