'use client';
import { useCallback, useState } from 'react';
import type { ShuttleRoute } from '@/types/shuttle';
import ShuttleCard from '../components/ShuttleCard';
import { useRegisterGhostBooking } from '@/app/components/GhostGuideContext';
import ShuttleBookingModal from '../components/ShuttleBookingModal';

export default function RouteBookingOptions({ routes, pathname }: { routes: ShuttleRoute[]; pathname: string }) {
    const [selected, setSelected] = useState<ShuttleRoute | null>(null);
    const [open, setOpen] = useState(false);
    const openOnlyService = useCallback(() => {
        if (routes.length !== 1) return;
        setSelected(routes[0]); setOpen(true);
    }, [routes]);
    useRegisterGhostBooking(pathname, routes.length === 1 ? openOnlyService : null);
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
