import { describe, expect, it } from 'vitest';
import { getPickupPresentation, minimumShuttlePassengers, pickupForRequest, shuttlePriceSummary } from './bookingPresentation';

describe('public booking presentation', () => {
    it('uses exactly the final price already published, with no second commission', () => {
        expect(shuttlePriceSummary({ id:'san-pedro-chichi-market', type:'shared', price:245, finalPrice:true }, 2)).toEqual({ total:490, unit:245, perPerson:true, final:true });
        expect(shuttlePriceSummary({ id:'catalog-guatemala-sp', type:'shared', price:400, finalPrice:true }, 2)?.total).toBe(800);
        expect(shuttlePriceSummary({ id:'san-pedro-lanquin-night', type:'shared', price:545, finalPrice:true }, 3)?.total).toBe(1635);
    });
    it('never calls historical or unverified rates final and never invents a private quote',()=>{
        expect(shuttlePriceSummary({ id:'legacy', type:'shared', price:200 }, 2)?.final).toBe(false);
        expect(shuttlePriceSummary({ id:'custom-private', type:'private', price:0 }, 2)).toBeNull();
        expect(shuttlePriceSummary({ id:'unknown', type:'shared', price:NaN }, 1)).toBeNull();
    });
    it('uses fixed departure only when the published description confirms it', ()=>{
        const fixed=getPickupPresentation({ id:'san-pedro-lanquin-night', description:'Diario. Salida Talanquera, sin recogida de hotel. Paso por Antigua sin cambio de unidad; llegada al estacionamiento de buses.' });
        expect(fixed.kind).toBe('fixed');
        expect(pickupForRequest(fixed,'')).toBe('Talanquera, San Pedro La Laguna');
        const changed=getPickupPresentation({id:'san-pedro-lanquin-night',description:'Salida por confirmar'});
        expect(changed.kind).toBe('pending');
        expect(pickupForRequest(changed,'','en')).toBe('Meeting point to be confirmed');
    });
    it('distinguishes hotel pickup, drop-off only, and a pending meeting point',()=>{
        expect(getPickupPresentation({id:'catalog-antigua-guatemala',description:'Regular · Recogida en hoteles céntricos de Antigua.'})).toEqual({kind:'address'});
        expect(getPickupPresentation({id:'san-pedro-antigua',description:'Llegada al parqueo; no se deja en hoteles.'})).toEqual({kind:'pending'});
        expect(getPickupPresentation({id:'san-pedro-chichi-market',description:'Punto de encuentro confirmado con la reserva.'})).toEqual({kind:'pending'});
        expect(getPickupPresentation({id:'custom-private'})).toEqual({kind:'address'});
        expect(pickupForRequest({kind:'address'},' Hotel Real ')).toBe('Hotel Real');
        expect(pickupForRequest({kind:'fixed',location:'Frente a Socialtel Atitlán, Panajachel'},'','en')).toBe('Opposite Socialtel Atitlán, Panajachel');
    });
    it('starts at the same passenger minimum as the server',()=>{
        expect(minimumShuttlePassengers('catalog-sp-monterrico')).toBe(3);
        expect(minimumShuttlePassengers('catalog-chichi-xela')).toBe(2);
        expect(minimumShuttlePassengers('san-pedro-chichi-market')).toBe(1);
    });
});
