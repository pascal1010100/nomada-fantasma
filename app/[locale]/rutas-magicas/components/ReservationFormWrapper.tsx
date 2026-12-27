'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import type { BookingOptionConfig as BookingOption } from '@/app/lib/tour-booking-options';
// Cargar el componente de forma dinámica con SSR deshabilitado
function ReservationFormLoading() {
  const t = useTranslations('Reservation');

  return (
    <div role="status" className="flex min-h-64 items-center justify-center rounded-2xl border border-border/70 bg-background/40 text-sm text-muted-foreground">
      <div className="motion-safe:animate-pulse">{t('loading')}</div>
    </div>
  );
}

const ReservationForm = dynamic(
  () => import('@/app/[locale]/rutas-magicas/components/ReservationForm'),
  {
    ssr: false,
    loading: () => <ReservationFormLoading />
  }
);

interface ReservationFormWrapperProps {
  tourId: string;
  catalogSlug?: string;
  quoteRequired?: boolean;
  tourName?: string;
  price: number;
  maxCapacity: number;
  minCapacity?: number;
  availableDays: string[];
  startTimes?: string[];
  pickupTime?: string;
  bookingOptions?: BookingOption[];
}

export default function ReservationFormWrapper({
  tourId,
  catalogSlug,
  quoteRequired,
  tourName,
  price,
  maxCapacity,
  minCapacity = 1,
  availableDays,
  startTimes = [],
  pickupTime,
  bookingOptions = [],
}: ReservationFormWrapperProps) {
  // Asegurarse de que availableDays y startTimes sean arrays
  const safeAvailableDays = Array.isArray(availableDays) ? availableDays : [];
  const safeStartTimes = Array.isArray(startTimes) ? startTimes : [];

  const defaultAvailableDays = safeAvailableDays.length > 0
    ? safeAvailableDays
    : ['Todos los días'];

  return (
    <div className="reservation-form-container min-w-0">
      <ReservationForm
        tourId={tourId}
        catalogSlug={catalogSlug}
        quoteRequired={quoteRequired}
        tourName={tourName}
        price={price}
        minCapacity={minCapacity}
        maxCapacity={maxCapacity || 10}
        availableDays={defaultAvailableDays}
        startTimes={safeStartTimes}
        pickupTime={pickupTime}
        bookingOptions={bookingOptions}
      />
    </div>
  );
}
