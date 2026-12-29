import { notFound, redirect } from 'next/navigation';
import { getAuthorizedAdminContext } from '@/app/lib/admin-auth';
import { sandboxConfig } from '@/app/lib/recurrente-sandbox';
import QaCheckoutClient from './QaCheckoutClient';

export const dynamic = 'force-dynamic';

export default async function QaRecurrentePage({ params }: { params: Promise<{ locale: string }> }) {
  try { sandboxConfig(); } catch { notFound(); }
  // Refuse a preview accidentally connected to any other database.
  if (process.env.NEXT_PUBLIC_SUPABASE_URL !== 'https://crvuouojfbhhmjamhdax.supabase.co' ||
      process.env.RECURRENTE_QA_SUPABASE_URL !== process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const { locale } = await params;
  if (!await getAuthorizedAdminContext()) redirect(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/qa-recurrente`)}`);
  return <QaCheckoutClient />;
}
