'use client';
import { useState, type FormEvent } from 'react';
type Result = { checkoutUrl?: string; totalCents?: number; status?: string; error?: string; mode?: string; subject?:string;emailHtml?:string;emailStatus?:string };
export default function QaCheckoutClient() {
  const [id, setId] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [mail, setMail] = useState<string>('');
  async function sendTest() {
    setMail('Enviando prueba…');
    try { const response=await fetch('/api/internal/requests/recurrente-plunk-test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,sendTest:true})});const data=await response.json();setMail(response.ok?'Plunk: '+data.status+' · ID '+data.messageId:(data.error||data.status)); }
    catch { setMail('Resultado incierto. Verificar Plunk, no reenviar.'); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setResult(null);
    try {
      const response = await fetch('/api/internal/requests/recurrente-availability', {
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,confirmAvailability:confirmed})
      });
      const data = await response.json();
      setResult(response.ok ? data : {error:data.error || 'QA request failed'});
    } catch {setResult({error:'Network or server failure'});}
    finally {setLoading(false);}
  }
  return <main className="mx-auto max-w-3xl space-y-5 p-8">
    <h1 className="text-2xl font-bold">Nómada Fantasma · QA Recurrente</h1>
    <p>Prueba aislada. Solo reservas ficticias, sin dinero real ni correos.</p>
    <form onSubmit={submit} className="space-y-4">
      <label className="block">UUID de shuttle QA<input required value={id} onChange={e=>{setId(e.target.value);setConfirmed(false);setResult(null)}} className="block w-full rounded border p-2" /></label>
      <label className="flex gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Confirmé fecha, horario y cupo con la agencia</label>
      <button disabled={loading || !confirmed} type="submit" className="rounded border px-4 py-2">{loading?'Procesando…':'Confirmar disponibilidad y preparar pago'}</button>
    </form>
    {result?.error && <p role="alert">{result.error}</p>}
    {result?.mode==='sandbox'&&<section className="space-y-3"><p>Importe: Q{((result.totalCents??0)/100).toFixed(2)}</p><p>Estado: {result.status}</p>{result.checkoutUrl&&<a className="underline" href={result.checkoutUrl} target="_blank" rel="noreferrer">Abrir pago ficticio de Recurrente</a>}
      {result.emailStatus==='preview_only'&&<><h2 className="text-xl font-semibold">Correo preparado (no enviado a clientes)</h2><p>{result.subject}</p>{id==='b7840000-0000-4000-8000-000000000002'&&<div><button type="button" disabled={!!mail} onClick={sendTest} className="rounded border px-3 py-2">Enviar una prueba a Pascal</button>{mail&&<p role="status">{mail}</p>}</div>}<iframe title="Vista previa del correo profesional" sandbox="" srcDoc={result.emailHtml} className="h-[760px] w-full rounded border bg-white" /></>}
    </section>}
  </main>;
}
