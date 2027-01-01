import { describe, expect, it } from 'vitest';
import es from '@/messages/es.json';
import en from '@/messages/en.json';

describe('plain public booking copy', () => {
  it.each([['es',es],['en',en]] as const)('keeps the traveler-facing price and request copy plain in %s',(locale,messages)=>{
    const modal=messages.Shuttles.modal;
    expect(modal.totalFinal).toBe(locale==='es'?'Total del viaje':'Trip total');
    expect(modal.priceFinalNote).toBe(locale==='es'?'No pagas al enviar la solicitud.':'No payment is due when you request.');
    expect(modal.successTitle).toBe(locale==='es'?'Solicitud recibida':'Request received');
    expect(modal.successSubDesc).toMatch(locale==='es'?/aún no está confirmada/:/is not confirmed yet/);
    expect(messages.ReservationConfirmation.paymentMethodDesc).toMatch(locale==='es'?/importe final.*confirmar disponibilidad/:/final total.*confirming availability/);
    expect(JSON.stringify([modal,messages.About,messages.ReservationConfirmation.paymentMethodDesc])).not.toMatch(/comisiones|commission|recargo con tarjeta|card fee|fees included|administrative fee|recargo administrativo|operational confirmation|\b(?:operator|operador|operadores|proveedor)\b/i);
  });
});
