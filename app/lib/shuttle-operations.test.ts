import { describe, expect, it } from 'vitest';
import { buildAgencyAvailabilityLink, shuttleOperationsRecipients } from './shuttle-operations';
describe('shuttle operations', () => {
  it('deduplicates configured internal alerts and excludes customer', () => {
    expect(shuttleOperationsRecipients('A@example.com,b@example.com, A@example.com, client@example.com,broken', 'fallback@example.com', 'CLIENT@example.com')).toEqual(['a@example.com','b@example.com']);
  });
  it('keeps manual fallback and rejects incomplete trips', () => {
    expect(shuttleOperationsRecipients(undefined, 'ops@example.com', 'client@example.com')).toEqual(['ops@example.com']);
    expect(buildAgencyAvailabilityLink({ route: 'A → B', date: '2027-01-01', time: null, passengers: 2 })).toBeNull();
  });
  it('only shares route date time and passengers; selects verified default or assigned Maya', () => {
    const input = { route: 'San Pedro → Lanquín', date: '2027-01-02', time: '20:00', passengers: 2, providerName: 'Maya Travels', mayaWhatsapp: '+502 5555 1234' };
    const url = new URL(buildAgencyAvailabilityLink(input)!);
    expect(url.pathname).toBe('/50255551234');
    expect(url.searchParams.get('text')).toBe('Hola, quisiera consultar disponibilidad para el siguiente viaje:\nRuta: San Pedro → Lanquín\nFecha: 2027-01-02\nSalida: 20:00\nPasajeros: 2\n\n¿Me podrían confirmar disponibilidad, tarifa neta por persona o grupo según corresponda y punto de salida, por favor? Muchas gracias.');
    expect(new URL(buildAgencyAvailabilityLink({...input, providerName: null})!).pathname).toBe('/50255551234');
    expect(new URL(buildAgencyAvailabilityLink({...input, providerName: 'Agencia Central Atitlán'})!).pathname).toBe('/50255551234');
    expect(new URL(buildAgencyAvailabilityLink({...input, providerName: 'Maya Adventure'})!).pathname).toBe('/');
    expect(new URL(buildAgencyAvailabilityLink({...input, providerName: 'Otra Agencia'})!).pathname).toBe('/');
    expect(new URL(buildAgencyAvailabilityLink({...input, mayaWhatsapp: undefined})!).pathname).toBe('/');
    expect(new URL(buildAgencyAvailabilityLink({...input, mayaWhatsapp: 'invalid'})!).pathname).toBe('/');
    expect(buildAgencyAvailabilityLink({...input, time: 'Por confirmar'})).toBeNull();
  });
});