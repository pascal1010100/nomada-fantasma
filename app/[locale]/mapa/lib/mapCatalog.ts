import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { mergeGhostPlaces, mergeReferencePlaces } from './referencePlaces';
import { mapAccommodationRows, mapPlaceRows, type MapCatalog } from './mapPoints';

const withReferences = (points: Parameters<typeof mergeReferencePlaces>[0]) => mergeGhostPlaces(mergeReferencePlaces(points));

const unavailable = (): MapCatalog => ({ status: 'unavailable', points: withReferences([]) });

// Use the public, anonymous role, exactly as the former public browser query did.
// Fetch only the fields already exposed on the map; never select internal notes or verification metadata.
export async function getPublicMapCatalog(): Promise<MapCatalog> {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';
    if (!url.startsWith('http') || url.includes('placeholder') || !key || key === 'placeholder-key') return unavailable();

    try {
        const supabase = createClient<Database>(url, key, {
            auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
        const places = await supabase.from('places')
            .select('id,name,category,lat,lng,town_slug,is_active')
            .eq('is_active', true).order('name', { ascending: true });
        if (!places.error && places.data) {
            return { status: 'ready', points: withReferences(mapPlaceRows(places.data)) };
        }
        // Preserve the existing real accommodations fallback for environments without places.
        const accommodations = await supabase.from('accommodations')
            .select('id,name,lat,lng,pueblo_slug,type,amenities,is_active')
            .eq('is_active', true).order('name', { ascending: true });
        if (!accommodations.error && accommodations.data) {
            return { status: 'ready', points: withReferences(mapAccommodationRows(accommodations.data)) };
        }
        return unavailable();
    } catch {
        return unavailable();
    }
}
