'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { GhostGuidePageData } from '@/app/lib/ghost-guide';

// Only explicitly selected public page data enters this context. No new fetches,
// URL query strings, reservation IDs, visitor details or persistence.
const GuideContext = createContext<{
  data: GhostGuidePageData | null;
  register: (data: GhostGuidePageData) => () => void;
} | null>(null);

export function GhostGuideProvider({ children }: { children: ReactNode }) {
  const [entry, setEntry] = useState<{ data: GhostGuidePageData; token: symbol } | null>(null);
  const register = useCallback((data: GhostGuidePageData) => {
    const token = Symbol();
    setEntry({ data, token });
    return () => setEntry(current => current?.token === token ? null : current);
  }, []);
  const value = useMemo(() => ({ data: entry?.data ?? null, register }), [entry, register]);
  return <GuideContext.Provider value={value}>{children}</GuideContext.Provider>;
}

export function GhostGuidePageRegistration({ data }: { data: GhostGuidePageData }) {
  const register = useContext(GuideContext)?.register;
  useEffect(() => register?.(data), [register, data]);
  return null;
}

export function useGhostGuidePage() {
  return useContext(GuideContext)?.data ?? null;
}
