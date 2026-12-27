'use client';
import FilteredRoutes from './FilteredRoutes';
import type { Region, Route } from '../lib/types';
export default function FilteredRoutesWrapper(props:{routes:Route[];region?:Region;searchQuery?:string;onClearSearch?:()=>void;hasPartnerMatches?:boolean}) {
 return <FilteredRoutes {...props}/>;
}
