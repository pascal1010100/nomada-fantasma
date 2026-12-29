import { describe, expect, it } from 'vitest';
import { lakeDirection } from './lake-directions';

describe('Lake Atitlán directions', () => {
  it('distinguishes arrivals, departures and other connections', () => {
    expect(lakeDirection({origin:'Ciudad de Guatemala / Aeropuerto',destination:'San Pedro La Laguna'})).toBe('arrival');
    expect(lakeDirection({origin:'Panajachel (Atitlán)',destination:'Lanquín (Semuc Champey)'})).toBe('departure');
    expect(lakeDirection({origin:'Antigua Guatemala',destination:'Ciudad de Guatemala / Aeropuerto'})).toBe('other');
    expect(lakeDirection({origin:'Panajachel (Atitlán)',destination:'San Pedro La Laguna'})).toBe('other');
  });
});
