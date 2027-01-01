'use client';

import { useState } from 'react';
import { normalizeGuateRawReceiptReference } from '@/app/lib/shuttle-payment-reconciliation';

export default function ShuttleReceiptForm({ expectedAmount, busy, onSave, onCancel }: {
    expectedAmount: number;
    busy: boolean;
    onSave: (amount: number, receiptReference: string) => void | Promise<void>;
    onCancel: () => void;
}) {
    const [amount, setAmount] = useState('');
    const [reference, setReference] = useState('');
    const [verified, setVerified] = useState(false);
    const normalizedAmount = Number(amount);
    const normalizedReference = normalizeGuateRawReceiptReference(reference);
    const canVerify = normalizedAmount === expectedAmount && normalizedReference !== null;

    return (
        <form aria-label="Conciliar recibo existente" className="mt-3 space-y-3 rounded-xl border border-emerald-400/30 bg-emerald-500/5 p-3"
            onSubmit={event => {
                event.preventDefault();
                if (!busy && verified && canVerify && normalizedReference) void onSave(normalizedAmount, normalizedReference);
            }}>
            <p className="font-semibold">Conciliar recibo existente</p>
            <p className="text-xs text-muted-foreground">Importe original esperado: Q{expectedAmount.toFixed(2)} GTQ. No genera cobro, enlace ni correo.</p>
            <label className="block text-sm">Importe recibido (GTQ)
                <input required type="number" min="0.01" step="0.01" inputMode="decimal"
                    value={amount} disabled={busy}
                    onChange={event => { setAmount(event.target.value); setVerified(false); }}
                    className="mt-1 w-full rounded-lg border border-border bg-background p-2" />
            </label>
            <label className="block text-sm">Número de recibo de Recurrente
                <input required type="text" maxLength={81} autoComplete="off" value={reference} disabled={busy}
                    onChange={event => { setReference(event.target.value); setVerified(false); }}
                    className="mt-1 w-full rounded-lg border border-border bg-background p-2" />
            </label>
            <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={verified} disabled={!canVerify || busy} onChange={event => setVerified(event.target.checked)} />
                Verifiqué este recibo, importe, cliente y comercio GuateRaw en Recurrente.
            </label>
            <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={!verified || !canVerify || busy}
                    className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-sm font-semibold disabled:opacity-50">Guardar pago verificado</button>
                <button type="button" onClick={onCancel} disabled={busy}
                    className="rounded-lg border border-border px-3 py-2 text-sm">Cancelar</button>
            </div>
        </form>
    );
}
