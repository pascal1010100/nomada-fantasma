'use client';

import { useState, useEffect, ChangeEvent, FormEvent, useRef, useMemo, useId } from 'react';
import { useRouter } from 'next/navigation';
import BookingConfidenceNote from '@/app/components/BookingConfidenceNote';
import { Calendar, Loader2, CheckCircle2, AlertCircle, ChevronDown, Info, User, Clock } from 'lucide-react';
import { motion } from 'framer-motion';
import { recordTourFormStart,recordTourSubmitAttempt,recordTourRequestAccepted,recordTourRequestError } from '@/app/lib/public-analytics';
import { useTranslations, useLocale } from 'next-intl';
import { formatTourTimeDisplay } from '@/app/lib/tours';
import {
  calculateBookingTotal,
  resolveBookingOptionConfig,
} from '@/app/lib/tour-booking-options';
import type { BookingOptionConfig as BookingOption } from '@/app/lib/tour-booking-options';

type ReservationFormProps = {
  tourId: string;
  catalogSlug?: string;
  quoteRequired?: boolean;
  tourName?: string;
  price: number;
  childPrice?: number;
  minCapacity?: number;
  maxCapacity: number;
  availableDays: string[];
  startTimes?: string[];
  pickupTime?: string;
  bookingOptions?: BookingOption[];
};

export default function ReservationForm({
  tourId,
  catalogSlug,
  quoteRequired = false,
  tourName,
  price,
  minCapacity = 1,
  maxCapacity,
  availableDays,
  startTimes = [],
  pickupTime,
  bookingOptions = [],
}: ReservationFormProps) {
  const router = useRouter();
  const t = useTranslations('Reservation');
  const locale = useLocale();
  const fieldId = useId();
  const dateLocale = locale === 'es' ? 'es-GT' : 'en-US';
  const normalizedBookingOptions = useMemo(
    () => bookingOptions.filter((option) => option && option.id && option.name),
    [bookingOptions]
  );
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(normalizedBookingOptions[0]?.id ?? null);
  const selectedOption = useMemo(
    () => normalizedBookingOptions.find((option) => option.id === selectedOptionId) ?? normalizedBookingOptions[0] ?? null,
    [normalizedBookingOptions, selectedOptionId]
  );
  const optionConfig = useMemo(
    () => resolveBookingOptionConfig({
      option: selectedOption,
      availableDays,
      startTimes,
      pickupTime,
      minCapacity,
      maxCapacity,quoteRequired,
    }),
    [selectedOption, availableDays, startTimes, pickupTime, minCapacity, maxCapacity,quoteRequired]
  );
  const selectedAvailabilityMode = optionConfig.availabilityMode;
  const activeAvailableDays = optionConfig.availableDates;
  // A contiguous preference window is better served by the native date picker;
  // keep the exact selectable list when published operating days are restricted.
  const requestCalendar=selectedAvailabilityMode==='request_based'&&activeAvailableDays.length===90&&
    activeAvailableDays.every((day,i)=>i===0||Date.parse(day)-Date.parse(activeAvailableDays[i-1])===86400000);
  const activeAvailableDaysKey = useMemo(
    () => activeAvailableDays.join('|'),
    [activeAvailableDays]
  );
  const activeStartTimes = optionConfig.startTimes;
  const activeStartTimesKey = useMemo(
    () => activeStartTimes.join('|'),
    [activeStartTimes]
  );
  const activePickupTime = optionConfig.pickupTime;
  const pickupTimeLabel = formatTourTimeDisplay(activePickupTime);
  const hasStartTimes = activeStartTimes.length > 0;
  const hasPickupWindow = Boolean(activePickupTime);
  const effectiveMinGuests = optionConfig.minGuests;
  const effectiveMaxGuests = optionConfig.maxGuests;
  const minGuests = effectiveMinGuests;
  const guestOptions = useMemo(() => {
    const maxGuests = Math.max(minGuests, effectiveMaxGuests);
    return Array.from({ length: maxGuests - minGuests + 1 }, (_, index) => minGuests + index);
  }, [effectiveMaxGuests, minGuests]);

  // Estados del formulario
  const [date, setDate] = useState(activeAvailableDays[0] || '');
  const [selectedTime, setSelectedTime] = useState(activePickupTime || activeStartTimes[0] || '');
  const requestedTime=activePickupTime||(hasStartTimes&&activeStartTimes.includes(selectedTime)?selectedTime:'');
  const [guests, setGuests] = useState(minGuests);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const submittingRef=useRef(false);
  const acceptedRef=useRef(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    specialRequests: ''
  });
  const [touched, setTouched] = useState({
    name: false,
    email: false,
    phone: false
  });
  const nameRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const phoneRef = useRef<HTMLInputElement | null>(null);

  // Efecto para reiniciar el estado cuando cambia el tour
  useEffect(() => {
    setError('');
    setFormData({
      name: '',
      email: '',
      phone: '',
      specialRequests: ''
    });
    setTouched({
      name: false,
      email: false,
      phone: false
    });

  }, [tourId, price]);

  useEffect(() => {
    const nextDate = activeAvailableDays[0] || '';
    if (!requestCalendar && (!date || !activeAvailableDays.includes(date))) {
      setDate(nextDate);
    }

    const nextTime = activePickupTime || activeStartTimes[0] || '';
    if (hasPickupWindow) {
      if (selectedTime !== nextTime) {
        setSelectedTime(nextTime);
      }
      return;
    }

    if (hasStartTimes) {
      if (!selectedTime || !activeStartTimes.includes(selectedTime)) {
        setSelectedTime(nextTime);
      }
      return;
    }

    if (selectedTime) {
      setSelectedTime('');
    }
  }, [
    activeAvailableDays,
    activeAvailableDaysKey,
    requestCalendar,
    activeStartTimes,
    activeStartTimesKey,
    activePickupTime,
    hasPickupWindow,
    hasStartTimes,
    date,
    selectedTime,
  ]);

  useEffect(() => {
    setSelectedOptionId((current) => {
      if (!normalizedBookingOptions.length) {
        return null;
      }
      if (current && normalizedBookingOptions.some((option) => option.id === current)) {
        return current;
      }
      return normalizedBookingOptions[0].id;
    });
  }, [normalizedBookingOptions]);

  useEffect(() => {
    setGuests(minGuests);
  }, [selectedOptionId, minGuests]);

  // Validaciones
  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const validatePhone = (phone: string) => {
    const re = /^[0-9+()\s-]{8,20}$/;
    return re.test(phone);
  };

  const validateForm = () => {
    const errors = [];
    if(!date||!activeAvailableDays.includes(date))errors.push(t('errors.invalidDate'));

    if (!formData.name.trim()) errors.push(t('errors.requiredName'));
    if (!formData.email) {
      errors.push(t('errors.requiredEmail'));
    } else if (!validateEmail(formData.email)) {
      errors.push(t('errors.invalidEmail'));
    }
    if (!formData.phone) {
      errors.push(t('errors.requiredPhone'));
    } else if (!validatePhone(formData.phone)) {
      errors.push(t('errors.invalidPhone'));
    }
    if (hasStartTimes && !hasPickupWindow && !requestedTime) {
      errors.push(t('errors.requiredTime'));
    }
    if (effectiveMaxGuests < 1) {
      errors.push(t('errors.maxCapacity', { max: effectiveMaxGuests }));
    }
    if (guests < minGuests) {
      errors.push(t('errors.minCapacity', { min: minGuests }));
    }
    if (guests > effectiveMaxGuests) {
      errors.push(t('errors.maxCapacity', { max: effectiveMaxGuests }));
    }

    return errors;
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Marcar como tocado para mostrar errores
    if (name in touched) {
      setTouched(prev => ({
        ...prev,
        [name]: true
      }));
    }
  };

  const handleBlur = (field: string) => {
    setTouched(prev => ({
      ...prev,
      [field]: true
    }));
  };

  // Calcular el total
  const calculateTotal = () => {
    return calculateBookingTotal(selectedOption?.price ?? price, guests, selectedOption?.pricingMode);
  };

  const reservationNotes = useMemo(() => {
    const notes = formData.specialRequests.trim();
    if (!selectedOption) {
      return notes;
    }

    const optionLine = `${t('selectedOptionNotePrefix')}: ${selectedOption.name}`;
    return notes ? `${optionLine}\n${notes}` : optionLine;
  }, [formData.specialRequests, selectedOption, t]);

  // Manejar el envío del formulario
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if(submittingRef.current||acceptedRef.current)return;

    // Validar formulario
    const errors = validateForm();

    if (errors.length > 0) {
      setError(errors[0]);
      if (!formData.name.trim()) {
        nameRef.current?.focus();
      } else if (!formData.email || !validateEmail(formData.email)) {
        emailRef.current?.focus();
      } else if (!formData.phone || !validatePhone(formData.phone)) {
        phoneRef.current?.focus();
      }

      return;
    }

    submittingRef.current=true;
    const submissionPath=location.pathname;
    try {
      setIsLoading(true);
      setError('');

      recordTourSubmitAttempt();

      // Llamada real a la API
      const response = await fetch('/api/reservations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Locale': locale,
        },
        body: JSON.stringify({
          ...(catalogSlug ? { tourSlug: catalogSlug } : { tourId }),
          tourName,
          date,
          time: requestedTime || undefined,
          guests,
          type: 'tour',
          totalPrice: quoteRequired ? null : calculateTotal(),
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          notes: reservationNotes,
          bookingOptionId: selectedOption?.id,
          bookingOptionName: selectedOption?.name,
        }),
      });

      const data = await response.json();

      if (!response.ok||data?.success!==true) {
        const apiError = typeof data?.error === 'string' ? data.error : t('errorGeneric');
        const debugMessage = typeof data?.debug?.message === 'string' ? data.debug.message : '';
        const displayError = debugMessage ? `${apiError} (${debugMessage})` : apiError;
        setError(displayError);
        if(location.pathname===submissionPath)recordTourRequestError(response.status===429?'rate_limited':response.status>=500?'server_error':response.status>=400?'invalid_request':'unexpected_response');
        return;
      }

      const emailStatus =
        data?.email && typeof data.email.status === 'string'
          ? data.email.status
          : data?.email && typeof data.email.sent === 'boolean'
            ? data.email.sent
              ? 'sent'
              : 'failed'
            : 'unknown';

      // Redirigir a la página de confirmación con los parámetros necesarios
      const searchParams = new URLSearchParams({
        tourId: catalogSlug ?? tourId,
        date,
        ...(requestedTime ? { time: requestedTime } : {}),
        adults: guests.toString(),
        total: quoteRequired ? '' : calculateTotal().toString(),
        emailSent: emailStatus,
        name: encodeURIComponent(formData.name),
        ...(selectedOption?.name ? { option: selectedOption.name } : {})
      });

      acceptedRef.current=true;
      setSuccess(true);
      if(location.pathname===submissionPath)recordTourRequestAccepted();

      // Redirigir después de un breve retraso para mostrar el mensaje de éxito
      setTimeout(() => {
        router.push(`/${locale}/reservas/confirmacion?${searchParams.toString()}`);
      }, 1500);

    } catch (err) {
      setError(t('errorGeneric'));
      console.error('Error al reservar:', err);

      if(location.pathname===submissionPath)recordTourRequestError('network_error');
    } finally {
      submittingRef.current=false;
      setIsLoading(false);
    }
  };

  // Si la reserva fue exitosa, mostrar mensaje de confirmación
  if (success) {
    return (
      <motion.div
        role="status"
        initial={false}
        className="text-center p-8 bg-gradient-to-br from-green-50 to-cyan-50 dark:from-green-900/30 dark:to-cyan-900/20 rounded-2xl border border-green-100 dark:border-green-900/50 shadow-sm"
      >
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/50 mb-4">
          <CheckCircle2 className="w-8 h-8 text-green-600 dark:text-green-400" />
        </div>
        <h3 className="text-xl font-bold text-green-800 dark:text-green-200 mb-2">{t('successTitle')}</h3>
        <p className="text-green-700 dark:text-green-300 mb-6">{t('successDesc')}</p>
        <div className="w-full bg-gray-200 rounded-full h-2.5 dark:bg-gray-700">
          <motion.div
            className="bg-green-500 h-2.5 rounded-full"
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: 1.5, ease: "easeInOut" }}
          />
        </div>
      </motion.div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      onChangeCapture={()=>recordTourFormStart()}
      onClickCapture={event=>{if(event.target instanceof Element&&event.target.closest('button,input,select,textarea'))recordTourFormStart();}}
      className="min-w-0 space-y-6"
      aria-busy={isLoading}
    >
      {/* Encabezado */}
      <div className="mb-5 border-b border-border/70 pb-5">
        <h3 className="mb-2 text-[clamp(1.5rem,2.5vw,2rem)] font-semibold leading-tight tracking-[-0.035em] text-foreground">{t('headerTitle')}</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">{t('headerDesc')}</p>
      </div>

      {normalizedBookingOptions.length > 0 && (
        <div className="space-y-4 border-b border-border/70 pb-5">
          <div>
            <h4 className="text-base font-semibold text-foreground">{t('rideOptionTitle')}</h4>
            <p className="mt-1 text-sm text-muted-foreground">{t('rideOptionHelp')}</p>
          </div>

          <div className="grid gap-2">
            {normalizedBookingOptions.map((option) => {
              const optionMinGuests = Math.max(1, option.minGuests ?? 1);
              const isSelected = option.id === selectedOption?.id;

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSelectedOptionId(option.id)}
                  aria-pressed={isSelected}
                  disabled={isLoading}
                  className={`rounded-2xl border px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none disabled:opacity-70 ${
                    isSelected
                      ? 'border-primary/60 bg-primary/10'
                      : 'border-border bg-background/50 hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{option.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {optionMinGuests > 1 ? t('minimumGuestsOption', { min: optionMinGuests }) : t('soloFriendlyShort')}
                        {' · '}
                        {option.availabilityMode === 'request_based' ? t('requestBasedAvailabilityShort') : t('fixedAvailabilityShort')}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-base font-bold text-primary">Q{option.price.toLocaleString()}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {option.pricingMode === 'per_group' ? t('perGroup') : t('perPerson')}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedOption && (
            <div className="rounded-xl border border-border/80 bg-background/50 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">{selectedOption.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {selectedOption.description || selectedOption.durationLabel || t('optionFlexibleFallback')}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-3">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{t('durationLabel')}</p>
                  <p className="mt-1 text-sm text-foreground">
                    {selectedOption.durationLabel ?? t('optionFlexibleFallback')}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{t('availabilityLabel')}</p>
                  <p className="mt-1 text-sm text-foreground">
                    {selectedOption.availabilityMode === 'request_based' ? t('requestBasedAvailabilityShort') : t('fixedAvailabilityShort')}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{t('groupSizeLabel')}</p>
                  <p className="mt-1 text-sm text-foreground">
                    {Math.max(1, selectedOption.minGuests ?? 1) > 1
                      ? t('minimumGuestsOption', { min: Math.max(1, selectedOption.minGuests ?? 1) })
                      : t('soloFriendlyShort')}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Fecha y Hora */}
      <div className="grid grid-cols-1 gap-4">
        {/* Fecha */}
        <div>
          <label htmlFor={fieldId + '-date'} className="block text-sm font-medium text-foreground/90 mb-1.5 flex items-center">
            <Calendar className="w-4 h-4 mr-2 text-primary" />
            {t('dateLabel')}
          </label>
          <div className="relative">
            {requestCalendar?<input type="date" id={fieldId+'-date'} value={date}
                min={activeAvailableDays[0]} max={activeAvailableDays.at(-1)}
                aria-invalid={!!date&&!activeAvailableDays.includes(date)}
                onChange={e=>setDate(e.target.value)} disabled={isLoading}
                className="min-h-[48px] min-w-0 w-full rounded-xl border border-border bg-background/70 p-3 text-base text-foreground focus:ring-2 focus:ring-primary"
              />:<>
            <select
              id={fieldId + '-date'}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-border bg-background/70 text-foreground p-3.5 text-sm appearance-none pr-10 focus:ring-2 focus:ring-primary focus:border-primary/50 transition-colors motion-reduce:transition-none"
              disabled={isLoading}
            >
              {activeAvailableDays.map((day, index) => {
                const dateObj = new Date(`${day}T00:00:00`);

                return (
                  <option key={index} value={day}>
                    {dateObj.toLocaleDateString(dateLocale, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short'
                    })}
                    {`, ${dateObj.toLocaleDateString(dateLocale, { year: 'numeric' })}`}
                  </option>
                );
              })}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
              <ChevronDown className="w-4 h-4" />
            </div>
            </>}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {selectedAvailabilityMode === 'request_based' ? t('dateHelpFlexible') : t('dateHelp')}
          </p>
          {!!date&&!activeAvailableDays.includes(date)&&<p role="alert" className="mt-1 text-xs text-red-600">{t('errors.invalidDate')}</p>}
        </div>

        {/* Hora */}
        <div>
          <label htmlFor={hasStartTimes && !hasPickupWindow ? fieldId + '-time' : undefined} className="block text-sm font-medium text-foreground/90 mb-1.5 flex items-center">
            <Clock className="w-4 h-4 mr-2 text-primary" />
            {t('timeLabel')}
          </label>
          <div className="w-full rounded-xl border border-border bg-background/70 text-foreground p-3.5 text-sm">
            {hasPickupWindow ? (
              <div className="w-full bg-transparent text-sm">
                {t('pickupWindowValue', { time: pickupTimeLabel })}
              </div>
            ) : hasStartTimes ? (
              <select
                id={fieldId + '-time'}
              value={selectedTime}
                onChange={(e) => setSelectedTime(e.target.value)}
                className="w-full min-w-0 bg-transparent text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                disabled={isLoading}
              >
                {activeStartTimes.map((timeOption) => (
                  <option key={timeOption} value={timeOption}>
                    {timeOption}
                  </option>
                ))}
              </select>
            ) : (
              t('timeToConfirm')
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {hasPickupWindow ? t('pickupWindowHelp') : hasStartTimes ? t('timeHelpSelectable') : t('timeHelpFlexible')}
          </p>
        </div>
      </div>

      {/* Participantes */}
      <div className="grid grid-cols-1 gap-4">
        <div>
          <label htmlFor={fieldId + '-guests'} className="block text-sm font-medium text-foreground/90 mb-1.5 flex items-center">
            <User className="w-4 h-4 mr-2 text-primary" />
            {t('adultsLabel')}
          </label>
          <select
            id={fieldId + '-guests'}
              value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="w-full rounded-xl border border-border bg-background/70 text-foreground p-3.5 text-sm focus:ring-2 focus:ring-primary focus:border-primary/50 transition-colors motion-reduce:transition-none"
            disabled={isLoading}
          >
            {guestOptions.map((guestCount) => (
              <option key={guestCount} value={guestCount}>
                {guestCount} {guestCount === 1 ? t('adultsSingular') : t('adultsPlural')}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted-foreground">
            {t('guestRangeHelp', { min: minGuests, max: effectiveMaxGuests })}
          </p>
        </div>
      </div>

      {/* Información del Contacto */}
      <div className="border-t border-border/70 pt-5">
        <h3 className="mb-4 flex items-center text-lg font-semibold text-foreground">
          <Info className="w-5 h-5 mr-2 text-primary" />
          {t('contactTitle')}
        </h3>

        <div className="space-y-4">
          {/* Nombre */}
          <div>
            <label htmlFor={fieldId + '-name'} className="block text-sm font-medium text-foreground/90 mb-1.5">
              {t('nameLabel')} <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                id={fieldId + '-name'}
                name="name"
                autoComplete="name"
                aria-required="true"
                ref={nameRef}
                value={formData.name}
                onChange={handleInputChange}
                onBlur={() => handleBlur('name')}
                className={`w-full rounded-xl border ${touched.name && !formData.name.trim()
                  ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                  : 'border-border focus:ring-2 focus:ring-primary focus:border-transparent'
                  } bg-background/70 text-foreground p-3.5 text-sm transition-colors motion-reduce:transition-none`}
                placeholder={t('namePlaceholder')}
                disabled={isLoading}
                aria-invalid={touched.name && !formData.name.trim()}
                aria-describedby={touched.name && !formData.name.trim() ? fieldId + '-name-error' : undefined}
              />
              {touched.name && !formData.name.trim() && (
                <p id={fieldId + '-name-error'} className="mt-1 text-sm text-red-600">{t('nameErrorRequired')}</p>
              )}
            </div>
          </div>

          {/* Email */}
          <div>
            <label htmlFor={fieldId + '-email'} className="block text-sm font-medium text-foreground/90 mb-1.5">
              {t('emailLabel')} <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="email"
                id={fieldId + '-email'}
                name="email"
                autoComplete="email"
                aria-required="true"
                ref={emailRef}
                value={formData.email}
                onChange={handleInputChange}
                onBlur={() => handleBlur('email')}
                className={`w-full rounded-xl border ${touched.email && (!formData.email || !validateEmail(formData.email))
                  ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                  : 'border-border focus:ring-2 focus:ring-primary focus:border-transparent'
                  } bg-background/70 text-foreground p-3.5 text-sm transition-colors motion-reduce:transition-none`}
                placeholder={t('emailPlaceholder')}
                disabled={isLoading}
                aria-invalid={touched.email && (!formData.email || !validateEmail(formData.email))}
                aria-describedby={touched.email && (!formData.email || !validateEmail(formData.email)) ? fieldId + '-email-error' : undefined}
              />
              {touched.email && (!formData.email || !validateEmail(formData.email)) && (
                <p id={fieldId + '-email-error'} className="mt-1 text-sm text-red-600">
                  {!formData.email ? t('emailErrorRequired') : t('emailErrorInvalid')}
                </p>
              )}
            </div>
          </div>

          {/* Teléfono */}
          <div>
            <label htmlFor={fieldId + '-phone'} className="block text-sm font-medium text-foreground/90 mb-1.5">
              {t('phoneLabel')} <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="tel"
                id={fieldId + '-phone'}
                name="phone"
                autoComplete="tel"
                aria-required="true"
                ref={phoneRef}
                value={formData.phone}
                onChange={handleInputChange}
                onBlur={() => handleBlur('phone')}
                className={`w-full rounded-xl border ${touched.phone && (!formData.phone || !validatePhone(formData.phone))
                  ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                  : 'border-border focus:ring-2 focus:ring-primary focus:border-transparent'
                  } bg-background/70 text-foreground p-3.5 text-sm transition-colors motion-reduce:transition-none`}
                placeholder={t('phonePlaceholder')}
                disabled={isLoading}
                aria-invalid={touched.phone && (!formData.phone || !validatePhone(formData.phone))}
                aria-describedby={touched.phone && (!formData.phone || !validatePhone(formData.phone)) ? fieldId + '-phone-error' : undefined}
              />
              {touched.phone && (!formData.phone || !validatePhone(formData.phone)) && (
                <p id={fieldId + '-phone-error'} className="mt-1 text-sm text-red-600">
                  {!formData.phone ? t('phoneErrorRequired') : t('phoneErrorInvalid')}
                </p>
              )}
            </div>
          </div>

          {/* Solicitudes especiales */}
          <div>
            <label htmlFor={fieldId + '-notes'} className="block text-sm font-medium text-foreground/90 mb-1.5">
              {t('specialLabel')}
            </label>
            <textarea
              id={fieldId + '-notes'}
              name="specialRequests"
              value={formData.specialRequests}
              onChange={handleInputChange}
              rows={3}
              className="w-full rounded-xl border border-border bg-background/70 text-foreground p-3.5 text-sm focus:ring-2 focus:ring-primary focus:border-primary/50 transition-colors motion-reduce:transition-none"
              placeholder={t('specialPlaceholder')}
              disabled={isLoading}
            />
          </div>
        </div>
      </div>

      {/* Resumen del precio */}
      {quoteRequired ? <div className="rounded-xl border border-primary/25 bg-background/50 p-4 text-sm"><p className="font-semibold text-foreground">{locale === 'es' ? 'Precio por confirmar' : 'Price to be confirmed'}</p><p className="mt-2 text-muted-foreground">{locale === 'es' ? 'Envía tu solicitud de reserva. Recibirás el importe total y el enlace seguro de Recurrente tras confirmar disponibilidad.' : 'Submit your booking request. You will receive the total and secure Recurrente link once availability is confirmed.'}</p></div> : <div className="rounded-xl border border-border/80 bg-background/50 p-4">
        <div className="mb-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {selectedOption?.name ?? t('summaryTotal')}
          </p>
          <div className="mt-2 flex justify-between">
            <span className="text-muted-foreground">
            {selectedOption?.pricingMode === 'per_group'
              ? selectedOption.name
              : `${guests} ${guests === 1 ? t('adultsSingular') : t('adultsPlural')}`}
            </span>
            <span className="font-medium">Q{calculateTotal().toLocaleString()}</span>
          </div>
        </div>

        <div className="border-t border-border mt-3 pt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 font-semibold" aria-live="polite" aria-atomic="true">
            <span>{t('summaryTotal')}</span>
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">Q{calculateTotal().toLocaleString()}</span>
          </div>
        </div>
      </div>}

      {/* Mensaje de error */}
      {error && (
        <div role="alert" className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-300 text-sm rounded-lg flex items-start">
          <AlertCircle className="w-5 h-5 mr-2 mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <BookingConfidenceNote locale={locale} service="tour" terms={t('footerCancelation')} />

      {/* Botón de reserva */}
      <button
        type="submit"
        disabled={
          isLoading ||
          !date || !activeAvailableDays.includes(date) ||
          !formData.name.trim() ||
          !formData.email ||
          !validateEmail(formData.email) ||
          !formData.phone ||
          !validatePhone(formData.phone) ||
          (hasStartTimes && !hasPickupWindow && !requestedTime) ||
          guests < minGuests ||
          maxCapacity < 1
        }
        className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-[#a9eaf0] bg-[#97e5ec] px-5 text-sm font-semibold text-[#080f13] transition-colors hover:bg-[#b4eef0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-5 h-5 mr-2 motion-safe:animate-spin" />
            {t('submitProcessing')}
          </>
        ) : (
          t('submitCta')
        )}
      </button>

    </form>
  );
}
