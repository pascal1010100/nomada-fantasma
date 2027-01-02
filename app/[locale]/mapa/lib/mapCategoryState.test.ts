import {describe,expect,it} from 'vitest';
import {allMapCategories,isAllMapCategories,nextQuickCategories,parseCatsFromParams,writeCatsToUrl} from './mapCategoryState';

describe('shared map categories',()=>{
 it('treats no filter as all, explicitly empty as empty, and ignores unknown categories',()=>{
  expect(isAllMapCategories(parseCatsFromParams(new URLSearchParams()))).toBe(true);
  expect(parseCatsFromParams(new URLSearchParams('cats='))).toEqual(new Set());
  expect(parseCatsFromParams(new URLSearchParams('cats=banco,puerto,bogus,banco'))).toEqual(new Set(['banco','puerto']));
 });
 it('focuses from all, adds/removes independently, and restores all after the last quick filter',()=>{
  const health=nextQuickCategories(allMapCategories(),'salud');expect(health).toEqual(new Set(['salud']));
  expect(isAllMapCategories(nextQuickCategories(health,'salud'))).toBe(true);
  const bank=nextQuickCategories(allMapCategories(),'banco');expect(bank).toEqual(new Set(['banco']));
  const both=nextQuickCategories(bank,'puerto');expect(both).toEqual(new Set(['banco','puerto']));
  const dock=nextQuickCategories(both,'banco');expect(dock).toEqual(new Set(['puerto']));
  expect(isAllMapCategories(nextQuickCategories(dock,'puerto'))).toBe(true);
  expect(nextQuickCategories(new Set(['wifi','banco']),'banco')).toEqual(new Set(['wifi']));
  expect(nextQuickCategories(new Set(['wifi']),'puerto')).toEqual(new Set(['wifi','puerto']));
 });
 it('rewrites only categories, retaining town, route, unrelated query and hash',()=>{
  const url=new URL('https://nomadafantasma.com/es/mapa?town=san-pedro&microRoute=sendero&utm_source=qa#map-viewport');
  const filtered=writeCatsToUrl(url,new Set(['puerto','banco']));
  expect(filtered.searchParams.get('cats')).toBe('banco,puerto');expect(filtered.searchParams.get('town')).toBe('san-pedro');expect(filtered.searchParams.get('microRoute')).toBe('sendero');expect(filtered.searchParams.get('utm_source')).toBe('qa');expect(filtered.hash).toBe('#map-viewport');
  expect(writeCatsToUrl(filtered,allMapCategories()).href).toBe(url.href);
 });
});
