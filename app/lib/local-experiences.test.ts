import { describe, expect, it } from 'vitest';
import { LOCAL_EXPERIENCES, findLocalExperience, localExperienceRow, localExperienceHref, mergeLocalExperiences } from './local-experiences';
describe('native experiences', () => {
 it('places the three experiences in one town each', () => {
  expect(LOCAL_EXPERIENCES.map(e => [e.slug,e.town])).toEqual([['altitude-diver','san-pedro'],['learn-to-dive','san-pedro'],['santiago-adventure','santiago']]);
  expect(findLocalExperience('santiago-adventure','san-pedro')).toBeUndefined();
  expect(localExperienceHref(LOCAL_EXPERIENCES[2],'es')).toBe('/es/rutas-magicas/lago-atitlan/santiago/tours/santiago-adventure');
 });
 it('never publishes a price or duplicates database entries while seed is pending',()=>{
  const row=localExperienceRow(LOCAL_EXPERIENCES[0]); expect(row.price_min).toBeNull();
  expect(mergeLocalExperiences([row],'san-pedro')).toHaveLength(2);
  expect(mergeLocalExperiences([{...row,is_active:false}],'san-pedro').map(t=>t.slug)).toEqual(['learn-to-dive']);
 });
});
