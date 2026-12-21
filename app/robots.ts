import type { MetadataRoute } from 'next';
export default function robots(): MetadataRoute.Robots {
 const preview=process.env.VERCEL_ENV==='preview';
 return {rules:{userAgent:'*',allow:preview?undefined:'/',disallow:preview?'/':['/es/internal/','/en/internal/','/es/reservas/','/en/reservas/','/api/']},sitemap:preview?undefined:'https://nomadafantasma.com/sitemap.xml'};
}
