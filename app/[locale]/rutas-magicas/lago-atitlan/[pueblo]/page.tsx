import type { Metadata } from 'next';
import { SITE_URL, localizedMetadata } from '@/app/lib/seo';
import { cache } from 'react';
import { TownTravelGuide } from '../../components/TownTravelGuide';
import { getToursByPuebloFromDB } from '@/app/lib/supabase/tours';
import { getActiveGuidesByTownSlugFromDB } from '@/app/lib/supabase/guides';
import { notFound, redirect } from 'next/navigation';
import { getNearbyTownsFromDB, getTownBySlugFromDB } from '@/app/lib/supabase/towns';
import { ArrowLeft, MapPin, Compass } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import TownTabs from '../../components/TownTabs';
import NearbyTownCard from '../../components/NearbyTownCard';
import { getTranslations } from 'next-intl/server';
import TownExperiencesPanel from '../../components/TownExperiencesPanel';
import TownDiscoverPanel from '../../components/TownDiscoverPanel';
import TownPracticalInfoPanel from '../../components/TownPracticalInfoPanel';
import { buildLocalizedTownPageViewModel } from '../../lib/townPageViewModel';
import { getCanonicalTownSlug } from '../../lib/townSlugs';

const readTown = cache(getTownBySlugFromDB);
export async function generateMetadata({params}:{params:Promise<{pueblo:string;locale:string}>}):Promise<Metadata>{
 const {pueblo,locale}=await params;
 const slug=getCanonicalTownSlug(pueblo);
 const [town,t]=await Promise.all([readTown(slug),getTranslations({locale,namespace:'Data.routes'})]);
 if(!town)return {robots:{index:false,follow:false}};
 const name=t.has(`${slug}.title`)?t(`${slug}.title`):town.title;
 const summary=t.has(`${slug}.summary`)?t(`${slug}.summary`):town.summary;
 const title=locale==='es'?`${name}: qué hacer y cómo llegar | Nómada Fantasma`:`${name}: things to do and travel guide | Nómada Fantasma`;
 const description=locale==='es'?`${summary}. Descubre experiencias, conexiones y consejos para visitar el Lago de Atitlán.`:`${summary}. Explore experiences, connections and travel tips for Lake Atitlán.`;
 const route=`/rutas-magicas/lago-atitlan/${slug}`;
 return localizedMetadata(locale, route, title, description, { title: `${name} | Nómada Fantasma`, description: summary, image: town.cover_image, imageAlt: name });
}
export default async function TownPage({ params }: { params: Promise<{ pueblo: string; locale: string }> }) {
  const { pueblo, locale } = await params;
  const slug = getCanonicalTownSlug(pueblo);
  if (slug !== pueblo) {
    redirect(`/${locale}/rutas-magicas/lago-atitlan/${slug}`);
  }

  const [town, tours, nearbyTowns, guides, tRoutes, tTown] = await Promise.all([
    readTown(slug),
    getToursByPuebloFromDB(slug),
    getNearbyTownsFromDB(slug),
    getActiveGuidesByTownSlugFromDB(slug),
    getTranslations({ locale, namespace: 'Data.routes' }),
    getTranslations({ locale, namespace: 'Town' }),
  ]);

  if (!town) {
    notFound();
  }
  const viewModel = buildLocalizedTownPageViewModel(town, nearbyTowns, tRoutes);

  const pageUrl = SITE_URL + '/' + locale + '/rutas-magicas/lago-atitlan/' + slug;
  const townStructuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': pageUrl + '#webpage', url: pageUrl, name: viewModel.localizedTitle,
        description: viewModel.localizedSummary, inLanguage: locale,
        about: { '@type': 'TouristDestination', '@id': SITE_URL + '/es/rutas-magicas/lago-atitlan/' + slug + '#destination',
          name: viewModel.localizedTitle, description: viewModel.localizedFull,
          containedInPlace: { '@type': 'Place', name: viewModel.lakeTitle },
        }, breadcrumb: { '@id': pageUrl + '#breadcrumb' } },
      { '@type': 'BreadcrumbList', '@id': pageUrl + '#breadcrumb', itemListElement: [
        { '@type': 'ListItem', position: 1, name: locale === 'es' ? 'Destinos' : 'Destinations', item: SITE_URL + '/' + locale + '/rutas-magicas' },
        { '@type': 'ListItem', position: 2, name: viewModel.lakeTitle, item: SITE_URL + '/' + locale + '/rutas-magicas/lago-atitlan' },
        { '@type': 'ListItem', position: 3, name: viewModel.localizedTitle, item: pageUrl },
      ] },
    ],
  };

  return (
    <div className="min-h-screen bg-background pb-16 text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(townStructuredData).replace(/</g, '\\u003c') }} />
      <section aria-labelledby="nf-town-title" className="relative isolate flex min-h-[440px] overflow-hidden bg-[#101923] text-white sm:min-h-[600px]">
        <Image src={town.cover_image?.trim() || "/images/placeholder.svg"} alt="" fill priority sizes="100vw" className="object-cover object-center" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#08131f] via-[#08131f]/25 to-[#08131f]/65" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#08131f]/70 via-transparent to-transparent" />
        <div className="relative mx-auto flex w-full max-w-[1440px] flex-col px-5 sm:px-8 lg:px-12">
          <div className="nf-page-safe-loose">
            <Link href={`/${locale}/rutas-magicas/lago-atitlan`} className="group inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/25 bg-black/25 px-4 text-sm font-medium text-white backdrop-blur-sm hover:border-white/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
              {tTown('backToLake', { lake: viewModel.lakeTitle })}
            </Link>
          </div>
          <div className="mt-auto max-w-4xl pb-10 pt-12 sm:pb-16 sm:pt-16">
            <div className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-black/30 px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.18em] text-white sm:text-xs">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#97e5ec]" />
              {tTown('badge')}
            </div>
            <h1 id="nf-town-title" className="text-[clamp(2.5rem,7vw,6.5rem)] font-semibold leading-[1.02] tracking-[-0.055em] text-white">{viewModel.localizedTitle}</h1>
            <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-white/90 sm:text-xl">{viewModel.localizedSummary}</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-white/90">
              <span className="inline-flex items-center gap-2"><MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-[#97e5ec]" />{viewModel.lakeTitle}</span>
              {viewModel.localizedVibe && <span className="inline-flex items-center gap-2"><Compass aria-hidden="true" className="h-4 w-4 shrink-0 text-[#97e5ec]" />{viewModel.localizedVibe}</span>}
            </div>
          </div>
        </div>
      </section>

      <nav aria-label={locale === 'es' ? 'Ruta de navegación' : 'Breadcrumb'} className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 px-4 pt-5 text-xs text-muted-foreground sm:px-6 lg:px-8">
        <Link href={`/${locale}/rutas-magicas`} className="hover:text-foreground">{locale === 'es' ? 'Destinos' : 'Destinations'}</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/${locale}/rutas-magicas/lago-atitlan`} className="hover:text-foreground">{viewModel.lakeTitle}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="font-medium text-foreground">{viewModel.localizedTitle}</span>
      </nav>
      {/* Main Content with Tabs */}
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">

        <TownTabs
          town={{ title: viewModel.localizedTitle, slug }}
          panels={{
            experiences: (
              <TownExperiencesPanel
                locale={locale}
                townName={viewModel.localizedTitle}
                townSlug={slug}
                tours={tours}
                guides={town.guides}
                relationalGuides={guides}
                experiencesTitle={tTown('experiencesIn', { name: viewModel.localizedTitle })}
                experiencesSubtitle={tTown('experiencesSubtitle', { name: viewModel.localizedTitle })}
                guidesTitle={tTown('guidesTitle')}
                guidesSubtitle={tTown('guidesSubtitle')}
                guideBio={tTown('guideBio')}
              />
            ),
            discover: (
              <TownDiscoverPanel
                townName={viewModel.localizedTitle}
                townSlug={slug}
                locale={locale}
                image={town.cover_image?.trim() || "/images/placeholder.svg"}
                aboutTitle={tTown('about', { name: viewModel.localizedTitle })}
                fullDescription={viewModel.localizedFull}
                highlightsTitle={tTown('highlightsTitle')}
                highlights={viewModel.localizedHighlights}
                activitiesTitle={tTown('activitiesTitle')}
                activities={viewModel.localizedActivities}
              />
            ),
            info: (
              <TownPracticalInfoPanel
                townName={viewModel.localizedTitle}
                howToGetTitle={tTown('howToGetTitle')}
                servicesTitle={tTown('servicesTitle')}
                atmsTitle={tTown('atmsTitle')}
                essentialsTitle={tTown('essentialsTitle')}
                quickActionsTitle={tTown('quickActionsTitle')}
                mapActionLabel={tTown('actionMap')}
                shuttleActionLabel={tTown('actionShuttles')}
                locale={locale}
                townSlug={slug}
                transportSchedule={viewModel.localizedTransportSchedule}
                services={viewModel.localizedServices}
              />
            ),
          }}
        />
      </div>

      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8"><TownTravelGuide slug={slug} locale={locale} /></div>
      {/* Otros pueblos cercanos */}
      {
        viewModel.nearbyTowns.length > 0 && (
          <section className="mx-auto mt-8 max-w-[1440px] border-t border-border/70 px-4 pt-10 sm:px-6 lg:px-8">
            <h2 className="mb-6 text-[clamp(1.8rem,3.5vw,3rem)] font-semibold tracking-[-0.045em] text-foreground">{locale === 'es' ? 'Sigue explorando el lago' : 'Keep exploring the lake'}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {viewModel.nearbyTowns.map((nearbyTown) => (
                <NearbyTownCard key={nearbyTown.id} town={nearbyTown} locale={locale} />
              ))}
            </div>
          </section>
        )
      }
    </div>

  );
}
