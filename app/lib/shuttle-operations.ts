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
    if (!input.route.trim() || /[\r\n]/.test(input.route) || input.route.split('→').some(part => !part.trim()) || !/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !input.time || !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(input.time) || !input.passengers || !Number.isInteger(input.passengers) || input.passengers < 1) return null;
    // Use only route metadata, never a customer object or freeform booking details.
    const message = `Hola, quisiera consultar disponibilidad para el siguiente viaje:\nRuta: ${input.route}\nFecha: ${input.date}\nSalida: ${input.time}\nPasajeros: ${input.passengers}\n\n¿Me podrían confirmar disponibilidad, tarifa neta por persona o grupo según corresponda y punto de salida, por favor? Muchas gracias.`;
    const number = input.mayaWhatsapp?.replace(/[^\d]/g, '');
    const provider = (input.providerName ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
    const usesDefault = !provider || provider === 'agencia central atitlan' || /^(?:maya travels?|maya tzutujil)(?: tzutujil)?$/.test(provider);
    const target = usesDefault && /^502\d{8}$/.test(number ?? '') ? number : '';
    return `https://wa.me/${target ?? ''}?text=${encodeURIComponent(message)}`;
}
