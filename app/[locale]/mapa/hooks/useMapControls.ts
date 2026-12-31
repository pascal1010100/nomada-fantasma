import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import type { CategoryKey } from '../constants';
import { allMapCategories, isAllMapCategories, MAP_QUICK_FOCUS_EVENT, nextQuickCategories, parseCatsFromParams, writeCatsToUrl, type QuickCategory } from '../lib/mapCategoryState';

export const useMapControls = () => {
  const searchParams = useSearchParams();
  const activeCats = useMemo(() => parseCatsFromParams(searchParams), [searchParams]);
  const allCats = isAllMapCategories(activeCats);

  // Read the current URL for each gesture, preserving any town, route, hash,
  // unrelated query parameters and existing history entry. Next synchronizes
  // useSearchParams with this native history update without a catalog refetch.
  const setCats = useCallback((categories: ReadonlySet<CategoryKey>) => {
    const current = new URL(window.location.href);
    const next = writeCatsToUrl(current, categories);
    if (next.href !== current.href) window.history.replaceState(null, '', next.pathname + next.search + next.hash);
  }, []);
  const toggleCat = useCallback((key: CategoryKey) => {
    const next = parseCatsFromParams(new URLSearchParams(window.location.search));
    if (next.has(key)) next.delete(key); else next.add(key);
    setCats(next);
  }, [setCats]);
  const toggleQuickCat = useCallback((key: QuickCategory) => {
    setCats(nextQuickCategories(parseCatsFromParams(new URLSearchParams(window.location.search)), key));
    // An explicit practical-category focus exits Nomad's Wi-Fi-only mode; do
    // not leave selected bank/dock filters silently hidden by another mode.
    window.dispatchEvent(new Event(MAP_QUICK_FOCUS_EVENT));
  }, [setCats]);
  const resetCats = useCallback(() => {
    setCats(allMapCategories());
    window.dispatchEvent(new Event(MAP_QUICK_FOCUS_EVENT));
  }, [setCats]);
  return { activeCats, allCats, toggleCat, setCats, toggleQuickCat, resetCats };
};
