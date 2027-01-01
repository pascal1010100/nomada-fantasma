import { describe, expect, it } from 'vitest';
import { parseSimpleSchedule } from './journeySchedule';
describe('published shuttle itinerary presentation',()=>{
    it('retains departure, arrival and explicit next-day qualifier',()=>{
        expect(parseSimpleSchedule('20:00 → 06:30 (día siguiente)')).toEqual({departure:'20:00',arrival:'06:30',qualifier:'(día siguiente)'});
        expect(parseSimpleSchedule('05:00 → 08:30')).toEqual({departure:'05:00',arrival:'08:30',qualifier:null});
        expect(parseSimpleSchedule('20:00 → 06:30')).toEqual({departure:'20:00',arrival:'06:30',qualifier:null});
    });
    it.each(['10:30 → 12:00 Antigua | 14:00 → 18:00 San Pedro','Solo jueves y domingos: 07:30 → 09:45 | regreso 14:00 → 16:00','Directo: 08:00 → 12:00','09:00 AM → 11:30 PM','25:00 → 06:99','Consultar horario'])('keeps complex or invalid schedule as original text: %s',s=>expect(parseSimpleSchedule(s)).toBeNull());
});
