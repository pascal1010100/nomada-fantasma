import { useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { CategoryKey, CATEGORIES } from "../constants";

const ALL_CATS = CATEGORIES.map((c) => c.key);

type SearchParamsLike = { get(name: string): string | null };

const parseCatsFromParams = (sp: SearchParamsLike) => {
  const v = sp.get("cats");
  if (v == null) return new Set<CategoryKey>(ALL_CATS); // default: all
  if (v.trim() === "") return new Set<CategoryKey>();   // empty
  const raw = v.split(",").map((s) => s.trim());
  const valid = raw.filter((k): k is CategoryKey => (ALL_CATS as string[]).includes(k));
  return new Set<CategoryKey>(valid);
};

const setToSortedArray = (s: Set<CategoryKey>) => ALL_CATS.filter((k) => s.has(k));

export const useMapControls = () => {
  const searchParams = useSearchParams();

  const activeCats = useMemo(
    () => parseCatsFromParams(searchParams),
    [searchParams]
  );

  // Read the current URL for every action, not the previous React render.
  // The native history API is integrated with Next's useSearchParams; no
  // server catalog fetch is needed for a purely client-side filter.
  const setCats = useCallback((categories: ReadonlySet<CategoryKey>) => {
    const url = new URL(window.location.href);
    const arr = setToSortedArray(new Set(categories));
    if (arr.length === ALL_CATS.length) url.searchParams.delete("cats");
    else url.searchParams.set("cats", arr.join(","));
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, []);

  const toggleCat = useCallback((key: CategoryKey) => {
    const next = parseCatsFromParams(new URLSearchParams(window.location.search));
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setCats(next);
  }, [setCats]);

  return {
    activeCats,
    toggleCat,
    setCats,
  };
};
