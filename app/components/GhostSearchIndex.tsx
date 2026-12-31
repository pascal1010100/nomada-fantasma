import { getTranslations } from 'next-intl/server';
import { getShuttleCatalog } from '@/app/[locale]/shuttles/lib/catalog';
import { getDestinationPhoto } from '@/app/[locale]/shuttles/utils/destinationImages';
import { groupShuttleRoutes, localizeShuttlePlace } from '@/app/[locale]/shuttles/utils/routeSlugs';
import { getActiveTownsFromDB } from '@/app/lib/supabase/towns';
import { getActiveToursFromDB } from '@/app/lib/supabase/tours';
import { LOCAL_EXPERIENCES, findLocalExperience, localExperienceHref } from '@/app/lib/local-experiences';
import { getTourCoverImage } from '@/app/lib/tours';
import { getEditorialRouteBySlug } from '@/app/[locale]/rutas-magicas/lib/editorialRoutes';
import { inferExperienceInterests, safeGhostSearchPhoto, type GhostSearchEntry } from '@/app/lib/ghost-search';
import { cardGuideFact, routeGuideFacts, townGuideFacts, tourGuideFacts } from '@/app/lib/ghost-public-facts';
import { GhostSearchRegistration } from './GhostGuideContext';

const validSlug=(slug:string|null|undefined):slug is string=>typeof slug==='string'&&/^[a-z0-9-]+$/.test(slug);
/** Asynchronous public index: labels, links and selected published facts only;
 * never private rows, customer information, or a visitor's query. Shuttle services contain only already-published catalog fields. */
export default async function GhostSearchIndex({locale}:{locale:string}) {
  const lang=locale==='en'?'en':'es';
  const [routes,towns,tours,tr,tTours]=await Promise.all([getShuttleCatalog(),getActiveTownsFromDB(),getActiveToursFromDB(),getTranslations({locale,namespace:'Data.routes'}),getTranslations({locale,namespace:'Data.tours'})]);
  const entries:GhostSearchEntry[]=[];
  for (const [slug, group] of groupShuttleRoutes(routes??[])) {
    const route=group[0], from=localizeShuttlePlace(route.origin,lang), to=localizeShuttlePlace(route.destination,lang);
    const photo=getDestinationPhoto(route.destination),src=safeGhostSearchPhoto(photo?.src);
    const featuredPhoto=photo&&src?{src,alt:photo.alt[lang],author:photo.author,source:photo.source,license:photo.license,licenseUrl:photo.licenseUrl}:undefined;
    entries.push({kind:'shuttle',title:from+' → '+to,href:`/${lang}/shuttles/${slug}`,terms:[route.origin,route.destination,localizeShuttlePlace(route.origin,'en'),localizeShuttlePlace(route.destination,'en'),'shuttle shuttles traslado transporte transfer bus'].join(' '),origin:route.origin,destination:route.destination,featuredPhoto,services:group.map(({id,origin,destination,price,finalPrice,schedule,duration,image,type,description})=>({id,origin,destination,price,finalPrice,schedule,duration,image,type,description})),fact:cardGuideFact(routeGuideFacts(group,lang))});
  }
  const activeTowns=new Set(towns.filter(town=>town.is_active&&validSlug(town.slug)).map(town=>town.slug));
  for (const town of towns) {
    if (!activeTowns.has(town.slug)) continue;
    const title=tr.has(town.slug+'.title')?tr(town.slug+'.title'):town.title;
    entries.push({kind:'town',title,href:`/${lang}/rutas-magicas/lago-atitlan/${town.slug}`,terms:[town.slug,town.title,town.summary,...town.activities,...town.highlights,'pueblo village guía guide'].join(' '),image:safeGhostSearchPhoto(town.cover_image),townSlug:town.slug,fact:cardGuideFact(townGuideFacts(tr.has(town.slug+'.transportSchedule')?tr.raw(town.slug+'.transportSchedule'):town.transport_schedule,tr.has(town.slug+'.activities')?tr.raw(town.slug+'.activities'):town.activities))});
  }
  const lake=getEditorialRouteBySlug('lago-atitlan');
  if (lake&&!lake.isComingSoon) entries.push({kind:'guide',title:lang==='en'?'Lake Atitlán':'Lago de Atitlán',href:`/${lang}/rutas-magicas/lago-atitlan`,terms:'lago atitlan lake atitlan guatemala volcanes volcanoes guia travel guide pueblos villages',image:safeGhostSearchPhoto(lake.coverImage)});
  // Existing local experiences have real published detail pages; DB tours must be active and have a public town.
  const seen=new Set<string>();
  for (const tour of tours) {
    if (!tour.is_active||!validSlug(tour.slug)||!validSlug(tour.pueblo_slug)||!activeTowns.has(tour.pueblo_slug)) continue;
    const local=findLocalExperience(tour.slug,tour.pueblo_slug);
    const key=tour.slug.toLowerCase();
    const title=local?.copy[lang].title ?? (tTours.has(key+'.title')?tTours(key+'.title'):lang==='en'?(tour.title_en??tour.title):tour.title);
    const href=`/${lang}/rutas-magicas/lago-atitlan/${tour.pueblo_slug}/tours/${tour.slug}`;
    if (seen.has(href)) continue;
    seen.add(href);
    const raw=(field:string,fallback:unknown)=>tTours.has(key+'.'+field)?tTours.raw(key+'.'+field):fallback;
    const facts=tourGuideFacts({included:local?.copy[lang].highlights??raw('includes',tour.included),whatToBring:raw('whatToBring',tour.what_to_bring),meeting:local?.meeting[lang]??raw('meetingPoint',tour.meeting_point),duration:local?.duration[lang]??raw('durationLabel',tour.duration_hours?tour.duration_hours+(lang==='en'?' hours':' horas'):null)});
    entries.push({kind:'experience',title,href,terms:[tour.title,tour.title_en,tour.slug,tour.pueblo_slug,tour.category,tour.description,tour.description_en,'tour experiencia experience'].filter(Boolean).join(' '),interests:inferExperienceInterests([tour.slug,tour.title,tour.title_en,tour.category].filter(Boolean).join(' ')),image:safeGhostSearchPhoto(getTourCoverImage(tour)),illustrative:local?.illustrative||tour.slug==="amanecer-indian-nose-rostro-maya",townSlug:tour.pueblo_slug,fact:cardGuideFact(facts)});
  }
  for(const item of LOCAL_EXPERIENCES) {
    const href=localExperienceHref(item,lang);
    if(seen.has(href))continue;
    entries.push({kind:'experience',title:item.copy[lang].title,href,terms:[item.slug,item.town,item.copy.es.title,item.copy.en.title,item.copy.es.location,item.copy.en.location,item.category,item.category==='diving'?'buceo scuba diving':'cultura culture','tour experiencia experience'].join(' '),interests:inferExperienceInterests(item.slug+' '+item.category+' '+item.copy.es.title),image:safeGhostSearchPhoto(item.image),illustrative:item.illustrative,townSlug:item.town,fact:cardGuideFact(tourGuideFacts({included:item.copy[lang].highlights,meeting:item.meeting[lang],duration:item.duration[lang]}))});
  }
  return <GhostSearchRegistration index={{entries,shuttlesUnavailable:routes===null}}/>;
}
