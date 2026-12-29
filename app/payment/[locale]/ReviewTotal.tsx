export default function ReviewTotal({ total, locale }: { total: number; locale: 'es' | 'en' }) {
  const display = new Intl.NumberFormat(locale === 'es' ? 'es-GT' : 'en-US', {
    style: 'currency', currency: 'GTQ', currencyDisplay: 'narrowSymbol',
  }).format(total);
  return <div><p className="text-sm text-slate-300">{locale === 'es' ? 'Total a pagar' : 'Total to pay'}</p><p className="mt-1 text-4xl font-semibold tracking-tight text-white">{display} <span className="text-sm font-medium text-slate-400">GTQ</span></p></div>;
}
