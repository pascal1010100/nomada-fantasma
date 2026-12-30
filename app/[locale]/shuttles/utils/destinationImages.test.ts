import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { getDestinationImage, getDestinationPhoto } from './destinationImages';
import photos from '@/data/shuttles/destination-photos.json';

const destinations = [
  'Antigua Guatemala', 'Ciudad de Guatemala / Aeropuerto', 'El Paredón (Playa)',
  'Chichicastenango (Market)', 'Flores', 'Lanquín (Semuc Champey)',
  'Quetzaltenango (Xela)', 'Río Dulce', 'San Pedro La Laguna',
  'Panajachel (Atitlán)', 'Monterrico', 'Huehuetenango',
];

describe('verified destination photo assets', () => {
  it.each(destinations)('serves the named local destination and credits: %s', destination => {
    const photo = getDestinationPhoto(destination)!;
    expect(photo).not.toBeNull();
    expect(getDestinationImage(destination)).toBe(photo.src);
    expect(photo.src).toMatch(/\/images\/destinations\/photos\/.+\.webp$/);
    expect(existsSync('public' + photo.src)).toBe(true);
    expect(statSync('public' + photo.src).size).toBeLessThan(230_000);
    expect(photo.alt.es).toBeTruthy();
    expect(photo.alt.en).toBeTruthy();
    expect(photo.author).toBeTruthy();
    expect(photo.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    expect(photo.licenseUrl).toMatch(/^https:\/\/creativecommons\.org\//);
  });
  it('uses twelve distinct destination assets and does not substitute a different town', () => {
    expect(new Set(Object.values(photos).map(photo => photo.src)).size).toBe(12);
    expect(getDestinationPhoto('unknown')).toBeNull();
    expect(getDestinationImage('unknown')).toBe('/images/shuttles/default-shuttle.svg');
  });
});
