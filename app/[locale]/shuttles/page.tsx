import ShuttlesClient from './ShuttlesClient';
import { createClient } from '@supabase/supabase-js';
import { ShuttleRoute } from '@/types/shuttle';
import type { Database } from '@/types/database.types';

import type { Metadata } from 'next';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ locale: string }>;
}): Promise<Metadata> {
    const { locale } = await params;
    const isEnglish = locale === 'en';
    const language = isEnglish ? 'en' : 'es';
    const title = isEnglish
        ? 'Shuttles from Atitlán | Nómada Fantasma'
        : 'Shuttles desde Atitlán | Nómada Fantasma';
    const description = isEnglish
        ? 'Explore shuttle routes, schedules and fares from San Pedro La Laguna, and request your booking.'
        : 'Consulta las rutas, horarios y tarifas de shuttles desde San Pedro La Laguna y solicita tu reserva.';
    const image = {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'Nómada Fantasma · Atitlán',
    };

    return {
        title,
        description,
        openGraph: {
            type: 'website',
            siteName: 'Nómada Fantasma',
            locale: isEnglish ? 'en_US' : 'es_GT',
            url: `https://nomadafantasma.com/${language}/shuttles`,
            title,
            description,
            images: [image],
        },
        twitter: {
            card: 'summary_large_image',
            title,
            description,
            images: [image],
            creator: '@nomadafantasma',
        },
    };
}

function getSupabaseConfig() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';
    const isConfigured = url.startsWith('http') && !url.includes('placeholder') && key.length > 0 && key !== 'placeholder-key';

    return isConfigured ? { url, key } : null;
}

export default async function ShuttlesPage() {
    let initialShuttles: ShuttleRoute[] = [];

    const supabaseConfig = getSupabaseConfig();

    if (supabaseConfig) {
        try {
            const supabase = createClient<Database>(supabaseConfig.url, supabaseConfig.key, {
                auth: {
                    persistSession: false,
                    autoRefreshToken: false,
                    detectSessionInUrl: false,
                },
            });
            const { data, error } = await supabase
                .from('shuttle_routes')
                .select('*')
                .order('origin', { ascending: true })
                .order('destination', { ascending: true });

            if (error) {
                throw error;
            }

            if (data) {
                initialShuttles = data as ShuttleRoute[];
            }
        } catch {
            // Development can continue with the local fallback catalog below.
        }
    }

    // Keep mocks only as an explicit development safety net.
    if (initialShuttles.length === 0) {
        if (process.env.NODE_ENV !== 'production') {
            const { shuttles } = await import('./mocks/shuttles');
            initialShuttles = shuttles;
        }
    }

    return (
        <ShuttlesClient
            initialShuttles={initialShuttles}
        />
    );
}
