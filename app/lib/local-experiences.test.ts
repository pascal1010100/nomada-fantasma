import { describe, expect, it } from 'vitest';
import { LOCAL_EXPERIENCES, findLocalExperience, localExperienceRow, localExperienceHref, mergeLocalExperiences, getLocalExperiencePayment, normalizeLocalExperienceProductUrl } from './local-experiences';
describe('native experiences', () => {
 it('places the three experiences in one town each', () => {
  expect(LOCAL_EXPERIENCES.map(e => [e.slug,e.town])).toEqual([['altitude-diver','san-pedro'],['learn-to-dive','san-pedro'],['santiago-adventure','santiago']]);
  expect(findLocalExperience('santiago-adventure','san-pedro')).toBeUndefined();
  expect(localExperienceHref(LOCAL_EXPERIENCES[2],'es')).toBe('/es/rutas-magicas/lago-atitlan/santiago/tours/santiago-adventure');
 });
 it('keeps legacy GTQ price fields empty and never duplicates catalogue entries while seed is pending',()=>{
  const row=localExperienceRow(LOCAL_EXPERIENCES[0]); expect(row.price_min).toBeNull();
  expect(mergeLocalExperiences([row],'san-pedro')).toHaveLength(2);
  expect(mergeLocalExperiences([{...row,is_active:false}],'san-pedro').map(t=>t.slug)).toEqual(['learn-to-dive']);
 });
 it('uses exact Recurrente USD product prices and no surcharge',()=>{
  expect(getLocalExperiencePayment(findLocalExperience('altitude-diver'),1)).toMatchObject({total:400,fee:0,currency:'USD',quantity:1});
  expect(getLocalExperiencePayment(findLocalExperience('learn-to-dive'),2)).toMatchObject({total:800,fee:0,quantity:2});
  expect(getLocalExperiencePayment(findLocalExperience('santiago-adventure'),2)).toMatchObject({total:120,fee:0,quantity:1});
  expect(getLocalExperiencePayment(findLocalExperience('santiago-adventure'),1)).toBeNull();
  expect(normalizeLocalExperienceProductUrl('https://app.recurrente.com/s/another/products/unknown')).toBeNull();
 });
});
