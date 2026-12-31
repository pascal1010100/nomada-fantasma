'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { GhostSearchIndex } from '@/app/lib/ghost-search';
import type { GhostGuidePageData } from '@/app/lib/ghost-guide';

// Only explicitly selected public page data enters this context. No new fetches,
// URL query strings, reservation IDs, visitor details or persistence.
const GuideContext = createContext<{
  data: GhostGuidePageData | null;
  searchIndex: GhostSearchIndex | null;
  setSearchIndex: (index: GhostSearchIndex) => void;
  register: (data: GhostGuidePageData) => () => void;
  booking: { pathname: string; open: () => void } | null;
  registerBooking: (pathname:string,open:()=>void) => () => void;
} | null>(null);

export function GhostGuideProvider({ children }: { children: ReactNode }) {
  const [searchIndex, setSearchIndex] = useState<GhostSearchIndex | null>(null);
  const [booking, setBooking] = useState<{ pathname:string; open:()=>void; token:symbol }|null>(null);
  const registerBooking=useCallback((pathname:string,open:()=>void)=>{
    const token=Symbol();
    setBooking({pathname,open,token});
    return ()=>setBooking(current=>current?.token===token?null:current);
  },[]);
  const [entry, setEntry] = useState<{ data: GhostGuidePageData; token: symbol } | null>(null);
  const register = useCallback((data: GhostGuidePageData) => {
    const token = Symbol();
    setEntry({ data, token });
    return () => setEntry(current => current?.token === token ? null : current);
  }, []);
  const value = useMemo(() => ({ data: entry?.data ?? null, register, searchIndex, setSearchIndex, booking, registerBooking }), [entry, register, searchIndex, booking, registerBooking]);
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

export function GhostSearchRegistration({ index }: { index: GhostSearchIndex }) {
  const setSearchIndex = useContext(GuideContext)?.setSearchIndex;
  useEffect(() => setSearchIndex?.(index), [setSearchIndex, index]);
  return null;
}
export function useGhostSearchIndex() { return useContext(GuideContext)?.searchIndex ?? null; }

/** Only a mounted one-service route registers an already-existing request modal. */
export function useRegisterGhostBooking(pathname:string,open:(()=>void)|null) {
  const register=useContext(GuideContext)?.registerBooking;
  useEffect(()=>open?register?.(pathname,open):undefined,[pathname,open,register]);
}
export function useGhostBooking(pathname:string) {
  const booking=useContext(GuideContext)?.booking;
  return booking?.pathname===pathname?booking.open:null;
}
