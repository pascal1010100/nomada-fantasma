import { readReviewNotes, shuttleSnapshot } from './payment-review';

type ReviewRow = Parameters<typeof shuttleSnapshot>[0] & { admin_notes?: string | null };
export type ShuttleEmailItinerary = {
  pickupTime?: string;
  pickupLocation?: string;
  requestedDeparture?: string;
  connection?: string;
  dropoff?: string;
};

/** Read a historical approved review without re-pricing it or treating expiry as invalidating paid logistics. */
export function reviewedShuttleEmailItinerary(row: ReviewRow, notes: string | null | undefined = row.admin_notes): ShuttleEmailItinerary | undefined {
  const record = readReviewNotes(notes);
  if (!record || record.snapshot !== shuttleSnapshot(row)) return undefined;
  const clocks = [...new Set((row.travel_time ?? '').match(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/g) ?? [])];
  return {
    pickupTime: record.pickupTime,
    pickupLocation: row.pickup_location || undefined,
    // Requested departure is a reference only; it is not a confirmed departure.
    requestedDeparture: clocks.length === 1 ? clocks[0] : undefined,
    connection: record.connection,
    dropoff: record.dropoff,
  };
}

export function formatShuttleMailItinerary(details: ShuttleEmailItinerary | undefined, locale: string, final = false): string {
  if (!details) return '';
  const en = locale.startsWith('en');
  const lines: string[] = [];
  if (details.pickupTime) lines.push((en ? 'Confirmed pickup time' : 'Hora de recogida confirmada') + ': ' + details.pickupTime + (en ? ' (Guatemala local time)' : ' (hora de Guatemala)'));
  if (details.pickupLocation) lines.push((en ? 'Pickup location' : 'Punto de recogida') + ': ' + details.pickupLocation);
  if (!final && details.requestedDeparture && !details.pickupTime) lines.push((en ? 'Requested departure (reference)' : 'Salida solicitada (referencia)') + ': ' + details.requestedDeparture);
  if (details.connection) lines.push((en ? 'Onward transfer' : 'Conexión') + ': ' + details.connection);
  if (details.dropoff) lines.push((en ? 'Final drop-off' : 'Destino final') + ': ' + details.dropoff);
  return lines.map(line => '• ' + line).join('\n');
}
