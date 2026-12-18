'use client';

import { useState, useEffect, useRef, useId, FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { ShuttleRoute } from '@/types/shuttle';
import { X, CheckCircle2, Loader2, ArrowRight, Link2 } from 'lucide-react';
import { buildShuttleQuotePath, tomorrowInGuatemala, type ShuttleQuoteDraft } from '@/app/lib/shuttle-quote-link';
import { calculateShuttleTotal } from '@/app/lib/shuttle-pricing';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import { trackEvent } from '../../../lib/analytics';

interface ShuttleBookingModalProps {
    isOpen: boolean;
    onClose: () => void;
    shuttle: ShuttleRoute | null;
    initialDraft?: ShuttleQuoteDraft;
}

export default function ShuttleBookingModal({ isOpen, onClose, shuttle, initialDraft }: ShuttleBookingModalProps) {
    const t = useTranslations('Shuttles.modal');
    const locale = useLocale();
    const fieldId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    const closeRef = useRef(onClose);
    const submittingRef = useRef(false);
    const reducedMotion = useReducedMotion();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [whatsapp, setWhatsapp] = useState('');
    const [date, setDate] = useState(initialDraft?.date ?? '');
    const [time, setTime] = useState(initialDraft?.time ?? '');
    const [passengers, setPassengers] = useState(initialDraft?.passengers ?? 1);
    const [shareState, setShareState] = useState<{ path: string; copied: boolean; url: string } | null>(null);
    const [pickup, setPickup] = useState('');
    const [customOrigin, setCustomOrigin] = useState('');
    const [customDestination, setCustomDestination] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [error, setError] = useState('');
    const [emailStatus, setEmailStatus] = useState<'sent' | 'failed' | 'not_requested' | 'unknown'>('unknown');
    const minDate = tomorrowInGuatemala();

    useEffect(() => { closeRef.current = onClose; }, [onClose]);
    useEffect(() => { submittingRef.current = isSubmitting; }, [isSubmitting]);

    useEffect(() => {
        if (!isOpen) return;
        const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const frame = requestAnimationFrame(() => dialogRef.current?.focus());
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !submittingRef.current) {
                event.preventDefault();
                closeRef.current();
            }
            if (event.key !== 'Tab') return;
            const dialog = dialogRef.current;
            const items = Array.from(dialog?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]') ?? []).filter(el => el.getClientRects().length > 0);
            const first = items[0];
            const last = items[items.length - 1];
            if (!first || !last) { event.preventDefault(); return; }
            if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog || !dialog?.contains(document.activeElement))) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (document.activeElement === last || !dialog?.contains(document.activeElement))) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => {
            cancelAnimationFrame(frame);
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = previousOverflow;
            previousFocus?.focus();
        };
    }, [isOpen]);

    useEffect(() => {
        if (isOpen && shuttle) trackEvent('view_general_booking_form', {
            route: `${shuttle.origin} -> ${shuttle.destination}`,
            type: shuttle.type
        });
    }, [isOpen, shuttle]);

    useEffect(() => {
            if (shuttle && (name || email || whatsapp || date || time || pickup)) {
            trackEvent('start_general_booking_form', {
                route: `${shuttle.origin} -> ${shuttle.destination}`,
                type: shuttle.type
            });
        }
    }, [name, email, whatsapp, date, time, pickup, shuttle]);

    const isCustom = shuttle?.id === 'custom-private';
    const hasScale = (shuttle?.description || '').toLowerCase().includes('escala');
    const translateSchedule = (value: string) => {
        if (!locale.startsWith('en')) return value;
        return value
            .replace(/^Opción\s*([A-Z])/i, 'Option $1')
            .replace(/^Opción\s*(\d+)/i, 'Option $1')
            .replace(/^Directo:/i, 'Direct:')
            .replace(/\bpernocta en antigua\b/gi, 'overnight in Antigua')
            .replace(/\bdía siguiente\b/gi, 'next day')
            .replace(/\bsolo jueves y domingos\b/gi, 'Only Thu & Sun')
            .replace(/\bcambio\b/gi, 'transfer')
            .replace(/\bescala\b/gi, 'stopover');
    };
    const compactSchedule = (value: string) => {
        const parts = value.split('|').map((p) => p.trim());
        const label = parts[0] || value;
        const compact = label.length > 64 ? `${label.slice(0, 61).trim()}…` : label;
        return translateSchedule(compact);
    };
    const translateDuration = (value: string) => {
        if (!locale.startsWith('en')) return value;
        return value
            .replace(/\bnoche\b/gi, 'Night')
            .replace(/\bdía completo\b/gi, 'Full day')
            .replace(/\bhoras\b/gi, 'hours')
            .replace(/\baprox\.\b/gi, 'approx.')
            .replace(/\bpernocta\b/gi, 'overnight');
    };
    const translateDescription = (value: string) => {
        if (!locale.startsWith('en')) return value;
        return value
            .replace(/\btodos los días\b/gi, 'Every day')
            .replace(/\bsolo jueves y domingos\b/gi, 'Only Thu & Sun')
            .replace(/\bse recoge en hoteles\b/gi, 'Hotel pickup')
            .replace(/\brecogemos en hoteles\b/gi, 'Hotel pickup')
            .replace(/\bcambio\b/gi, 'transfer')
            .replace(/\bescala\b/gi, 'stopover')
            .replace(/\bpernocta\b/gi, 'overnight');
    };

    if (!isOpen || !shuttle) return null;

    const isEnglish = locale.startsWith('en');
    const estimatedTotal = isCustom ? null : calculateShuttleTotal(shuttle.price, passengers, shuttle.type);
    const quotePath = buildShuttleQuotePath(locale, shuttle, { date, time, passengers }, minDate);
    const shareQuote = async () => {
        if (!quotePath) return;
        const url = new URL(quotePath, window.location.origin).toString();
        let copied = false;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(url);
                copied = true;
            }
        } catch { /* Show a selectable link when clipboard permission is unavailable. */ }
        setShareState({ path: quotePath, copied, url });
    };

    

    const validateEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    const validateForm = (): string | null => {
        if (!name.trim() || name.trim().length < 2) return t('validationErrors.nameRequired');
        if (!email || !validateEmail(email)) return t('validationErrors.emailInvalid');
        if (!whatsapp.trim() || whatsapp.trim().length < 7) return t('validationErrors.whatsappRequired');
        if (!date) return t('validationErrors.dateRequired');
        const selected = new Date(date);
        const boundary = new Date(minDate);
        if (selected < boundary) return t('validationErrors.dateFuture');
        if (!time) return t('validationErrors.timeRequired');
        if (!pickup || pickup.trim().length < 5) return t('validationErrors.pickupRequired');
        if (passengers < 1) return t('validationErrors.passengersMin');
        if (isCustom) {
            if (!customOrigin.trim()) return t('validationErrors.originRequired');
            if (!customDestination.trim()) return t('validationErrors.destinationRequired');
        }
        return null;
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setError('');

        try {
            const validationError = validateForm();
            if (validationError) {
                setError(validationError);
                trackEvent('general_booking_error', {
                    route: `${shuttle.origin} -> ${shuttle.destination}`,
                    type: shuttle.type,
                    error: validationError
                });
                setIsSubmitting(false);
                return;
            }

            trackEvent('submit_general_booking', {
                route: `${isCustom ? customOrigin : shuttle.origin} -> ${isCustom ? customDestination : shuttle.destination}`,
                passengers,
                type: shuttle.type,
                date,
                time
            });
            // First, save to database
            const reserveResponse = await fetch('/api/shuttles/reserve', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-locale': locale,
                },
                body: JSON.stringify({
                    customerName: name,
                    customerEmail: email,
                    customerWhatsapp: whatsapp,
                    routeId: isCustom ? undefined : shuttle.id,
                    routeOrigin: isCustom ? customOrigin : shuttle.origin,
                    routeDestination: isCustom ? customDestination : shuttle.destination,
                    date,
                    time,
                    passengers,
                    pickupLocation: pickup,
                    type: shuttle.type,
                }),
            });

            const reserveData = await reserveResponse.json();

            if (!reserveResponse.ok) throw new Error(reserveData.error || t('errorGeneric'));

            const rawEmailStatus =
                reserveData?.email && typeof reserveData.email.status === 'string'
                    ? reserveData.email.status
                    : reserveData?.email && typeof reserveData.email.sent === 'boolean'
                        ? (reserveData.email.sent ? 'sent' : 'failed')
                        : 'unknown';
            const normalizedEmailStatus: 'sent' | 'failed' | 'not_requested' | 'unknown' =
                rawEmailStatus === 'sent' || rawEmailStatus === 'failed' || rawEmailStatus === 'not_requested'
                    ? rawEmailStatus
                    : 'unknown';
            setEmailStatus(normalizedEmailStatus);

            setIsSuccess(true);
            trackEvent('complete_booking', {
                route: `${isCustom ? customOrigin : shuttle.origin} -> ${isCustom ? customDestination : shuttle.destination}`,
                passengers,
                type: shuttle.type
            });
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Unknown error';
            setError(msg);
            trackEvent('general_booking_error', {
                route: `${shuttle.origin} -> ${shuttle.destination}`,
                type: shuttle.type,
                error: msg
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const resetAndClose = () => {
        setIsSuccess(false);
        setName('');
        setEmail('');
        setWhatsapp('');
        setDate('');
        setTime('');
        setPassengers(1);
        setShareState(null);
        setPickup('');
        setCustomOrigin('');
        setCustomDestination('');
        setError('');
        setEmailStatus('unknown');
        onClose();
    };

    return createPortal(
        <AnimatePresence>
            <div className="fixed inset-0 z-[2147483000] overflow-y-auto bg-black/80 backdrop-blur-md">
                <div className="flex min-h-full items-start justify-center px-3 py-4 sm:p-6 md:p-12">
                    <motion.div
                        ref={dialogRef}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={fieldId + '-title'}
                        tabIndex={-1}
                        initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                        className="relative my-0 flex max-h-[calc(100dvh-32px)] w-full max-w-xl flex-col overflow-hidden rounded-[24px] border border-border bg-card text-foreground shadow-xl outline-none sm:max-h-[calc(100dvh-48px)] md:my-auto md:max-h-[calc(100dvh-96px)]"
                    >
                        {isSuccess ? (
                                <div role="status" className="flex min-h-0 flex-col items-center space-y-6 overflow-y-auto p-6 text-center sm:p-8">
                                <motion.div
                                    initial={reducedMotion ? false : { scale: 0 }}
                                    animate={{ scale: 1 }}
                                    transition={{ type: 'spring', damping: 12 }}
                                    className="w-24 h-24 bg-primary/20 rounded-full flex items-center justify-center"
                                >
                                    <CheckCircle2 className="w-12 h-12 text-primary" />
                                </motion.div>
                                <div className="space-y-2">
                                    <h3 id={fieldId + '-title'} className="text-2xl font-semibold tracking-tight text-foreground">{t('successTitle')}</h3>
                                    <p className="text-muted-foreground text-lg max-w-md">
                                        {t('successDesc')}
                                    </p>
                                    <p className="text-sm bg-muted/50 p-4 rounded-2xl border border-border mt-4 max-w-md">
                                        {t('successSubDesc', { email: email })}
                                    </p>
                                    <p
                                        className={`text-xs font-semibold mt-2 rounded-full px-3 py-1 inline-flex ${
                                            emailStatus === 'sent'
                                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/20'
                                                : emailStatus === 'failed'
                                                  ? 'bg-amber-500/15 text-amber-300 border border-amber-400/20'
                                                  : 'bg-sky-500/15 text-sky-300 border border-sky-400/20'
                                        }`}
                                    >
                                        {emailStatus === 'sent'
                                            ? t('successEmailSent')
                                            : emailStatus === 'failed'
                                              ? t('successEmailPending')
                                              : t('successEmailProcessing')}
                                    </p>
                                </div>
                                <button
                                    onClick={resetAndClose}
                                    className="w-full py-5 rounded-2xl font-bold bg-foreground text-background hover:opacity-90 transition-all text-lg shadow-xl"
                                >
                                    {t('successBtn')}
                                </button>
                            </div>
                        ) : (
                            <>
                                {/* Header */}
                                <div className="sticky top-0 z-20 flex items-start justify-between gap-4 border-b border-border bg-card/95 p-5 pb-4 backdrop-blur md:p-8 md:pb-4 dark:border-white/5">
                                    <div className="space-y-1">
                                        <h3 id={fieldId + '-title'} className="text-xl font-semibold tracking-tight text-foreground">{isCustom ? t('titlePrivate') : t('title')}</h3>
                                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-primary">
                                            {isCustom ? (
                                                <span className="text-muted-foreground opacity-50">{t('customRoute')}</span>
                                            ) : (
                                                <>
                                                    <span>{shuttle.origin}</span>
                                                    <ArrowRight className="w-3 h-3" />
                                                    <span>{shuttle.destination}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        disabled={isSubmitting}
                                        aria-label={locale.startsWith('en') ? 'Close' : 'Cerrar'}
                                        className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>

                                {/* Form */}
                                <form onSubmit={handleSubmit} aria-busy={isSubmitting} className="min-h-0 space-y-6 overflow-y-auto overscroll-contain p-5 sm:p-7">
                                    {isCustom && (
                                        <div className="grid grid-cols-1 gap-5 border-t border-border pt-6 md:grid-cols-2 md:gap-6">
                                            <div className="space-y-2">
                                                <label htmlFor={fieldId + '-customOrigin'} className="block text-sm font-medium text-foreground/90">
                                                    {t('originLabel')}
                                                </label>
                                                <input
                                                    required
                                                    type="text"
                                                    placeholder="Ej: Panajachel"
                                                    className="min-h-[48px] min-w-0 w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors placeholder:text-muted-foreground focus:border-primary/40"
                                                    id={fieldId + '-customOrigin'}
                                                value={customOrigin}
                                                    onChange={(e) => setCustomOrigin(e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label htmlFor={fieldId + '-customDestination'} className="block text-sm font-medium text-foreground/90">
                                                    {t('destinationLabel')}
                                                </label>
                                                <input
                                                    required
                                                    type="text"
                                                    placeholder="Ej: El Paredón"
                                                    className="min-h-[48px] min-w-0 w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors placeholder:text-muted-foreground focus:border-primary/40"
                                                    id={fieldId + '-customDestination'}
                                                value={customDestination}
                                                    onChange={(e) => setCustomDestination(e.target.value)}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-2">
                                            <label htmlFor={fieldId + '-date'} className="block text-sm font-medium text-foreground/90">
                                                {t('dateLabel')}
                                            </label>
                                            <input
                                                required
                                                type="date"
                                                className="min-h-[48px] min-w-0 w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors focus:border-primary/40"
                                                id={fieldId + '-date'}
                                                value={date}
                                                min={minDate}
                                                onChange={(e) => setDate(e.target.value)}
                                            />
                                        </div>
                                        <div className="grid grid-cols-1 gap-4">
                                            <div className="space-y-2">
                                                <label htmlFor={fieldId + '-time'} className="block text-sm font-medium text-foreground/90">
                                                    {t('timeLabel')}
                                                </label>
                                                {isCustom ? (
                                                    <input
                                                        required
                                                        type="time"
                                                        className="min-h-[48px] min-w-0 w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors focus:border-primary/40"
                                                        id={fieldId + '-time'}
                                                value={time}
                                                        onChange={(e) => setTime(e.target.value)}
                                                    />
                                                ) : (
                                                    <select
                                                        required
                                                        className="min-h-[48px] min-w-0 w-full cursor-pointer rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors focus:border-primary/40"
                                                        id={fieldId + '-time'}
                                                value={time}
                                                        onChange={(e) => setTime(e.target.value)}
                                                    >
                                                        <option value="" className="bg-background text-foreground">{t('timePlaceholder')}</option>
                                                        {shuttle.schedule.map((t) => (
                                                            <option key={t} value={t} className="bg-background text-foreground">{compactSchedule(t)}</option>
                                                        ))}
                                                    </select>
                                                )}
                                            </div>
                                            <div className="space-y-2">
                                                <label htmlFor={fieldId + '-passengers'} className="block text-sm font-medium text-foreground/90">
                                                    {t('passengersLabel')}
                                                </label>
                                                <select
                                                    className="min-h-[48px] min-w-0 w-full cursor-pointer rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors focus:border-primary/40"
                                                    id={fieldId + '-passengers'}
                                                value={passengers}
                                                    onChange={(e) => setPassengers(Number(e.target.value))}
                                                >
                                                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                                                        <option key={n} value={n} className="bg-background text-foreground">{n} Pax</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="rounded-2xl border border-border bg-muted/30 p-4 md:p-5">
                                        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-[0.22em] text-muted-foreground">
                                            <span>{locale.startsWith('en') ? 'Route details' : 'Detalle del shuttle'}</span>
                                            <span className="text-primary">{shuttle.type === 'shared' ? 'Shared' : 'Private'}</span>
                                        </div>
                                        <div className="mt-4 flex items-center gap-3 text-sm font-semibold text-foreground">
                                            <span className="min-w-0 break-words">{isCustom ? customOrigin || t('originLabel') : shuttle.origin}</span>
                                            <span className="text-primary">→</span>
                                            <span className="min-w-0 break-words">{isCustom ? customDestination || t('destinationLabel') : shuttle.destination}</span>
                                        </div>
                                        <div className="mt-4 grid grid-cols-1 gap-4 text-sm text-muted-foreground md:grid-cols-2">
                                            <div>
                                                <div className="text-[10px] font-black uppercase tracking-[0.22em] text-muted-foreground">
                                                    {t('durationLabel')}
                                                </div>
                                                <div className="mt-1 font-semibold text-foreground">
                                                    {translateDuration(shuttle.duration)}
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-[10px] font-black uppercase tracking-[0.22em] text-muted-foreground">
                                                    {t('scheduleLabel')}
                                                </div>
                                                <ul className="mt-1 space-y-2">
                                                    {shuttle.schedule.map((item) => (
                                                        <li key={item} className="font-semibold leading-snug text-foreground">
                                                            <span className="mr-2 text-primary">•</span>
                                                            <span>{translateSchedule(item)}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </div>
                                        {shuttle.description && (
                                            <p className="mt-4 text-xs text-muted-foreground">
                                                {translateDescription(shuttle.description)}
                                            </p>
                                        )}
                                    </div>

                                    {!isCustom && (
                                        <div className="space-y-3 rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5">
                                            <div className="flex items-start justify-between gap-3">
                                                <div>
                                                    <p className="text-sm font-medium text-foreground">
                                                        {isEnglish ? 'Estimated total' : 'Total estimado'}
                                                    </p>
                                                    {shuttle.type === 'shared' && shuttle.price > 0 && (
                                                        <p className="mt-1 text-xs text-muted-foreground">
                                                            Q{shuttle.price.toLocaleString(locale)} × {passengers} {isEnglish ? 'passengers' : 'pasajeros'}
                                                        </p>
                                                    )}
                                                </div>
                                                <p className="text-xl font-semibold tabular-nums text-primary">
                                                    {estimatedTotal === null ? (isEnglish ? 'On request' : 'Por cotizar') : `Q${estimatedTotal.toLocaleString(locale, { maximumFractionDigits: 2 })}`}
                                                </p>
                                            </div>
                                            <p className="text-xs leading-relaxed text-muted-foreground">
                                                {isEnglish ? 'We confirm availability and the final price before requesting payment. No seats are held by this link.' : 'Confirmamos disponibilidad y precio final antes de solicitar el pago. Este enlace no aparta plazas.'}
                                            </p>
                                            <button type="button" disabled={!quotePath || isSubmitting} onClick={shareQuote}
                                                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium text-foreground hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50">
                                                <Link2 aria-hidden="true" className="h-4 w-4" />
                                                {isEnglish ? 'Copy quote link' : 'Copiar enlace de cotización'}
                                            </button>
                                            {!quotePath && <p className="text-xs text-muted-foreground">{isEnglish ? 'Select a date and departure to create a link.' : 'Selecciona la fecha y el horario para crear el enlace.'}</p>}
                                            {shareState && shareState.path === quotePath && (
                                                <div role="status" className="space-y-1">
                                                    <p className="text-xs text-foreground">{shareState.copied ? (isEnglish ? 'Link copied.' : 'Enlace copiado.') : (isEnglish ? 'Select and copy this link.' : 'Selecciona y copia este enlace.')}</p>
                                                    <input type="text" readOnly aria-label={isEnglish ? 'Quote link' : 'Enlace de cotización'} value={shareState.url} onFocus={event => event.target.select()} className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground" />
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {hasScale && (
                                        <div className="mt-6 rounded-2xl border border-yellow-500/20 bg-yellow-500/10 p-4 text-[11px] font-bold text-yellow-200/90">
                                            {locale.startsWith('en')
                                                ? 'This route includes a stopover. Please review the full schedules before booking.'
                                                : 'Este trayecto incluye una escala. Revisa los horarios completos antes de reservar.'}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-2">
                                            <label htmlFor={fieldId + '-name'} className="block text-sm font-medium text-foreground/90">
                                                {t('nameLabel')}
                                            </label>
                                            <input
                                                required
                                                type="text"
                                                placeholder="John Doe"
                                                className="min-h-[48px] min-w-0 w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors placeholder:text-muted-foreground focus:border-primary/40"
                                                id={fieldId + '-name'}
                                                autoComplete="name"
                                                value={name}
                                                onChange={(e) => setName(e.target.value)}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label htmlFor={fieldId + '-email'} className="block text-sm font-medium text-foreground/90">
                                                {t('emailLabel')}
                                            </label>
                                            <input
                                                required
                                                type="email"
                                                placeholder="john@example.com"
                                                className="min-h-[48px] min-w-0 w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors placeholder:text-muted-foreground focus:border-primary/40"
                                                id={fieldId + '-email'}
                                                autoComplete="email"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                            />
                                        </div>
                                        <div className="space-y-2 sm:col-span-2">
                                            <label htmlFor={fieldId + '-whatsapp'} className="block text-sm font-medium text-foreground/90">
                                                {t('whatsappLabel')}
                                            </label>
                                            <input
                                                required
                                                type="tel"
                                                placeholder={t('whatsappPlaceholder')}
                                                className="min-h-[48px] min-w-0 w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors placeholder:text-muted-foreground focus:border-primary/40"
                                                id={fieldId + '-whatsapp'}
                                                autoComplete="tel"
                                                value={whatsapp}
                                                onChange={(e) => setWhatsapp(e.target.value)}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <label htmlFor={fieldId + '-pickup'} className="block text-sm font-medium text-foreground/90">
                                            {t('pickupLabel')}
                                        </label>
                                        <input
                                            required
                                            type="text"
                                            placeholder={t('pickupPlaceholder')}
                                            className="min-h-[48px] min-w-0 w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors placeholder:text-muted-foreground focus:border-primary/40"
                                            id={fieldId + '-pickup'}
                                                value={pickup}
                                            onChange={(e) => setPickup(e.target.value)}
                                        />
                                        {!isCustom && (
                                            <button type="button" onClick={() => setPickup(isEnglish ? 'To be confirmed' : 'Por confirmar')}
                                                className="min-h-[44px] text-left text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                                                {isEnglish ? 'I have not selected my accommodation yet' : 'Aún no he elegido mi hospedaje'}
                                            </button>
                                        )}
                                    </div>

                                    {error && (
                                        <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 p-4 text-sm leading-relaxed text-red-700 dark:text-red-300">
                                            {error}
                                        </p>
                                    )}

                                    <div className="pt-2 md:pt-6">
                                        <motion.button
                                            whileHover={reducedMotion ? undefined : { scale: 1.02 }}
                                            whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                                            type="submit"
                                            disabled={isSubmitting}
                                            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-[#a9eaf0] bg-[#97e5ec] px-5 text-sm font-semibold text-[#080f13] hover:bg-[#b4eef0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:opacity-50"
                                        >
                                            {isSubmitting ? (
                                                <><Loader2 className="w-5 h-5 motion-safe:animate-spin" />{t('submitting')}</>
                                            ) : (
                                                <>
                                                    {t('submitBtn')}
                                                    <ArrowRight className="w-5 h-5" />
                                                </>
                                            )}
                                        </motion.button>
                                        <p className="mt-5 text-center text-[9px] font-black uppercase tracking-[0.28em] text-muted-foreground">
                                            {locale.startsWith('en') ? 'Booking subject to confirmation.' : 'Reserva sujeta a confirmación.'}
                                        </p>
                                    </div>
                                </form>
                            </>
                        )}
                    </motion.div>
                </div>
            </div>
        </AnimatePresence>,
        document.body
    );
}
