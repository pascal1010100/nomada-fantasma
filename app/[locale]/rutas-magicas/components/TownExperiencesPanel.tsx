import type { Guide } from '../lago-atitlan/data';
import { atitlanTowns } from '../lago-atitlan/data';
import type { Tour } from '@/app/lib/types';
import type { GuideWithServices } from '@/app/lib/supabase/guides';
import PartnerCollection from './PartnerCollection';
import { selectPartnerExperiences } from '@/app/lib/partner-experiences';
import ToursSection from './ToursSection';
import IndependentGuidesSection from './IndependentGuidesSection';
import {
  localizeGuideBio,
  localizeGuideLanguage,
  localizeGuideService,
} from '../lib/guideLocalization';

interface RawGuide {
  name: string;
  contact: string;
  languages: string[];
  tours: string[];
}

interface TownExperiencesPanelProps {
  locale: string;
  townName: string;
  townSlug: string;
  tours: Tour[];
  guides: RawGuide[];
  relationalGuides?: GuideWithServices[];
  experiencesTitle: string;
  experiencesSubtitle: string;
  guidesTitle: string;
  guidesSubtitle: string;
  guideBio: string;
}

function toGuideCardModel(
  guide: RawGuide,
  index: number,
  bio: string,
  townSlug: string
): Guide {
  const fallbackTown = atitlanTowns.find((town) => town.slug === townSlug);
  const legacyGuide =
    fallbackTown?.guides.find(
      (candidate) =>
        candidate.name.toLowerCase() === guide.name.toLowerCase() ||
        candidate.contact === guide.contact
    ) ?? null;

  return {
    id: legacyGuide?.id ?? `guide-${index}`,
    name: guide.name,
    photo: '/images/guides/default-avatar.svg',
    bio,
    specialties: guide.tours,
    languages: guide.languages,
    contact: guide.contact,
    rating: 0,
    reviews: 0,
  };
}

export default function TownExperiencesPanel({
  locale,
  townName,
  townSlug,
  tours,
  guides,
  relationalGuides = [],
  experiencesTitle,
  experiencesSubtitle,
  guidesTitle,
  guidesSubtitle,
  guideBio,
}: TownExperiencesPanelProps) {
  const partnerExperiences = selectPartnerExperiences({ town: townSlug });
  const guideEntries = relationalGuides.length > 0
    ? relationalGuides.map((guide) => ({
        id: guide.id,
        name: guide.name,
        photo: guide.photo_url || '/images/guides/default-avatar.svg',
        bio: localizeGuideBio(locale, guide.slug, guide.bio || guideBio),
        specialties: guide.services.map((service) =>
          localizeGuideService(locale, service.slug, {
            title: service.title,
          }).title || service.title
        ),
        languages: guide.languages.map((language) => localizeGuideLanguage(locale, language)),
        contact: guide.whatsapp || guide.email || '',
        rating: 0,
        reviews: 0,
        tours: guide.services.map((service) =>
          localizeGuideService(locale, service.slug, {
            title: service.title,
          }).title || service.title
        ),
        townName,
        services: guide.services.map((service) => ({
          id: service.id,
          title:
            localizeGuideService(locale, service.slug, {
              title: service.title,
              description: service.description ?? undefined,
            }).title || service.title,
          description:
            localizeGuideService(locale, service.slug, {
              title: service.title,
              description: service.description ?? undefined,
            }).description || service.description || undefined,
          priceLabel:
            typeof service.price_from === 'number' && typeof service.price_to === 'number'
              ? `Q${service.price_from}-${service.price_to}`
              : typeof service.price_from === 'number'
                ? `Q${service.price_from}`
                : null,
        })),
      }))
    : guides.map((guide, index) => ({
        ...toGuideCardModel(guide, index, guideBio, townSlug),
        tours: guide.tours,
        townName,
      }));

  return (
    <div className="space-y-8">
      <section id="experiencias-section">
        <div className="mb-4 max-w-3xl sm:mb-6">
          <h2 className="mb-3 text-[clamp(1.8rem,3.5vw,3rem)] font-semibold leading-tight tracking-[-0.045em] text-foreground">
            <span className="text-foreground">
              {experiencesTitle}
            </span>
          </h2>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            {experiencesSubtitle}
          </p>
        </div>
        {tours.length > 0 ? <ToursSection puebloSlug={townSlug} tours={tours} className="mb-8" /> : partnerExperiences.length === 0 ? (
          <div className="rounded-[24px] border border-border/80 bg-card p-6 text-sm leading-relaxed text-muted-foreground">
            {locale === 'es' ? 'No hay experiencias publicadas en este momento.' : 'No experiences are currently published.'}
          </div>
        ) : null}
        <PartnerCollection experiences={partnerExperiences} locale={locale} />
      </section>

      <IndependentGuidesSection
        title={guidesTitle}
        subtitle={guidesSubtitle}
        guides={guideEntries}
      />
    </div>
  );
}
