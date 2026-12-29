import { describe, expect, it } from 'vitest';
import { agencyDepartureTime, buildAgencyAvailabilityLink, shuttleOperationsRecipients } from './shuttle-operations';
describe('shuttle operations', () => {
  it('deduplicates configured internal alerts and excludes customer', () => {
    expect(shuttleOperationsRecipients('A@example.com,b@example.com, A@example.com, client@example.com,broken', 'fallback@example.com', 'CLIENT@example.com')).toEqual(['a@example.com','b@example.com']);
  });
  it('keeps manual fallback and rejects incomplete trips', () => {
    expect(shuttleOperationsRecipients(undefined, 'ops@example.com', 'client@example.com')).toEqual(['ops@example.com']);
    expect(buildAgencyAvailabilityLink({ route: 'A → B', date: '2027-01-01', time: null, passengers: 2 })).toContain('Horario%20por%20confirmar');
    expect(buildAgencyAvailabilityLink({ route: 'A → B', date: '2027-01-01', time: null, passengers: null })).toBeNull();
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
    expect(new URL(buildAgencyAvailabilityLink({...input, time: 'Por confirmar'})!).searchParams.get('text')).toContain('Salida: Horario por confirmar');
  });
  it('extracts the first departure in catalog itineraries, not arrival or connection', () => {
    const night = 'Directo (noche): San Pedro 8:00 PM → Lanquín 6:30 AM (día siguiente)';
    const joined = 'Opción 2: San Pedro → Antigua 9:30 AM → 1:30 PM | Antigua → Guatemala 2:45 PM → 4:00 PM';
    expect(agencyDepartureTime(night)).toBe('20:00');
    expect(agencyDepartureTime(joined)).toBe('09:30');
    expect(agencyDepartureTime('14:30')).toBe('14:30');
    expect(agencyDepartureTime('08:15:00')).toBe('08:15');
    expect(agencyDepartureTime('23:99')).toBeNull();
    expect(agencyDepartureTime('9:00 AM / 2:00 PM')).toBeNull();
    const input = { route: 'San Pedro → Lanquín', date: '2027-01-02', time: night, passengers: 2, mayaWhatsapp: '50255551234' };
    const message = new URL(buildAgencyAvailabilityLink(input)!).searchParams.get('text');
    expect(message).toContain('Salida: 20:00');
    expect(message).not.toContain('6:30');
    const fallback = new URL(buildAgencyAvailabilityLink({...input, time: 'Nota privada: test@example.com, llamar 09:00'})!).searchParams.get('text');
    expect(fallback).toContain('Salida: Horario por confirmar');
    expect(fallback).not.toContain('test@example.com');
    expect(fallback).not.toContain('Nota privada');
  });
});