import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ShuttleConfirmationEmail from '../components/emails/ShuttleConfirmationEmail';
import ShuttleAdminNotification from '../components/emails/ShuttleAdminNotification';
import { buildCustomerActionEmail } from './email';
import { makeReviewRecord, writeReviewNotes } from './payment-review';
import { reviewedShuttleEmailItinerary } from './shuttle-email-itinerary';
import es from '../../messages/es.json';
import en from '../../messages/en.json';

const row = { route_origin: 'San Pedro', route_destination: 'Lanquín', travel_date: '2099-01-01', travel_time: 'Directo (noche) 09:00', passengers: 2, pickup_location: 'Hotel Test', type: 'shared', price: 425 };
const checkout = 'https://app.recurrente.com/s/guateraw-travel/shuttle-fixture';
const common = {customerName:'Test traveler',kind:'shuttle' as const,serviceName:'San Pedro → Lanquín',date:row.travel_date,travelers:2,requestId:'test-id'};
const t = (locale:'es'|'en') => (key:string,values?:Record<string,string|number>) => Object.entries(values ?? {}).reduce((text,[name,value])=>text.replaceAll('{'+name+'}',String(value)), (locale==='es'?es.ShuttleEmail:en.ShuttleEmail)[key as keyof typeof es.ShuttleEmail] ?? key);
describe('future shuttle transactional mail',()=>{
  it.each(['es','en'] as const)('initial %s receipt is a request, not a price or confirmation',locale=>{
    const html=renderToStaticMarkup(<ShuttleConfirmationEmail bookingId="test-id" customerName="Test traveler" origin="San Pedro" destination="Lanquín" travelDate={row.travel_date} travelTime={row.travel_time} passengers={2} pickupLocation="Hotel Test" type="shared" price={425} t={t(locale)} locale={locale}/>);
    expect(html).not.toMatch(/425\.00|850\.00|Directo \(noche\)/);
    expect(html).toContain('09:00');
    expect(html).toContain(locale==='es'?'importe final':'final total');
    expect(html).toContain(locale==='es'?'no hay un pago ni una reserva confirmada':'No payment has been made');
  });
  it.each(['es','en'] as const)('availability %s speaks as Nómada without agency or operator wording',locale=>{
    const html=renderToStaticMarkup(buildCustomerActionEmail({...common,template:'availability_confirmed',locale,confirmedDepartureTime:'20:00'}).react);
    expect(html).toContain(locale==='es'?'Confirmamos disponibilidad para tu viaje.':'We have confirmed availability for your requested trip.');
    expect(html).not.toMatch(/agencia|operator|proveedor|commission|comisi[oó]n/i);
    expect(html).toContain('20:00');
  });
  it.each([['es',952],['en',952],['es',784],['en',784]] as const)('payment %s shows approved %d only, no re-pricing', (locale,total)=>{
    const base=total===952?850:700;
    const record=makeReviewRecord(row,checkout,{base,fee:total-base,total},{pickupTime:'20:00',connection:'Antigua 15:00',dropoff:'Terminal Test'})!;
    const itinerary=reviewedShuttleEmailItinerary(row,writeReviewNotes(null,record));
    const html=renderToStaticMarkup(buildCustomerActionEmail({...common,template:'payment_instructions',locale,price:record.quote.total,priceLabelOverride:locale==='es'?'Total a pagar':'Total to pay',reviewedItinerary:itinerary,paymentOptions:[{title:'Recurrente',details:[],ctaLabel:'Review',ctaHref:'https://nomadafantasma.com/payment/en#test',isPrimary:true}]}).react);
    expect(html.match(new RegExp(total+'\\.00','g'))).toHaveLength(1);
    expect(html).not.toMatch(/850\.00|700\.00|recargo|card fee|12%|09:00|agencia|operator/i);
    for (const term of ['20:00','Hotel Test','Antigua 15:00','Terminal Test']) expect(html).toContain(term);
    expect(html).toContain(locale==='es'?'aseguraremos tus cupos':'secure your booking');
  });
  it.each(['es','en'] as const)('final %s uses actual Q336 and saved pickup; never requested departure',locale=>{
    const quote={base:300,fee:36,total:336};
    const record=makeReviewRecord(row,checkout,quote,{pickupTime:'20:00',connection:'Antigua',dropoff:'Terminal Test'})!;
    const notes=writeReviewNotes(null,record);
    const itinerary=reviewedShuttleEmailItinerary(row,notes);
    const html=renderToStaticMarkup(buildCustomerActionEmail({...common,template:'booking_confirmed',locale,price:336,priceLabelOverride:locale==='es'?'Total pagado':'Total paid',reviewedItinerary:itinerary,travelTime:row.travel_time,pickupLocation:row.pickup_location}).react);
    expect(html).toContain('336.00');
    expect(html).not.toMatch(/300\.00|09:00|Total a pagar|Total to pay/);
    expect(html).toContain('20:00');
    expect(html).toContain('Hotel Test');
    expect(html).toContain(locale==='es'?'cupos están asegurados':'booking is secured');
    expect(reviewedShuttleEmailItinerary({...row,travel_time:'21:00'},notes)).toBeUndefined();
    expect(reviewedShuttleEmailItinerary({...row,pickup_location:'Changed hotel'},notes)).toBeUndefined();
    const historical=renderToStaticMarkup(buildCustomerActionEmail({...common,template:'booking_confirmed',locale,price:336,travelTime:'09:00',pickupLocation:'Unverified hotel'}).react);
    expect(historical).not.toMatch(/09:00|Unverified hotel/);
  });
  it('internal receipt uses local Guatemala timestamp and retains internal estimate',()=>{
    const html=renderToStaticMarkup(<ShuttleAdminNotification bookingId="test-id" customerName="Test traveler" customerEmail="test@example.net" origin="San Pedro" destination="Lanquín" travelDate={row.travel_date} travelTime="09:00" passengers={2} pickupLocation="Hotel Test" type="shared" price={425} createdAt="2026-12-28T19:32:00Z" />);
    expect(html).toContain('13:32');
    expect(html).toContain('hora de Guatemala');
    expect(html).toContain('Referencia interna estimada');
    expect(html).toContain('850.00');
  });
});
