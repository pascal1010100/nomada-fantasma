// A booking-received message is only relevant to a current, unconfirmed request.
function localBookingDate(now: Date): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Guatemala', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now);
    const read = (type: string) => parts.find(part => part.type === type)?.value ?? '';
    return `${read('year')}-${read('month')}-${read('day')}`;
}

export function notificationBlockReason(input: {
    status: unknown;
    serviceDate: unknown;
    recipientType: string;
    recipientEmail: string;
    customerEmail: unknown;
}, now = new Date()): string | null {
    if (input.status !== 'pending' && input.status !== 'processing') return 'Booking no longer awaits processing.';
    if (typeof input.serviceDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.serviceDate) ||
        input.serviceDate < localBookingDate(now)) return 'Booking date is missing or already past.';
    if (input.recipientType === 'customer' &&
        (typeof input.customerEmail !== 'string' || input.customerEmail.trim().toLowerCase() !== input.recipientEmail.trim().toLowerCase())) {
        return 'Customer recipient no longer matches the booking.';
    }
    return null;
}
