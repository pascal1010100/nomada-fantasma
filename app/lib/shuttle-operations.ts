// Shuttle booking receipts go only to the customer and configured internal operators.
export function shuttleOperationsRecipients(config: string | undefined, fallback: string | undefined, customerEmail: string): string[] {
    const raw = config?.trim() || fallback?.trim() || 'operaciones@nomadafantasma.com';
    const customer = customerEmail.trim().toLowerCase();
    return [...new Set(raw.split(/[,;\n]/).map(email => email.trim().toLowerCase()).filter(email =>
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email !== customer))];
}

export function buildAgencyAvailabilityLink(input: {
    route: string; date: string; time: string | null; passengers: number | null;
    providerName?: string | null; mayaWhatsapp?: string;
}): string | null {
    if (!input.route.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !input.time || !input.passengers || input.passengers < 1) return null;
    // Use only route metadata, never a customer object or freeform booking details.
    const message = `Hola, ¿hay disponibilidad?\nRuta: ${input.route}\nFecha: ${input.date}\nHora: ${input.time}\nPasajeros: ${input.passengers}`;
    const number = input.mayaWhatsapp?.replace(/[^\d]/g, '');
    const target = /maya/i.test(input.providerName ?? '') && /^502\d{8}$/.test(number ?? '') ? number : '';
    return `https://wa.me/${target ?? ''}?text=${encodeURIComponent(message)}`;
}
