import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ShuttleRoute } from '@/types/shuttle';
import es from '@/messages/es.json';
import en from '@/messages/en.json';
import ShuttleBookingModal from './ShuttleBookingModal';
import { recordShuttleLead } from '@/app/lib/public-analytics';

vi.mock('../../../lib/analytics',()=>({trackEvent:vi.fn()}));
vi.mock('@/app/lib/public-analytics',()=>({recordShuttleLead:vi.fn()}));
const route: ShuttleRoute={id:'san-pedro-chichi-market',origin:'San Pedro La Laguna',destination:'Chichicastenango (Market)',price:245,finalPrice:true,schedule:['Solo jueves y domingos: 07:30 → 09:45 | regreso 14:00 → 16:00'],duration:'Día completo',image:'',type:'shared',description:'4 h en mercado. Solo transporte, no incluye guía. Regreso desde el punto de llegada. Punto de encuentro confirmado con la reserva.'};
function open(locale:'es'|'en', shuttle=route){return render(<NextIntlClientProvider locale={locale} messages={locale==='es'?es:en} timeZone="America/Guatemala"><ShuttleBookingModal isOpen onClose={()=>{}} shuttle={shuttle}/></NextIntlClientProvider>)}
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.clearAllMocks()});
describe('shuttle form, no actual requests sent',()=>{
    it.each(['es','en'] as const)('shows a live all-inclusive price and pending meeting point in %s',locale=>{
        open(locale);
        expect(screen.getByText('Q245')).toBeTruthy();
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
        await waitFor(()=>expect(recordShuttleLead).toHaveBeenCalledExactlyOnceWith('san-pedro-lanquin-night'));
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
});
