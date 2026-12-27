import ReviewClient from './ReviewClient';

export default async function PaymentReviewPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <ReviewClient initialLocale={locale === 'es' ? 'es' : 'en'} />;
}
