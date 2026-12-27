import { notFound, permanentRedirect } from 'next/navigation';
import { findLocalExperience, localExperienceHref } from '@/app/lib/local-experiences';
export default async function LegacyExperiencePage({ params }: { params: Promise<{ locale: string; experience: string }> }) {
  const { locale, experience } = await params;
  const item = findLocalExperience(experience);
  if (!item) notFound();
  permanentRedirect(localExperienceHref(item, locale));
}
