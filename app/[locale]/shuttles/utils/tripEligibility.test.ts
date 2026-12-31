import { describe,it,expect } from 'vitest';
import { minimumShuttleDate,isPublishedOperatingDate,validShuttleTripSelection } from './tripEligibility';
import type { ShuttleRoute } from '@/types/shuttle';
const route:ShuttleRoute={id:'san-pedro-chichi-market',origin:'San Pedro',destination:'Chichicastenango',price:245,finalPrice:true,type:'shared',schedule:['07:30 → 09:45'],duration:'QA',image:''};
describe('guided shuttle trip eligibility',()=>{
 it('uses Guatemala calendar around midnight UTC',()=>{
   expect(minimumShuttleDate(new Date('2027-01-01T04:00:00Z'))).toBe('2027-01-01');
   expect(minimumShuttleDate(new Date('2027-01-01T06:00:00Z'))).toBe('2027-01-02');
 });
 it('accepts only Thu/Sun Chichi dates and validates real calendar dates',()=>{
   expect(isPublishedOperatingDate(route.id,'2027-01-07')).toBe(true);
   expect(isPublishedOperatingDate(route.id,'2027-01-10')).toBe(true);
   expect(isPublishedOperatingDate(route.id,'2027-01-08')).toBe(false);
   expect(isPublishedOperatingDate(route.id,'2027-02-30')).toBe(false);
 });
 it('never accepts stale schedule or passenger counts and enforces minimum date',()=>{
   const trip={date:'2027-01-07',time:route.schedule[0],passengers:2};
   expect(validShuttleTripSelection(route,trip,'2027-01-02')).toBe(true);
   expect(validShuttleTripSelection(route,{...trip,time:'12:00'},'2027-01-02')).toBe(false);
   expect(validShuttleTripSelection(route,{...trip,passengers:9},'2027-01-02')).toBe(false);
   expect(validShuttleTripSelection(route,trip,'2027-01-08')).toBe(false);
   expect(validShuttleTripSelection({...route,id:'catalog-sp-monterrico'},trip,'2027-01-02')).toBe(false);
 });
});
