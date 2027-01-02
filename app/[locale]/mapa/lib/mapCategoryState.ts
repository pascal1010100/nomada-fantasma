import { CATEGORIES, type CategoryKey } from '../constants';

const ALL_CATS = CATEGORIES.map(category => category.key);
export const QUICK_CATS = ['banco', 'puerto', 'salud'] as const;
export type QuickCategory = (typeof QUICK_CATS)[number];
export const MAP_GHOST_CLEAR_SELECTION_EVENT = 'nf:map-ghost-clear-selection';
export const MAP_QUICK_FOCUS_EVENT = 'nf:map-quick-focus';
type SearchParamsLike = { get(name: string): string | null };

export function parseCatsFromParams(params: SearchParamsLike): Set<CategoryKey> {
  const value = params.get('cats');
  if (value == null) return allMapCategories();
  const values = new Set(value.split(',').map(item => item.trim()));
  return new Set(ALL_CATS.filter(category => values.has(category)));
}
export const allMapCategories = () => new Set<CategoryKey>(ALL_CATS);
export const isAllMapCategories = (categories: ReadonlySet<CategoryKey>) => ALL_CATS.every(category => categories.has(category));

export function writeCatsToUrl(url: URL, categories: ReadonlySet<CategoryKey>) {
  const next = new URL(url);
  const valid = ALL_CATS.filter(category => categories.has(category));
  if (valid.length === ALL_CATS.length) next.searchParams.delete('cats');
  else next.searchParams.set('cats', valid.join(','));
  return next;
}

/** Quick focus is distinct from the full filter checklist. Default all is not
 * a selected quick focus; removing the last quick focus returns to all. */
export function nextQuickCategories(categories: ReadonlySet<CategoryKey>, key: QuickCategory): Set<CategoryKey> {
  if (isAllMapCategories(categories)) return new Set([key]);
  const next = new Set(categories);
  if (next.has(key)) next.delete(key); else next.add(key);
  return next.size ? next : allMapCategories();
}
