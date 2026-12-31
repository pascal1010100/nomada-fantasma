import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ShuttleReceiptForm from './ShuttleReceiptForm';

afterEach(cleanup);

describe('ShuttleReceiptForm', () => {
    it('requires exact legacy total, valid receipt, and explicit verification before saving', () => {
        const onSave = vi.fn();
        const onCancel = vi.fn();
        render(<ShuttleReceiptForm expectedAmount={952} busy={false} onSave={onSave} onCancel={onCancel} />);
        const amount = screen.getByLabelText('Importe recibido (GTQ)') as HTMLInputElement;
        const receipt = screen.getByLabelText('Número de recibo de Recurrente') as HTMLInputElement;
        const verified = screen.getByRole('checkbox') as HTMLInputElement;
        const save = screen.getByRole('button', { name: 'Guardar pago verificado' }) as HTMLButtonElement;
        expect(save.disabled).toBe(true);
        fireEvent.change(amount, { target: { value: '1090' } });
        fireEvent.change(receipt, { target: { value: '#QA-RCPT-01' } });
        expect(verified.disabled).toBe(true);
        fireEvent.change(amount, { target: { value: '952' } });
        expect(verified.disabled).toBe(false);
        fireEvent.click(verified);
        expect(save.disabled).toBe(false);
        fireEvent.change(receipt, { target: { value: '#QA-RCPT-02' } });
        expect(verified.checked).toBe(false);
        expect(save.disabled).toBe(true);
        fireEvent.click(verified);
        fireEvent.submit(screen.getByRole('form'));
        expect(onSave).toHaveBeenCalledExactlyOnceWith(952, 'QA-RCPT-02');
        fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
        expect(onCancel).toHaveBeenCalledOnce();
    });
});
