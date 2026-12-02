import { Compass } from 'lucide-react';
import { getLocale } from 'next-intl/server';
import GuideCard from './GuideCard';

type GuideEntry = {
  id: string;
  name: string;
  photo: string;
  rating: number;
  reviews: number;
  contact: string;
  languages: string[];
  tours: string[];
  townName?: string;
  bio: string;
  services?: Array<{
    id: string;
    title: string;
    priceLabel?: string | null;
    description?: string | null;
  }>;
};

type IndependentGuidesSectionProps = {
  title: string;
  subtitle: string;
  guides: GuideEntry[];
};

export default async function IndependentGuidesSection({
  title,
  subtitle,
  guides,
}: IndependentGuidesSectionProps) {
  if (guides.length === 0) return null;
  const locale = await getLocale();

  return (
    <section className="border-t border-border/70 pt-8 sm:pt-10">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-primary">
            <Compass aria-hidden="true" className="h-3.5 w-3.5" />
            {locale === "es" ? "Conexión local" : "Local connection"}
          </div>
          <h2 className="text-[clamp(1.8rem,3.5vw,3rem)] font-semibold tracking-[-0.045em] text-foreground">
            {title}
          </h2>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted-foreground">
            {subtitle}
          </p>
        </div>

      </div>

      <div className="grid grid-cols-1 gap-6">
        {guides.map((guide) => (
          <GuideCard
            key={guide.id}
            guide={{
              id: guide.id,
              name: guide.name,
              photo: guide.photo,
              bio: guide.bio,
              specialties: guide.tours,
              languages: guide.languages,
              contact: guide.contact,
              rating: guide.rating,
              reviews: guide.reviews,
              townName: guide.townName,
              services: guide.services,
            }}
          />
        ))}
      </div>
    </section>
  );
}
