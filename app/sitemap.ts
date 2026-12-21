import type { MetadataRoute } from 'next';
import { getActiveTownsFromDB } from '@/app/lib/supabase/towns';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const towns=await getActiveTownsFromDB();
 const paths=['','/rutas-magicas','/rutas-magicas/lago-atitlan','/shuttles','/mapa','/contacto','/sobre-nosotros',...towns.map(t=>'/rutas-magicas/lago-atitlan/'+encodeURIComponent(t.slug))];
 return paths.flatMap(path=>['es','en'].map(locale=>({url:'https://nomadafantasma.com/'+locale+path,alternates:{languages:{es:'https://nomadafantasma.com/es'+path,en:'https://nomadafantasma.com/en'+path}}})));
}
