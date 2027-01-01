import { describe, expect, it } from 'vitest';
import es from '@/messages/es.json';
import en from '@/messages/en.json';
import references from '@/data/map/atitlan-reference-places.json';

describe('sourced public town guidance', () => {
  it('does not reintroduce the withdrawn Playa La Finca recommendation in either language', () => {
    for (const messages of [es, en]) {
      const town = messages.Data.routes['san-pedro'];
      expect(JSON.stringify(town)).not.toMatch(/la finca/i);
      expect(town.highlights).toHaveLength(4);
      expect(town.activities).toHaveLength(8);
    }
  });

  it('keeps the Santa Cruz ATM a dated reference rather than an operational promise', () => {
    const point = references.find(place => place.id === 'ref-santa-cruz-atm-cecap');
    expect(point?.townSlug).toBe('santa-cruz');
    expect(point?.category).toBe('banco');
    expect(es.Data.routes['santa-cruz'].services.atms).toEqual(['Cajero 5B · CECAP (referencia)']);
    expect(en.Data.routes['santa-cruz'].services.atms).toEqual(['5B ATM · CECAP (reference)']);
    expect(es.Data.routes['santa-cruz'].activities.join(' ')).toContain('sin confirmar');
    expect(en.Data.routes['santa-cruz'].activities.join(' ')).toContain('unconfirmed');
  });

  it('distinguishes docks by destination and does not present a health center as a hospital', () => {
    for (const messages of [es, en]) {
      const towns = messages.Data.routes;
      const pana = towns.panajachel;
      expect(pana.transportSchedule[0].route).toMatch(/Tzanjuyú.*Playa Pública/);
      expect(pana.services.essentials.join(' ')).not.toMatch(/hospital/i);
      expect(towns['san-pedro'].transportSchedule[0].times.join(' ')).toContain('Panajachel');
      expect(towns['san-pedro'].transportSchedule[1].times.join(' ')).toContain('Santiago');
      expect(towns['san-juan'].transportSchedule[1].times.join(' ')).toContain('Panajachel');
    }
  });
});
