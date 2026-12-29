'use client';

import { useState, type FormEvent } from 'react';

export default function QaCheckoutClient() {
  const [id, setId] = useState('');
  const [result, setResult] = useState<{ checkoutUrl?: string; totalCents?: number; status?: string; error?: string; mode?: string } | null>(null);
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setResult(null);
    try {
      const response = await fetch('/api/internal/requests/recurrente-checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'shuttle', id }),
      });
      const data = await response.json();
      setResult(response.ok ? data : { error: data.error || 'QA request failed' });
    } catch { setResult({ error: 'Network or server failure' }); }
    finally { setLoading(false); }
  }
  return <main className="mx-auto max-w-xl space-y-5 p-8">
    <h1 className="text-2xl font-bold">Nómada Fantasma · QA Recurrente</h1>
    <p>Prueba aislada. Solo reservas ficticias, sin dinero real ni correos.</p>
    <form onSubmit={submit} className="space-y-4">
      <label className="block">UUID de shuttle QA<input required value={id} onChange={e => setId(e.target.value)} className="block w-full rounded border p-2" /></label>
      <button disabled={loading} type="submit" className="rounded border px-4 py-2">{loading ? 'Procesando…' : 'Crear checkout TEST'}</button>
    </form>
    {result?.error && <p role="alert">{result.error}</p>}
    {result?.mode === 'sandbox' && <section><p>Importe: Q{((result.totalCents ?? 0) / 100).toFixed(2)}</p><p>Estado: {result.status}</p>{result.checkoutUrl && <a className="underline" href={result.checkoutUrl} target="_blank" rel="noreferrer">Abrir pago ficticio de Recurrente</a>}</section>}
  </main>;
}
