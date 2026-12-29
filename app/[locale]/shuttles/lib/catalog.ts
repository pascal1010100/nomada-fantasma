import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import type { ShuttleRoute } from '@/types/shuttle';
import { getConfiguredShuttleFinalPrice } from '@/app/lib/recurrente-payment';
import { isKnownCatalogRoute } from './catalog-activation';
import type { Database } from '@/types/database.types';

// null signifies an unavailable catalog; [] is a successfully loaded empty catalog.
export const getShuttleCatalog = cache(async (): Promise<ShuttleRoute[] | null> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';
    const configured = url.startsWith('http') && !url.includes('placeholder') && key.length > 0 && key !== 'placeholder-key';
    let result: ShuttleRoute[] | null = null;
    if (configured) {
        try {
            const supabase = createClient<Database>(url, key, {
                auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
            });
            const { data, error } = await supabase.from('shuttle_routes').select('id,origin,destination,price,schedule,duration,image,type,description')
                .order('origin', { ascending: true }).order('destination', { ascending: true });
            if (!error && data) {
                result = (data as ShuttleRoute[]).flatMap(route => {
                    const configuredPrice = getConfiguredShuttleFinalPrice(route.id);
                    if (!isKnownCatalogRoute(route.id) || (route.id.startsWith('catalog-') && configuredPrice === null)
                        || (configuredPrice !== null && configuredPrice !== route.price)) return [];
                    return [{ ...route, finalPrice: configuredPrice !== null }];
                });
            }
        } catch {
            // Do not expose mock prices in production.
        }
    }
    if ((!result || result.length === 0) && process.env.NODE_ENV !== 'production') {
        return (await import('../mocks/shuttles')).shuttles;
    }
    return result;
});
