import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import PaymentCapture from './PaymentCapture';

afterEach(cleanup);

describe('PaymentCapture', () => {
    it('shows a quote form for an unpriced booking and sends only the agreed total', () => {
        const onQuote = vi.fn();
        const onPaid = vi.fn();
        render(<PaymentCapture total={null} busy={false} canQuote onQuote={onQuote} onPaid={onPaid} />);
        const button = screen.getByRole('button', { name: 'Guardar cotización' }) as HTMLButtonElement;
        expect(button.disabled).toBe(true);
        fireEvent.change(screen.getByLabelText('Cotización total (Q)'), { target: { value: '1250' } });
        expect(button.disabled).toBe(false);
        fireEvent.submit(button.form!);
        expect(onQuote).toHaveBeenCalledWith({ quotedTotal: 1250 });
        expect(onPaid).not.toHaveBeenCalled();
    });

    it('requires an explicit complete amount, payment method and Mandalas cash location', () => {
        const onPaid = vi.fn();
        render(<PaymentCapture total={850} busy={false} canQuote={false} onQuote={vi.fn()} onPaid={onPaid} />);
        const button = screen.getByRole('button', { name: 'Registrar pago completo' }) as HTMLButtonElement;
        const amount = screen.getByLabelText('Importe recibido (Q)');
        expect(button.disabled).toBe(true);
        fireEvent.change(amount, { target: { value: '849' } });
        fireEvent.change(screen.getByLabelText('Método de pago'), { target: { value: 'cash' } });
        fireEvent.change(screen.getByLabelText('Sede (obligatoria)'), { target: { value: 'mandalas_pueblo' } });
        expect(button.disabled).toBe(true);
        fireEvent.submit(button.form!);
        expect(onPaid).not.toHaveBeenCalled();
        fireEvent.change(amount, { target: { value: '850' } });
        fireEvent.change(screen.getByLabelText('Sede (obligatoria)'), { target: { value: '' } });
        expect(button.disabled).toBe(true);
        fireEvent.change(screen.getByLabelText('Sede (obligatoria)'), { target: { value: 'mandalas_hideout' } });
        expect(button.disabled).toBe(false);
        fireEvent.submit(button.form!);
        expect(onPaid).toHaveBeenCalledWith({ paymentAmount: 850, paymentMethod: 'cash', paymentLocation: 'mandalas_hideout' });
    });
});
