'use client';

import { useState } from 'react';
import { PAYMENT_LOCATION_LABELS, PAYMENT_LOCATIONS, type PaymentLocation, type PaymentMethod } from '@/app/lib/booking-payment';

export type PaymentCaptureDetails = {
    quotedTotal?: number;
    paymentAmount?: number;
    paymentMethod?: PaymentMethod;
    paymentLocation?: PaymentLocation;
};

type Props = {
    total: number | null;
    busy: boolean;
    canQuote: boolean;
    onQuote: (details: PaymentCaptureDetails) => void;
    onPaid: (details: PaymentCaptureDetails) => void;
};

const control = 'w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground disabled:opacity-50';
const button = 'rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-800 transition disabled:opacity-50 dark:text-emerald-100';

export default function PaymentCapture({ total, busy, canQuote, onQuote, onPaid }: Props) {
    const [amount, setAmount] = useState('');
    const [method, setMethod] = useState<PaymentMethod | ''>('');
    const [location, setLocation] = useState<PaymentLocation | ''>('');
    const numeric = Number(amount);
    const validAmount = amount.trim() !== '' && /^\d+(?:\.\d{1,2})?$/.test(amount) && Number.isFinite(numeric) && numeric > 0 && numeric <= 99999999.99;

    if (total === null || total <= 0) {
        return canQuote ? (
            <form className="mt-3 space-y-2" onSubmit={event => { event.preventDefault(); if (!busy && validAmount) onQuote({ quotedTotal: numeric }); }}>
                <p className="text-xs text-muted-foreground">Sin precio de catálogo. Registra la cotización total acordada antes de cobrar.</p>
                <label className="block text-xs text-muted-foreground">Cotización total (Q)
                    <input className={control} value={amount} onChange={event => setAmount(event.target.value)} type="number" inputMode="decimal" min="0.01" step="0.01" required disabled={busy} />
                </label>
                <button className={button} type="submit" disabled={busy || !validAmount}>{busy ? 'Guardando...' : 'Guardar cotización'}</button>
            </form>
        ) : <p className="mt-3 text-xs text-muted-foreground">Falta un precio válido; revisa la reserva antes de registrar el pago.</p>;
    }
    const ready = validAmount && numeric >= total && method !== '' && (method !== 'cash' || location !== '');
    return (
        <form className="mt-3 space-y-2" onSubmit={event => {
            event.preventDefault();
            if (!ready || busy || !method) return;
            onPaid({ paymentAmount: numeric, paymentMethod: method, ...(location ? { paymentLocation: location } : {}) });
        }}>
            <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-xs text-muted-foreground">Importe recibido (Q)
                    <input className={control} value={amount} onChange={event => setAmount(event.target.value)} placeholder={total.toFixed(2)} type="number" inputMode="decimal" min={total} step="0.01" required disabled={busy} />
                </label>
                <label className="block text-xs text-muted-foreground">Método de pago
                    <select className={control} value={method} onChange={event => { setMethod(event.target.value as PaymentMethod | ''); setLocation(''); }} required disabled={busy}>
                        <option value="">Selecciona</option>
                        <option value="cash">Efectivo</option>
                        <option value="bank_transfer">Transferencia</option>
                        <option value="card">Tarjeta (registro manual)</option>
                        <option value="other">Otro</option>
                    </select>
                </label>
            </div>
            {(method === 'cash' || method === 'card') ? (
                <label className="block text-xs text-muted-foreground">Sede {method === 'cash' ? '(obligatoria)' : '(opcional)'}
                    <select className={control} value={location} onChange={event => setLocation(event.target.value as PaymentLocation | '')} required={method === 'cash'} disabled={busy}>
                        <option value="">Selecciona</option>
                        {PAYMENT_LOCATIONS.map(site => <option key={site} value={site}>{PAYMENT_LOCATION_LABELS[site]}</option>)}
                    </select>
                </label>
            ) : null}
            {validAmount && numeric < total ? <p className="text-xs text-amber-700 dark:text-amber-200">El pago no cubre el total de la reserva.</p> : null}
            <p className="text-xs text-muted-foreground">Registra solo dinero recibido y verificado. No se realiza ningún cobro desde este panel.</p>
            <button className={button} type="submit" disabled={busy || !ready}>{busy ? 'Guardando...' : 'Registrar pago completo'}</button>
        </form>
    );
}
