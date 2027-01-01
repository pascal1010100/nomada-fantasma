import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { StrictMode } from 'react';
import type { ShuttleRoute } from '@/types/shuttle';
import es from '@/messages/es.json';
import en from '@/messages/en.json';
import ShuttleBookingModal from './ShuttleBookingModal';
import ShuttleCard from './ShuttleCard';
import { recordGhostAvailabilityOpen, recordShuttleLead, type RequestOrigin } from '@/app/lib/public-analytics';

vi.mock('../../../lib/analytics',()=>({trackEvent:vi.fn()}));
vi.mock('@/app/lib/public-analytics',()=>({recordShuttleLead:vi.fn(),recordGhostAvailabilityOpen:vi.fn()}));
const route: ShuttleRoute={id:'san-pedro-chichi-market',origin:'San Pedro La Laguna',destination:'Chichicastenango (Market)',price:245,finalPrice:true,schedule:['Solo jueves y domingos: 07:30 → 09:45 | regreso 14:00 → 16:00'],duration:'Día completo',image:'',type:'shared',description:'4 h en mercado. Solo transporte, no incluye guía. Regreso desde el punto de llegada. Punto de encuentro confirmado con la reserva.'};
function open(locale:'es'|'en', shuttle=route, origin:RequestOrigin='direct'){return render(<StrictMode><NextIntlClientProvider locale={locale} messages={locale==='es'?es:en} timeZone="America/Guatemala"><ShuttleBookingModal isOpen onClose={()=>{}} shuttle={shuttle} analyticsOrigin={origin}/></NextIntlClientProvider></StrictMode>)}
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.clearAllMocks()});
describe('public shuttle card and form, no actual requests sent',()=>{
    it.each(['es','en'] as const)('shows a final price without explaining commission on the card in %s',locale=>{
        const {container}=render(<NextIntlClientProvider locale={locale} messages={locale==='es'?es:en} timeZone="America/Guatemala"><ShuttleCard shuttle={route} onBook={()=>{}} /></NextIntlClientProvider>);
        expect(screen.getByText(locale==='es'?'Precio final':'Final price')).toBeTruthy();
        expect(screen.getByText('Q245')).toBeTruthy();
        expect(screen.getByText(locale==='es'?'Confirmamos disponibilidad antes del pago.':'We confirm availability before payment.')).toBeTruthy();
        expect(container.textContent).not.toMatch(/comisiones|commissions|fees included|recargo|surcharge/i);
    });
    it.each(['es','en'] as const)('renders the pilot itinerary with its real price and original booking object in %s',locale=>{
        const night: ShuttleRoute={...route,id:'san-pedro-lanquin-night',destination:'Lanquín (Semuc Champey)',price:545,duration:'10.5 horas',schedule:['20:00 → 06:30 (día siguiente)'],description:'Diario. Salida Talanquera, sin recogida de hotel. Paso por Antigua sin cambio de unidad; llegada al estacionamiento de buses.'};
        const book=vi.fn();
        const {container,rerender}=render(<NextIntlClientProvider locale={locale} messages={locale==='es'?es:en} timeZone="America/Guatemala"><ShuttleCard shuttle={night} showRouteLink={false} onBook={book} /></NextIntlClientProvider>);
        expect(container.querySelector('[data-shuttle-journey="overnight"]')).toBeTruthy();
        expect(screen.getByText('Q545')).toBeTruthy();
        expect(screen.getByText('20:00')).toBeTruthy();
        expect(screen.getByText('06:30')).toBeTruthy();
        expect(screen.getByText(locale==='es'?'Sin cambio de vehículo':'No vehicle change')).toBeTruthy();
        fireEvent.click(screen.getByRole('button',{name:locale==='es'?'Solicitar reserva':'Request booking'}));
        expect(book).toHaveBeenCalledWith(night);
        rerender(<NextIntlClientProvider locale={locale} messages={locale==='es'?es:en} timeZone="America/Guatemala"><ShuttleCard shuttle={{...night,description:'Changed'}} showRouteLink={false} onBook={book} /></NextIntlClientProvider>);
        expect(container.querySelector('[data-shuttle-journey]')).toBeNull();
    });
    it.each(['es','en'] as const)('renders all detail variants in a readable journey layout without changing booking payload in %s',locale=>{
        const sample: ShuttleRoute={...route,id:'catalog-guatemala-sp',origin:'Ciudad de Guatemala / Aeropuerto',destination:'San Pedro La Laguna',price:400,schedule:['05:00 → 08:30','10:30 → 12:00 Antigua | 14:00 → 18:00 San Pedro']};
        const book=vi.fn();
        const {container}=render(<NextIntlClientProvider locale={locale} messages={locale==='es'?es:en} timeZone="America/Guatemala"><ShuttleCard shuttle={sample} showRouteLink={false} onBook={book}/></NextIntlClientProvider>);
        expect(container.querySelector('[data-shuttle-detail="true"]')).toBeTruthy();
        expect(container.querySelectorAll('[data-shuttle-simple-schedule]')).toHaveLength(1);
        expect(screen.getByText('Q400')).toBeTruthy();
        expect(screen.getByText(/10:30 → 12:00 Antigua/)).toBeTruthy();
        expect(screen.getByText(/14:00 → 18:00 San Pedro/)).toBeTruthy();
        expect(container.textContent).not.toMatch(/No vehicle change|Sin cambio de vehículo/);
        fireEvent.click(screen.getByRole('button',{name:locale==='es'?'Solicitar reserva':'Request booking'}));
        expect(book).toHaveBeenCalledWith(sample);
    });
    it.each(['es','en'] as const)('shows a live all-inclusive price and pending meeting point in %s',locale=>{
        open(locale);
        expect(screen.getByText('Q245')).toBeTruthy();
        expect(screen.getByText(locale==='es'?'No pagas al enviar la solicitud.':'No payment is due when you request.')).toBeTruthy();
        expect(screen.getByRole('dialog').textContent).not.toMatch(/comisiones|commissions|fees included|recargo|surcharge/i);
        fireEvent.change(screen.getByLabelText(locale==='es'?'Pasajeros':'Passengers'),{target:{value:'2'}});
        expect(screen.getByText('Q490')).toBeTruthy();
        expect(screen.getByText(locale==='es'?'Q245 × 2 pasajeros':'Q245 × 2 passengers')).toBeTruthy();
        expect(screen.getByText(locale==='es'?'Por confirmar':'To be confirmed')).toBeTruthy();
        expect(screen.queryByLabelText(locale==='es'?'Lugar de Recogida':'Pickup Location')).toBeNull();
    });
    it('sends the published fixed point and original unit price to a mocked request',async()=>{
        const fetchMock=vi.fn().mockResolvedValue({ok:true,json:async()=>({email:{status:'not_requested'}})});
        vi.stubGlobal('fetch',fetchMock);
        open('es',{...route,id:'san-pedro-lanquin-night',price:545,destination:'Lanquín',description:'Diario. Salida Talanquera, sin recogida de hotel. Paso por Antigua sin cambio de unidad; llegada al estacionamiento de buses.',schedule:['20:00 → 06:30']});
        expect(screen.getByText('Talanquera, San Pedro La Laguna')).toBeTruthy();
        expect((screen.getByLabelText('Hora') as HTMLSelectElement).value).toBe('20:00 → 06:30');
        fireEvent.change(screen.getByLabelText('Nombre Completo'),{target:{value:'QA Visitante'}});
        fireEvent.change(screen.getByLabelText('Email de Contacto'),{target:{value:'qa@example.invalid'}});
        fireEvent.change(screen.getByLabelText('WhatsApp'),{target:{value:'50200000000'}});
        fireEvent.change(screen.getByLabelText('Fecha del Viaje'),{target:{value:'2099-05-03'}});
        fireEvent.change(screen.getByLabelText('Pasajeros'),{target:{value:'2'}});
        fireEvent.submit(screen.getByRole('button',{name:'Solicitar Reserva'}).closest('form')!);
        await waitFor(()=>expect(fetchMock).toHaveBeenCalledTimes(1));
        const body=JSON.parse(fetchMock.mock.calls[0][1].body);
        expect(body).toMatchObject({routeId:'san-pedro-lanquin-night',displayedUnitPrice:545,passengers:2,time:'20:00 → 06:30',pickupLocation:'Talanquera, San Pedro La Laguna'});
        expect(body).not.toHaveProperty('total');
        await waitFor(()=>expect(recordShuttleLead).toHaveBeenCalledExactlyOnceWith('san-pedro-lanquin-night','direct'));
        expect(screen.getByText('Solicitud recibida')).toBeTruthy();
        expect(screen.getByRole('dialog').textContent).toContain('Tu reserva aún no está confirmada.');
    });
    it('keeps multiple departures unselected',()=>{
        open('en',{...route,schedule:['08:00 → 11:00','13:00 → 16:00']});
        expect((screen.getByLabelText('Time') as HTMLSelectElement).value).toBe('');
    });
    it('requires an address on genuine pickup routes and respects minimum group size',()=>{
        open('es',{...route,id:'catalog-sp-monterrico',price:550,description:'Recogida en hoteles céntricos.'});
        expect((screen.getByLabelText('Lugar de Recogida') as HTMLInputElement).required).toBe(true);
        expect((screen.getByLabelText('Pasajeros') as HTMLSelectElement).value).toBe('3');
        expect(screen.getByText('Q1,650')).toBeTruthy();
    });
    it('attributes a Ghost modal once, records no failed attempt and never duplicates the existing lead on success',async()=>{
        const fetchMock=vi.fn()
            .mockResolvedValueOnce({ok:false,json:async()=>({error:'QA temporary failure'})})
            .mockResolvedValue({ok:true,json:async()=>({email:{status:'not_requested'}})});
        vi.stubGlobal('fetch',fetchMock);
        const shuttle={...route,id:'san-pedro-lanquin-night',price:545,destination:'Lanquín',description:'Diario. Salida Talanquera, sin recogida de hotel.',schedule:['20:00 → 06:30']};
        open('es',shuttle,'ghost');
        expect(recordGhostAvailabilityOpen).toHaveBeenCalledTimes(1);
        expect(recordShuttleLead).not.toHaveBeenCalled();
        fireEvent.change(screen.getByLabelText('Nombre Completo'),{target:{value:'QA Visitante'}});
        fireEvent.change(screen.getByLabelText('Email de Contacto'),{target:{value:'qa@example.invalid'}});
        fireEvent.change(screen.getByLabelText('WhatsApp'),{target:{value:'50200000000'}});
        fireEvent.change(screen.getByLabelText('Fecha del Viaje'),{target:{value:'2099-05-03'}});
        const form=screen.getByRole('button',{name:'Solicitar Reserva'}).closest('form')!;
        fireEvent.submit(form);
        await waitFor(()=>expect(screen.getByText('QA temporary failure')).toBeTruthy());
        expect(recordShuttleLead).not.toHaveBeenCalled();
        // Two mocked responses in the same mounted modal must never create
        // two analytics leads. This does not change the booking API.
        fireEvent.submit(form);
        fireEvent.submit(form);
        await waitFor(()=>expect(fetchMock).toHaveBeenCalledTimes(3));
        await waitFor(()=>expect(recordShuttleLead).toHaveBeenCalledExactlyOnceWith('san-pedro-lanquin-night','ghost'));
        expect(recordGhostAvailabilityOpen).toHaveBeenCalledTimes(1);
    });

});
