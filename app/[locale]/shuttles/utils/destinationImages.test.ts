import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import catalog from '@/data/shuttles/expansion-review.json';
import { getDestinationImage } from './destinationImages';

describe('Destination artwork', () => {
    it('provides working local artwork for all 65 variants', () => {
        for (const candidate of catalog) {
            const image = getDestinationImage(candidate.destination);
            expect(image, candidate.destination).toMatch(/^\/images\/destinations\/.+\.svg$/);
            expect(existsSync(join(process.cwd(), 'public', image)), candidate.destination).toBe(true);
        }
    });
    it('reuses matching legacy art for renamed destinations', () => {
        expect(getDestinationImage('Río Dulce')).toBe(getDestinationImage('Río Dulce / Livingston'));
        expect(getDestinationImage('Ciudad de Guatemala (zona 7)')).toBe(getDestinationImage('Ciudad de Guatemala / Aeropuerto'));
        expect(getDestinationImage('San Pedro La Laguna')).not.toBe(getDestinationImage('Panajachel (Atitlán)'));
    });
});
