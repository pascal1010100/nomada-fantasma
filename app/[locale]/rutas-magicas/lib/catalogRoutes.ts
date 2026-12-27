import type { Route } from './types';
import { EDITORIAL_ROUTES } from './editorialRoutes';
import { getActiveTownsFromDB } from '@/app/lib/supabase/towns';
export async function getCatalogRoutes(): Promise<Route[]> {
 const towns=await getActiveTownsFromDB();
 return [...EDITORIAL_ROUTES,...towns.map((town):Route=>({id:town.id,entityType:'town',slug:town.slug,title:town.title,summary:town.summary,coverImage:town.cover_image,region:'america',durationDays:0,groupSize:{min:0,max:0},wifiRating:1,priceTier:'standard',highlights:town.highlights,fullDescription:town.full_description,price:0,rating:0,vibe:town.vibe,isSubRoute:true,tags:[...(town.activities ?? []),...(town.slug==='san-pedro'?['Buceo','Diving','Scuba','Altitude Diver']:town.slug==='santiago'?['Rilaj Mam','Santiago Adventure','Cultura','Culture']:[])]}))];
}
