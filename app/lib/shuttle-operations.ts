// Shuttle booking receipts go only to the customer and configured internal operators.
export function shuttleOperationsRecipients(config: string | undefined, fallback: string | undefined, customerEmail: string): string[] {
    const raw = config?.trim() || fallback?.trim() || 'operaciones@nomadafantasma.com';
    const customer = customerEmail.trim().toLowerCase();
    return [...new Set(raw.split(/[,;\n]/).map(email => email.trim().toLowerCase()).filter(email =>
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email !== customer))];
}

// Persisted catalog schedules can be an itinerary rather than a bare time.
export function agencyDepartureTime(value: string | null): string | null {
    const schedule = value?.trim();
    if (!schedule || /[\r\n]/.test(schedule)) return null;
    const clock = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.exec(schedule);
    if (clock) return clock[0].slice(0, 5);

    // Current structured catalog stores 24-hour ranges, sometimes multiple connected legs.
    // Parse each full leg, never just search for the first time in arbitrary notes.
    const firstLegPrefix = /^(?:(?:solo jueves y domingos|only thu\.?\s*&\s*sun\.?|only thursdays?\s+and\s+sundays?|directo(?:\s*\(noche\))?|direct(?:\s*\(overnight\))?|opci[oó]n\s+[a-z0-9]+|option\s+[a-z0-9]+)\s*:\s*)/i;
    const laterLegPrefix = /^(?:regreso|return|d[ií]a siguiente|next day)\s+/i;
    const range = /^((?:[01]\d|2[0-3]):[0-5]\d)\s*→\s*((?:[01]\d|2[0-3]):[0-5]\d)(?:\s+([A-Za-zÀ-ÖØ-öø-ÿ\u0300-\u036f0-9 .,'’()-]+))?$/;
    const ranges = schedule.split('|').map((leg, index) => {
        const text = leg.trim().replace(index === 0 ? firstLegPrefix : laterLegPrefix, '');
        const parsed = range.exec(text);
        const tail = parsed?.[3] ?? '';
        // No alternative departure, 12-hour AM/PM suffix, or unmatched text with another clock.
        return parsed && !/(?:^|\s)(?:o|or|AM|PM)(?=\s|$)/i.test(tail) ? parsed[1] : null;
    });
    if (ranges.length && ranges.every(value => value !== null)) return ranges[0];

    // Only interpret a single itinerary: its first 12-hour clock must lead to
    // the next leg/arrival, not be an arbitrary note or a choice of departures.
    const first = /\b(1[0-2]|0?[1-9]):([0-5]\d)\s*(AM|PM)\b/i.exec(schedule);
    if (!first) return null;
    const before = schedule.slice(0, first.index).trim();
    const after = schedule.slice(first.index + first[0].length);
    if (before && !/^(?:directo(?:\s*\([^)]*\))?|opci[oó]n\s+[A-Z0-9]+)\s*:/i.test(before)) return null;
    if (/\d{1,2}:\d{2}|\d{1,2}\s*(?:am|pm)\b|\/|\bo\s*$/i.test(before)) return null;
    if (!/^\s*→[^|\r\n]*?\b(?:1[0-2]|0?[1-9]):[0-5]\d\s*(?:AM|PM)\b/i.test(after)) return null;
    const hour = Number(first[1]) % 12 + (first[3].toUpperCase() === 'PM' ? 12 : 0);
    return String(hour).padStart(2, '0') + ':' + first[2];
}

export function buildAgencyAvailabilityLink(input: {
    route: string; date: string; time: string | null; passengers: number | null;
    providerName?: string | null; mayaWhatsapp?: string;
}): string | null {
    if (!input.route.trim() || /[\r\n]/.test(input.route) || input.route.split('→').some(part => !part.trim()) || !/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !input.passengers || !Number.isInteger(input.passengers) || input.passengers < 1) return null;
    const departure = agencyDepartureTime(input.time) ?? 'Horario por confirmar';
    // Use only route metadata, never a customer object or freeform booking details.
    const message = `Hola, quisiera consultar disponibilidad para el siguiente viaje:\nRuta: ${input.route}\nFecha: ${input.date}\nSalida: ${departure}\nPasajeros: ${input.passengers}\n\n¿Me podrían confirmar disponibilidad, tarifa neta por persona o grupo según corresponda y punto de salida${departure === 'Horario por confirmar' ? ', además del horario de salida' : ''}, por favor? Muchas gracias.`;
    const number = input.mayaWhatsapp?.replace(/[^\d]/g, '');
    const provider = (input.providerName ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
    const usesDefault = !provider || provider === 'agencia central atitlan' || /^(?:maya travels?|maya tzutujil)(?: tzutujil)?$/.test(provider);
    const target = usesDefault && /^502\d{8}$/.test(number ?? '') ? number : '';
    return `https://wa.me/${target ?? ''}?text=${encodeURIComponent(message)}`;
}
