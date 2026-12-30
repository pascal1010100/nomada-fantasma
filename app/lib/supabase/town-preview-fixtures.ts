// Public content only. Used exclusively by isolated, read-only QA deployments.
import es from '@/messages/es.json';
import type { TownContentRecord } from './towns';

const covers = {
  panajachel: '/images/rutas/panajachel.jpg',
  'san-pedro': '/images/tours/san-pedro/volcan-san-pedro-1.jpg',
  'san-marcos': '/images/rutas/san-marcos.jpg',
  santiago: '/images/rutas/santiago.jpg',
  'san-juan': '/images/rutas/san-juan.jpg',
  'santa-cruz': '/images/rutas/santa-cruz-authentic.jpg',
} as const;

export const publicTownPreviewFixtures: TownContentRecord[] = (Object.keys(covers) as Array<keyof typeof covers>).map((slug, index) => {
  const data = es.Data.routes[slug];
  return {
    id: 'qa-public-town-' + slug, slug, title: data.title, summary: data.summary,
    full_description: data.fullDescription, cover_image: covers[slug], wifi_rating: 0, rating: 0,
    vibe: data.vibe, highlights: data.highlights, activities: data.activities,
    weather: { temp: 0, humidity: 0, wind: 0, feelsLike: 0, condition: '' },
    transport_schedule: data.transportSchedule, services: data.services,
    guides: [], is_active: true, sort_order: index,
  };
});
