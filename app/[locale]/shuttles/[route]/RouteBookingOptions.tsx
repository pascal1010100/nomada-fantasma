'use client';
import { useState } from 'react';
import type { ShuttleRoute } from '@/types/shuttle';
import ShuttleCard from '../components/ShuttleCard';
import ShuttleBookingModal from '../components/ShuttleBookingModal';

export default function RouteBookingOptions({ routes }: { routes: ShuttleRoute[] }) {
    const [selected, setSelected] = useState<ShuttleRoute | null>(null);
    const [open, setOpen] = useState(false);
    return (
        <>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {routes.map(route => <ShuttleCard key={route.id} shuttle={route} showRouteLink={false}
                    onBook={shuttle => { setSelected(shuttle); setOpen(true); }} />)}
            </div>
            <ShuttleBookingModal key={selected?.id ?? 'no-route'} isOpen={open}
                shuttle={selected} onClose={() => setOpen(false)} />
        </>
    );
}
