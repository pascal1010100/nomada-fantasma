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
  it.each([
    ['05:00 → 08:00','05:00'],
    ['05:00 → 08:00 Antigua | 09:00 → 10:30 Guatemala','05:00'],
    ['05:00 → 08:30 Antigua | día siguiente 03:30 → 17:00 Flores','05:00'],
    ['05:00 → 08:30 Antigua | 09:00 → 10:30 Guatemala | 11:30 → 18:00 Río Dulce','05:00'],
    ['05:00 → 06:00 km 148 | 06:00 → 09:30 Huehuetenango','05:00'],
    ['20:00 → 06:30 (día siguiente)','20:00'],
    ['20:00 → 06:30 (next day)','20:00'],
    ['Solo jueves y domingos: 07:30 → 09:45 | regreso 14:00 → 16:00','07:30'],
    ['Only Thu & Sun: 07:30 → 09:45 | return 14:00 → 16:00','07:30'],
    ['16:00 → 19:00 Antigua | 19:10 → 20:30 Guatemala | 21:00 → 06:00 (día siguiente)','16:00'],
  ])('uses exact first departure in 24-hour itinerary %s', (schedule, expected) => {
    expect(agencyDepartureTime(schedule)).toBe(expected);
    const message = new URL(buildAgencyAvailabilityLink({route:'A → B',date:'2027-01-02',time:schedule,passengers:2})!).searchParams.get('text');
    expect(message).toContain('Salida: '+expected);
    expect(message).not.toContain('Horario por confirmar');
  });
  it.each([
    '05:00 → 08:00 / 09:00 → 12:00',
    '05:00 → 08:00 o 09:00 → 12:00',
    '05:00 → 08:00 or 09:00 → 12:00',
    'Llegada 06:00 → 08:00',
    'Nota: 05:00 → 08:00',
    '05:00 AM → 08:00',
    '05:00 → 25:00',
    '05:00 → 08:00 Antigua | 09:99 → 10:30 Guatemala',
    '05:00 → 08:00 Antigua | alternativa 09:00 → 10:30 Guatemala',
    '05:00 → 08:00 Antigua |',
    '05:00 → 08:00\n09:00 → 12:00',
  ])('does not invent departure from ambiguous 24-hour input %s', schedule => {
    expect(agencyDepartureTime(schedule)).toBeNull();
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