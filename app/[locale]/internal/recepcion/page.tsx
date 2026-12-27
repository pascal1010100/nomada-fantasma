'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { stripRequestMetadata } from '@/app/lib/request-metadata';
import { canRequestRecurrentePayment, getRecurrenteQuote, normalizeRecurrentePaymentUrl, RECURRENTE_CARD_FEE_PERCENT } from '@/app/lib/recurrente-payment';
import { findLocalExperience, getLocalExperiencePayment, normalizeLocalExperienceProductUrl } from '@/app/lib/local-experiences';
import { supabase } from '@/app/lib/supabase/client';
import TransitionModal, { ModalStatus } from './components/TransitionModal';

type InternalRequestItem = {
    id: string;
    kind: 'tour' | 'guide' | 'shuttle';
    createdAt: string;
    customerName: string;
    customerEmail: string;
    customerWhatsapp: string | null;
    date: string;
    serviceName: string;
    serviceSlug: string | null;
    requestedTime: string | null;
    partySize: number | null;
    locationLabel: string | null;
    totalPrice: number | null;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod | null;
    paymentAmount: number | null;
    paymentConfirmedAt: string | null;
    details: string;
    status: string | null;
    emailStatus: string | null;
    emailAttempts: number;
    emailLastError: string | null;
    adminNotes: string | null;
    confirmedAt: string | null;
    cancelledAt: string | null;
    provider: {
        name: string | null;
        email: string | null;
        isActive: boolean;
    } | null;
    notificationJobs: Array<{
        id: string;
        created_at: string;
        updated_at: string;
        scheduled_at: string;
        processed_at: string | null;
        status: 'pending' | 'processing' | 'sent' | 'failed' | 'cancelled';
        attempts: number;
        max_attempts: number;
        request_kind: 'tour' | 'guide' | 'shuttle';
        request_id: string;
        recipient_type: 'customer' | 'agency' | 'admin';
        recipient_email: string;
        template: string;
        subject: string | null;
        provider_message_id: string | null;
        last_error: string | null;
    }>;
    notifications: Array<{
        id: string;
        created_at: string;
        request_kind: 'tour' | 'guide' | 'shuttle';
        request_id: string;
        recipient_type: 'customer' | 'agency' | 'admin';
        recipient_email: string;
        channel: 'email';
        template: string;
        delivery_status: 'sent' | 'failed';
        subject: string | null;
        provider_message_id: string | null;
        error_message: string | null;
        triggered_by: string | null;
    }>;
};
type RequestStatus = 'pending' | 'processing' | 'confirmed' | 'cancelled' | 'completed';
type PaymentStatus = 'unpaid' | 'payment_requested' | 'proof_received' | 'paid' | 'failed' | 'refunded';
type PaymentMethod = 'bank_transfer' | 'cash' | 'card' | 'other';

type InternalResponse = {
    success: boolean;
    summary: {
        total: number;
        tours: number;
        guides: number;
        shuttles: number;
        emailFailed: number;
        notificationJobsPending: number;
        notificationJobsFailed: number;
    };
    items: InternalRequestItem[];
};
type NoteQuality = 'strong' | 'weak' | 'risk';
type ToastKind = 'success' | 'error' | 'info';
type ManualEmailTemplate = 'payment_instructions' | 'not_available' | 'booking_confirmed';
type ProviderEmailTemplate = 'provider_confirmation';
type PaymentDraft = { key: string; url: string; reviewed: boolean; pickupTime?: string; connection?: string; dropoff?: string };
type ToastMessage = {
    id: number;
    kind: ToastKind;
    title: string;
    message?: string;
};

type ProcessNotificationsResponse = {
    success: boolean;
    summary: {
        processed: number;
        sent: number;
        failed: number;
        skipped: number;
    };
};

type ProcessNotificationsErrorResponse = {
    error?: string;
    detail?: string;
};

type InternalSessionResponse = {
    success: boolean;
    user: {
        email: string;
        displayName: string;
        actor: string;
        role: 'admin' | 'ops';
        source: 'directory' | 'env_fallback';
    };
};

interface ModalState {
    isOpen: boolean;
    item: InternalRequestItem | null;
    nextStatus: RequestStatus | null;
    title: string;
    description: string;
    confirmLabel: string;
    modalStatus: ModalStatus;
    showNoteInput: boolean;
    initialNote: string;
    noteRequired: boolean;
    noteMinLength: number;
    noteHelper?: string;
}

const PROCESSING_STALE_HOURS = 8;

function toStartOfDay(date: Date) {
    const clone = new Date(date);
    clone.setHours(0, 0, 0, 0);
    return clone;
}

function parseRequestDate(item: InternalRequestItem): Date | null {
    if (!item.date) return null;
    const parsed = new Date(item.date);
    if (!Number.isNaN(parsed.getTime())) return parsed;

    // fallback for YYYY-MM-DD values
    const fallback = new Date(`${item.date}T00:00:00`);
    if (!Number.isNaN(fallback.getTime())) return fallback;
    return null;
}

function getStatusBadgeClasses(status: RequestStatus): string {
    if (status === 'pending') return 'bg-amber-500/15 text-amber-700 border-amber-400/35 dark:text-amber-300';
    if (status === 'processing') return 'bg-sky-500/15 text-sky-700 border-sky-400/35 dark:text-sky-300';
    if (status === 'confirmed') return 'bg-emerald-500/15 text-emerald-700 border-emerald-400/35 dark:text-emerald-300';
    if (status === 'cancelled') return 'bg-rose-500/15 text-rose-700 border-rose-400/35 dark:text-rose-300';
    return 'bg-slate-500/15 text-slate-700 border-slate-400/35 dark:text-slate-300';
}

function getStatusLabel(status: RequestStatus): string {
    if (status === 'pending') return 'Nueva reserva';
    if (status === 'processing') return 'En gestión';
    if (status === 'confirmed') return 'Confirmada';
    if (status === 'cancelled') return 'Cancelada';
    return 'Completada';
}

function getStatusTheme(status: RequestStatus) {
    if (status === 'pending') {
        return {
            rail: 'bg-amber-400',
            focus: 'border-amber-300/45 bg-amber-100/70 text-amber-900 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-100',
            dot: 'bg-amber-400',
            label: 'Revisar y asignar siguiente paso',
            action: 'border-amber-400/35 bg-amber-500/15 text-amber-800 hover:border-amber-400/55 hover:bg-amber-500/20 dark:text-amber-100',
        };
    }

    if (status === 'processing') {
        return {
            rail: 'bg-sky-400',
            focus: 'border-sky-300/45 bg-sky-100/70 text-sky-900 dark:border-sky-400/20 dark:bg-sky-500/10 dark:text-sky-100',
            dot: 'bg-sky-400',
            label: 'Seguimiento activo',
            action: 'border-sky-400/35 bg-sky-500/15 text-sky-800 hover:border-sky-400/55 hover:bg-sky-500/20 dark:text-sky-100',
        };
    }

    if (status === 'confirmed') {
        return {
            rail: 'bg-emerald-400',
            focus: 'border-emerald-300/45 bg-emerald-100/70 text-emerald-900 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-100',
            dot: 'bg-emerald-400',
            label: 'Servicio listo para ejecutar',
            action: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-800 hover:border-emerald-400/55 hover:bg-emerald-500/20 dark:text-emerald-100',
        };
    }

    if (status === 'cancelled') {
        return {
            rail: 'bg-rose-400',
            focus: 'border-rose-300/45 bg-rose-100/70 text-rose-900 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-100',
            dot: 'bg-rose-400',
            label: 'Caso cancelado',
            action: 'border-rose-400/35 bg-rose-500/15 text-rose-800 hover:border-rose-400/55 hover:bg-rose-500/20 dark:text-rose-100',
        };
    }

    return {
        rail: 'bg-slate-400',
        focus: 'border-slate-300/45 bg-slate-100/80 text-slate-800 dark:border-slate-400/20 dark:bg-slate-500/10 dark:text-slate-100',
        dot: 'bg-slate-400',
        label: 'Servicio cerrado',
        action: 'border-slate-400/35 bg-slate-500/15 text-slate-800 hover:border-slate-400/55 hover:bg-slate-500/20 dark:text-slate-100',
    };
}

function getActionButtonClasses(currentStatus: RequestStatus, nextStatus: RequestStatus): string {
    if (nextStatus === 'cancelled') {
        return 'border-rose-400/30 bg-rose-500/10 text-rose-800 hover:border-rose-400/45 hover:bg-rose-500/15 dark:text-rose-100';
    }

    return getStatusTheme(currentStatus).action;
}

function getKindLabel(kind: InternalRequestItem['kind']): string {
    if (kind === 'tour') return 'Tour';
    if (kind === 'guide') return 'Guía';
    return 'Shuttle';
}

function getKindTheme(kind: InternalRequestItem['kind']) {
    if (kind === 'tour') {
        return {
            accent: 'bg-gradient-to-r from-violet-500 via-fuchsia-400 to-pink-400',
            card: 'border-violet-300/50 bg-violet-50/65 hover:border-violet-400/60 hover:shadow-violet-500/10 dark:border-violet-400/25 dark:bg-violet-950/[0.16] dark:hover:border-violet-300/45',
            badge: 'border-violet-400/35 bg-violet-500/12 text-violet-800 dark:text-violet-100',
            panel: 'border-violet-300/30 bg-violet-50/70 dark:border-violet-400/15 dark:bg-violet-950/[0.18]',
            chip: 'border-violet-300/45 bg-violet-100/70 text-violet-800 dark:border-violet-400/20 dark:bg-violet-500/10 dark:text-violet-100',
        };
    }

    if (kind === 'guide') {
        return {
            accent: 'bg-gradient-to-r from-emerald-500 via-teal-400 to-lime-300',
            card: 'border-emerald-300/50 bg-emerald-50/65 hover:border-emerald-400/60 hover:shadow-emerald-500/10 dark:border-emerald-400/25 dark:bg-emerald-950/[0.16] dark:hover:border-emerald-300/45',
            badge: 'border-emerald-400/35 bg-emerald-500/12 text-emerald-800 dark:text-emerald-100',
            panel: 'border-emerald-300/30 bg-emerald-50/70 dark:border-emerald-400/15 dark:bg-emerald-950/[0.18]',
            chip: 'border-emerald-300/45 bg-emerald-100/70 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-100',
        };
    }

    return {
        accent: 'bg-gradient-to-r from-cyan-500 via-sky-400 to-blue-400',
        card: 'border-cyan-300/50 bg-cyan-50/65 hover:border-cyan-400/60 hover:shadow-cyan-500/10 dark:border-cyan-400/25 dark:bg-cyan-950/[0.16] dark:hover:border-cyan-300/45',
        badge: 'border-cyan-400/35 bg-cyan-500/12 text-cyan-800 dark:text-cyan-100',
        panel: 'border-cyan-300/30 bg-cyan-50/70 dark:border-cyan-400/15 dark:bg-cyan-950/[0.18]',
        chip: 'border-cyan-300/45 bg-cyan-100/70 text-cyan-800 dark:border-cyan-400/20 dark:bg-cyan-500/10 dark:text-cyan-100',
    };
}

function getEmailStatusLabel(status: string | null): string {
    if (status === 'sent') return 'Enviado';
    if (status === 'failed') return 'Fallido';
    if (status === 'pending') return 'Pendiente';
    if (status === 'not_requested') return 'No solicitado';
    return 'Sin dato';
}

function getEmailStatusClasses(status: string | null): string {
    if (status === 'sent') return 'border-emerald-400/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    if (status === 'failed') return 'border-rose-400/30 bg-rose-500/10 text-rose-700 dark:text-rose-300';
    if (status === 'pending') return 'border-amber-400/30 bg-amber-500/10 text-amber-700 dark:text-amber-300';
    return 'border-border bg-background/70 text-muted-foreground';
}

function getPaymentStatusLabel(status: PaymentStatus): string {
    if (status === 'payment_requested') return 'Pago solicitado';
    if (status === 'proof_received') return 'Comprobante recibido';
    if (status === 'paid') return 'Pago confirmado';
    if (status === 'failed') return 'Pago con problema';
    if (status === 'refunded') return 'Reembolsado';
    return 'Sin pago';
}

function getPaymentStatusClasses(status: PaymentStatus): string {
    if (status === 'paid') return 'border-emerald-400/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200';
    if (status === 'payment_requested') return 'border-cyan-400/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-200';
    if (status === 'proof_received') return 'border-violet-400/30 bg-violet-500/10 text-violet-700 dark:text-violet-200';
    if (status === 'failed') return 'border-rose-400/30 bg-rose-500/10 text-rose-700 dark:text-rose-200';
    if (status === 'refunded') return 'border-slate-400/30 bg-slate-500/10 text-slate-700 dark:text-slate-200';
    return 'border-amber-400/30 bg-amber-500/10 text-amber-700 dark:text-amber-200';
}

function getPaymentMethodLabel(method: PaymentMethod | null): string {
    if (method === 'bank_transfer') return 'Transferencia';
    if (method === 'cash') return 'Efectivo';
    if (method === 'card') return 'Tarjeta';
    if (method === 'other') return 'Otro';
    return 'Sin método';
}

function getNotificationRecipientLabel(type: InternalRequestItem['notifications'][number]['recipient_type']): string {
    if (type === 'customer') return 'Cliente';
    if (type === 'agency') return 'Agencia';
    return 'Admin';
}

function getNotificationTemplateLabel(template: string): string {
    if (template === 'payment_instructions') return 'Pago';
    if (template === 'booking_received_ops') return 'Aviso operativo de solicitud';
    if (template === 'booking_confirmed') return 'Confirmación';
    if (template === 'booking_confirmed_provider') return 'Confirmación proveedor';
    if (template === 'provider_confirmation') return 'Confirmación proveedor';
    if (template === 'booking_cancelled') return 'Cancelación';
    if (template === 'not_available') return 'No disponible';
    return template;
}

function getNotificationStatusClasses(status: 'sent' | 'failed'): string {
    return status === 'sent'
        ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200'
        : 'border-rose-400/25 bg-rose-500/10 text-rose-700 dark:text-rose-200';
}

function getNotificationJobStatusLabel(status: InternalRequestItem['notificationJobs'][number]['status']): string {
    if (status === 'sent') return 'Enviado';
    if (status === 'failed') return 'Fallido';
    if (status === 'processing') return 'Procesando';
    if (status === 'cancelled') return 'Cancelado';
    return 'Pendiente';
}

function getNotificationJobStatusClasses(status: InternalRequestItem['notificationJobs'][number]['status']): string {
    if (status === 'sent') return 'border-emerald-400/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200';
    if (status === 'failed') return 'border-rose-400/25 bg-rose-500/10 text-rose-700 dark:text-rose-200';
    if (status === 'processing') return 'border-sky-400/25 bg-sky-500/10 text-sky-700 dark:text-sky-200';
    if (status === 'cancelled') return 'border-slate-400/25 bg-slate-500/10 text-slate-700 dark:text-slate-300';
    return 'border-amber-400/25 bg-amber-500/10 text-amber-700 dark:text-amber-200';
}

function getChecklist(status: RequestStatus): string {
    if (status === 'pending') return 'Revisar datos e iniciar seguimiento con el proveedor.';
    if (status === 'processing') return 'Esperar respuesta del proveedor y decidir si se confirma o se cancela.';
    if (status === 'confirmed') return 'Revisar detalles finales y cerrar cuando el servicio termine.';
    if (status === 'cancelled') return 'Caso cancelado. Verificar motivo en nota.';
    return 'Caso finalizado. Sin acciones pendientes.';
}

function getLatestProviderNotification(item: InternalRequestItem) {
    return item.notifications.find((notification) => notification.recipient_type === 'agency') ?? null;
}

function isInternalProviderEmail(email: string | null | undefined): boolean {
    return Boolean(email?.trim().toLowerCase().endsWith('@nomadafantasma.com'));
}

function getProviderStatusLabel(item: InternalRequestItem): string {
    const latest = getLatestProviderNotification(item);
    if (isInternalProviderEmail(item.provider?.email)) return 'Correo interno';
    if (latest && (isInternalProviderEmail(latest.recipient_email) || latest.recipient_email.toLowerCase() !== item.provider?.email?.toLowerCase())) return 'Aviso a otro correo';
    if (!item.provider?.email) return 'Sin correo';
    if (!item.provider.isActive) return 'Inactivo';
    if (!latest) return 'Sin envío';
    return latest.delivery_status === 'sent' ? 'Enviado' : 'Falló';
}

function isTestEmail(email: string | null | undefined): boolean {
    const normalized = email?.trim().toLowerCase() ?? '';
    return normalized.endsWith('@example.com') || normalized.endsWith('@example.org') || normalized.endsWith('@example.net');
}

function isLikelyTest(item: InternalRequestItem): boolean {
    return isTestEmail(item.customerEmail) || /^(E2E|TEST)(?:\s|[-_:]|$)/i.test(item.customerName.trim());
}

function getProviderStatusClasses(item: InternalRequestItem): string {
    const latest = getLatestProviderNotification(item);
    if (!item.provider?.email || !item.provider.isActive || isInternalProviderEmail(item.provider.email) || (latest && latest.recipient_email.toLowerCase() !== item.provider.email.toLowerCase())) {
        return 'border-amber-400/25 bg-amber-500/10 text-amber-700 dark:text-amber-200';
    }
    if (!latest) return 'border-border bg-background/70 text-muted-foreground';
    return getNotificationStatusClasses(latest.delivery_status);
}

function formatTimestamp(value: string | null): string {
    if (!value) return '-';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return '-';
    return parsed.toLocaleString();
}

function formatServiceDate(value: string): string {
    if (!value) return 'Sin fecha';
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? new Date(`${value}T12:00:00`)
        : new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return parsed.toLocaleDateString('es-GT', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

function formatMoney(value: number | null, usd = false): string | null {
    if (typeof value !== 'number' || Number.isNaN(value) || value <= 0) return null;
    return `${usd ? 'US
}

function getPartySizeLabel(kind: InternalRequestItem['kind'], value: number | null): string {
    if (!value || value < 1) return kind === 'shuttle' ? 'Sin pasajeros' : 'Sin viajeros';
    const label = kind === 'shuttle' ? (value === 1 ? 'pasajero' : 'pasajeros') : (value === 1 ? 'viajero' : 'viajeros');
    return `${value} ${label}`;
}

function getTimingLabel(item: InternalRequestItem): string {
    if (!item.requestedTime) return item.kind === 'shuttle' ? 'Sin hora' : 'Por confirmar';
    return item.requestedTime;
}

function shouldShowTiming(item: InternalRequestItem): boolean {
    return Boolean(item.requestedTime);
}

function getCriticalAlerts(item: InternalRequestItem, status: RequestStatus): string[] {
    const alerts: string[] = [];
    const requestDate = parseRequestDate(item);
    const today = toStartOfDay(new Date());

    if (requestDate && requestDate < today && status === 'confirmed') {
        alerts.push('Servicio confirmado con fecha vencida');
    }

    if (item.emailStatus === 'failed') {
        alerts.push('Correo al cliente falló');
    }

    if (item.paymentStatus === 'failed') {
        alerts.push('Pago con problema');
    }

    if (item.notificationJobs.some((job) => job.status === 'failed')) {
        alerts.push('Hay correos programados fallidos');
    }

    return alerts;
}

function getServiceWindowBadge(item: InternalRequestItem, status: RequestStatus) {
    const requestDate = parseRequestDate(item);
    if (!requestDate || status === 'cancelled' || status === 'completed') return null;

    const today = toStartOfDay(new Date());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (requestDate < today && status === 'confirmed') {
        return {
            label: 'Vencida',
            className: 'border-rose-400/30 bg-rose-500/15 text-rose-700 dark:text-rose-300',
        };
    }

    if (requestDate.getTime() === today.getTime()) {
        return {
            label: 'Hoy',
            className: 'border-amber-400/30 bg-amber-500/15 text-amber-300',
        };
    }

    if (requestDate.getTime() === tomorrow.getTime()) {
        return {
            label: 'Mañana',
            className: 'border-sky-400/30 bg-sky-500/15 text-sky-300',
        };
    }

    return null;
}

function getNotePreview(note: string, limit = 110): string {
    const cleanNote = getReadableAdminNote(note);
    if (cleanNote.length <= limit) return cleanNote;
    return `${cleanNote.slice(0, limit)}...`;
}

function getReadableAdminNote(note: string | null | undefined): string {
    const cleanNote = stripRequestMetadata(note);
    if (!cleanNote) return '';

    const normalizedLines = cleanNote
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) =>
            line
                .replace(/^\[[^\]]+\]\s*/, '')
                .replace(/^\([^)]+\)\s*/, '')
                .replace(/^(pending|processing|confirmed|cancelled|completed):\s*/i, '')
                .replace(/^email:booking_confirmed\s*$/i, 'Se envió la confirmación final al cliente')
                .replace(/^email:payment_instructions\s*$/i, 'Se enviaron instrucciones de pago al cliente')
                .replace(/^email:not_available\s*$/i, 'Se avisó al cliente que no hay disponibilidad')
                .replace(/^email:auto_booking_cancelled_customer:sent\s*$/i, 'Se avisó la cancelación al cliente')
                .replace(/^email:auto_booking_cancelled_agency:sent\s*$/i, 'Se avisó la cancelación al proveedor')
                .replace(/^email:auto_booking_cancelled_customer:failed\s*$/i, 'Falló el correo de cancelación al cliente')
                .replace(/^email:auto_booking_cancelled_agency:failed\s*$/i, 'Falló el correo de cancelación al proveedor')
                .replace(/^email:[^:]+:\w+\s*/i, '')
                .trim()
        )
        .filter(Boolean);

    if (normalizedLines.length === 0) return '';
    return normalizedLines[normalizedLines.length - 1];
}

function summarizeLocationLabel(value: string | null, kind: InternalRequestItem['kind']): string | null {
    if (!value) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;

    if (kind === 'tour') {
        if (/por confirmar|to be confirmed/i.test(trimmed)) {
            return 'Meetup por confirmar';
        }
        if (trimmed.length > 72) {
            return `${trimmed.slice(0, 72)}...`;
        }
    }

    return trimmed;
}

function noteHasAgencyEvidence(note: string): boolean {
    return /\bagencia\b/i.test(note);
}

function noteHasConfirmationEvidence(note: string): boolean {
    return /\bconfirm\w*\b/i.test(note);
}

function noteHasServiceExecutionEvidence(note: string): boolean {
    return /\b(servicio|tour|shuttle|traslado|realiz\w*|ejecut\w*|complet\w*)\b/i.test(note);
}

function noteHasReasonEvidence(note: string): boolean {
    return /\b(motivo|raz[oó]n|cancel\w*|cliente|agencia|no\s+disponible)\b/i.test(note);
}

function noteHasTemporalEvidence(note: string): boolean {
    return /\b(fecha|hora|hoy|ayer)\b/i.test(note) || /\b\d{1,2}:\d{2}\b/.test(note) || /\b\d{4}-\d{2}-\d{2}\b/.test(note);
}

function getTransitionHelper(fromStatus: RequestStatus, toStatus: RequestStatus): string {
    if (fromStatus === 'processing' && toStatus === 'confirmed') {
        return 'Debes confirmar que la agencia respondió. Incluye agencia, confirmación y fecha/hora.';
    }
    if (fromStatus === 'processing' && toStatus === 'cancelled') {
        return 'Debes registrar motivo de cancelación y contexto (cliente/agencia).';
    }
    if (fromStatus === 'confirmed' && toStatus === 'completed') {
        return 'Confirma que el servicio YA ocurrió. No usar para cierre administrativo.';
    }
    if (fromStatus === 'confirmed' && toStatus === 'cancelled') {
        return 'Registra por qué se cayó un caso ya confirmado.';
    }
    return `Debes documentar el cambio a ${toStatus} con contexto claro.`;
}

function getNoteQuality(status: RequestStatus, note: string | null): NoteQuality {
    const cleanNote = stripRequestMetadata(note);
    if (!(status === 'confirmed' || status === 'cancelled' || status === 'completed')) return 'strong';
    if (!cleanNote || cleanNote.trim().length < 18) return 'risk';

    const normalized = cleanNote.trim();
    const hasTime = noteHasTemporalEvidence(normalized);
    if (status === 'confirmed') {
        if (noteHasAgencyEvidence(normalized) && noteHasConfirmationEvidence(normalized) && hasTime) return 'strong';
        if (noteHasAgencyEvidence(normalized) || noteHasConfirmationEvidence(normalized)) return 'weak';
        return 'risk';
    }
    if (status === 'cancelled') {
        if (noteHasReasonEvidence(normalized) && hasTime) return 'strong';
        if (noteHasReasonEvidence(normalized)) return 'weak';
        return 'risk';
    }
    if (status === 'completed') {
        if (noteHasServiceExecutionEvidence(normalized) && hasTime) return 'strong';
        if (noteHasServiceExecutionEvidence(normalized)) return 'weak';
        return 'risk';
    }
    return 'weak';
}

function renderQualityBadge(status: RequestStatus, note: string | null) {
    const quality = getNoteQuality(status, note);
    if (quality === 'strong') {
        return <span className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-700 dark:text-emerald-300">Confiable</span>;
    }
    if (quality === 'weak') {
        return <span className="inline-flex items-center rounded-full border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-300">Débil</span>;
    }
    return <span className="inline-flex items-center rounded-full border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 text-xs text-rose-700 dark:text-rose-300">Riesgo</span>;
}

export default function RecepcionRequestsPage() {
    const params = useParams<{ locale?: string | string[] }>();
    const rawLocale = params?.locale;
    const locale = Array.isArray(rawLocale) ? rawLocale[0] : rawLocale || 'es';
    const router = useRouter();
    const [actor, setActor] = useState('recepcion');
    const [operatorEmail, setOperatorEmail] = useState('');
    const [operatorName, setOperatorName] = useState('');
    const [operatorRole, setOperatorRole] = useState<'admin' | 'ops' | null>(null);
    const [accessSource, setAccessSource] = useState<'directory' | 'env_fallback' | null>(null);
    const [authLoading, setAuthLoading] = useState(true);
    const [loading, setLoading] = useState(false);
    const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
    const [emailActionLoadingId, setEmailActionLoadingId] = useState<string | null>(null);
    const [paymentActionLoadingId, setPaymentActionLoadingId] = useState<string | null>(null);
    const [paymentDraft, setPaymentDraft] = useState<PaymentDraft | null>(null);
    const [quoteDrafts, setQuoteDrafts] = useState<Record<string, { amount: string; reviewed: boolean }>>({});
    const [quoteSaving, setQuoteSaving] = useState<string | null>(null);
    const [recurrenteReferences, setRecurrenteReferences] = useState<Record<string, string>>({});
    const [reviewLinks, setReviewLinks] = useState<Record<string, string>>({});
    const [notificationJobsLoading, setNotificationJobsLoading] = useState(false);

    // Modern Modal State
    const [modal, setModal] = useState<ModalState>({
        isOpen: false,
        item: null,
        nextStatus: null,
        title: '',
        description: '',
        confirmLabel: '',
        modalStatus: 'processing',
        showNoteInput: true,
        initialNote: '',
        noteRequired: false,
        noteMinLength: 0,
    });
    const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
    const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
    const [error, setError] = useState('');
    const [data, setData] = useState<InternalResponse | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
    const [kindFilter, setKindFilter] = useState<'all' | InternalRequestItem['kind']>('all');
    const [showTests, setShowTests] = useState(false);
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [toasts, setToasts] = useState<ToastMessage[]>([]);
    const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

    const pushToast = (kind: ToastKind, title: string, message?: string) => {
        const toast: ToastMessage = {
            id: Date.now() + Math.floor(Math.random() * 1000),
            kind,
            title,
            message,
        };
        setToasts((prev) => [...prev, toast]);
        window.setTimeout(() => {
            setToasts((prev) => prev.filter((entry) => entry.id !== toast.id));
        }, 3600);
    };

    useEffect(() => {
        let active = true;

        const loadUser = async () => {
            let authResult: Awaited<ReturnType<typeof supabase.auth.getUser>>;

            try {
                authResult = await supabase.auth.getUser();
            } catch {
                if (!active) return;
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                return;
            }

            const { data, error: authError } = authResult;

            if (!active) return;

            if (authError) {
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                return;
            }

            const user = data.user;

            if (!user?.email) {
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}`);
                return;
            }

            try {
                const sessionResponse = await fetch('/api/internal/session');
                const payload = (await sessionResponse.json()) as InternalSessionResponse | { error?: string };

                if (!active) return;

                if (!sessionResponse.ok || !('success' in payload)) {
                    await supabase.auth.signOut();
                    const errorCode = sessionResponse.status === 403 ? 'not-allowed' : 'auth-required';
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=${errorCode}`);
                    return;
                }

                setOperatorEmail(payload.user.email);
                setOperatorName(payload.user.displayName);
                setOperatorRole(payload.user.role);
                setAccessSource(payload.user.source);
                setActor(payload.user.actor);
                setAuthLoading(false);
            } catch {
                if (!active) return;
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
            }
        };

        void loadUser();

        return () => {
            active = false;
        };
    }, [locale, router]);

    useEffect(() => {
        if (!authLoading) {
            void fetchRequests();
        }
    }, [authLoading]);

    const canFetch = !authLoading;

    const normalizeStatus = (status: string | null): RequestStatus => {
        if (status === 'processing' || status === 'confirmed' || status === 'cancelled' || status === 'completed') {
            return status;
        }
        return 'pending';
    };

    const filteredItems = useMemo(() => {
        const items = data?.items ?? [];
        const normalizedQuery = searchQuery.trim().toLowerCase();
        return items.filter((item) => {
            if (!showTests && isLikelyTest(item)) return false;
            const normalizedStatus = normalizeStatus(item.status);
            if (statusFilter !== 'all' && normalizedStatus !== statusFilter) return false;
            if (kindFilter !== 'all' && item.kind !== kindFilter) return false;

            if (normalizedQuery) {
                const searchableText = [
                    item.id,
                    item.serviceName,
                    item.customerName,
                    item.customerEmail,
                    item.customerWhatsapp,
                    item.locationLabel,
                    item.details,
                    item.adminNotes,
                    getKindLabel(item.kind),
                    getStatusLabel(normalizedStatus),
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();

                if (!searchableText.includes(normalizedQuery)) return false;
            }

            const createdAt = new Date(item.createdAt);
            if (Number.isNaN(createdAt.getTime())) return false;

            if (dateFrom) {
                const fromStart = new Date(`${dateFrom}T00:00:00`);
                if (!Number.isNaN(fromStart.getTime()) && createdAt < fromStart) return false;
            }

            if (dateTo) {
                const toEnd = new Date(`${dateTo}T23:59:59.999`);
                if (!Number.isNaN(toEnd.getTime()) && createdAt > toEnd) return false;
            }

            return true;
        });
    }, [data, searchQuery, statusFilter, kindFilter, dateFrom, dateTo, showTests]);

    const commercial = useMemo(() => {
        const items = filteredItems.filter((item) => !isLikelyTest(item));
        const open = items.filter((item) => ['pending', 'processing'].includes(normalizeStatus(item.status)) && item.paymentStatus !== 'paid' && item.paymentStatus !== 'refunded');
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
        const upcoming = open.filter((item) => item.date.slice(0, 10) >= today);
        const isUSD = (item: InternalRequestItem) => item.kind === 'tour' && Boolean(findLocalExperience(item.serviceSlug ?? undefined));
        return {
            open: open.filter(item=>!isUSD(item)).reduce((sum, item) => sum + (item.totalPrice ?? 0), 0),
            upcoming: upcoming.filter(item=>!isUSD(item)).reduce((sum, item) => sum + (item.totalPrice ?? 0), 0),
            count: upcoming.length,
            paid: items.filter((item) => item.paymentStatus === 'paid' && !isUSD(item)).reduce((sum, item) => sum + (item.paymentAmount ?? 0), 0),
            paidUSD: items.filter(item => item.paymentStatus === 'paid' && isUSD(item)).reduce((sum, item) => sum + (item.paymentAmount ?? 0), 0),
            pendingCommission: items.filter(item => item.paymentStatus === 'paid' && isUSD(item) && normalizeStatus(item.status) === 'confirmed' && item.adminNotes?.includes('[[meta:commission_status=pending]]')).length,
        };
    }, [filteredItems]);

    const summary = useMemo(
        () => ({
            total: filteredItems.length,
            tours: filteredItems.filter((item) => item.kind === 'tour').length,
            guides: filteredItems.filter((item) => item.kind === 'guide').length,
            shuttles: filteredItems.filter((item) => item.kind === 'shuttle').length,
            emailFailed: filteredItems.filter((item) => item.emailStatus === 'failed').length,
            notificationJobsPending: filteredItems.reduce(
                (count, item) => count + item.notificationJobs.filter((job) => job.status === 'pending' || job.status === 'processing').length,
                0
            ),
            notificationJobsFailed: filteredItems.reduce(
                (count, item) => count + item.notificationJobs.filter((job) => job.status === 'failed').length,
                0
            ),
            notificationJobsSent: filteredItems.reduce(
                (count, item) => count + item.notificationJobs.filter((job) => job.status === 'sent').length,
                0
            ),
            notificationJobsTotal: filteredItems.reduce(
                (count, item) => count + item.notificationJobs.length,
                0
            ),
            lastNotificationProcessedAt: filteredItems.reduce<string | null>((latest, item) => {
                const processedJobs = item.notificationJobs
                    .map((job) => job.processed_at)
                    .filter((value): value is string => Boolean(value));
                if (processedJobs.length === 0) return latest;
                const itemLatest = processedJobs.sort().at(-1) ?? null;
                if (!itemLatest) return latest;
                return !latest || itemLatest > latest ? itemLatest : latest;
            }, null),
        }),
        [filteredItems]
    );

    const queueSummary = useMemo(() => ({
        pending: filteredItems.filter((item) => normalizeStatus(item.status) === 'pending').length,
        processing: filteredItems.filter((item) => normalizeStatus(item.status) === 'processing').length,
        confirmed: filteredItems.filter((item) => normalizeStatus(item.status) === 'confirmed').length,
        closed: filteredItems.filter((item) => {
            const status = normalizeStatus(item.status);
            return status === 'completed' || status === 'cancelled';
        }).length,
    }), [filteredItems]);

    const operations = useMemo(() => {
        const now = new Date();
        const todayStart = toStartOfDay(now);
        const staleThreshold = new Date(now.getTime() - PROCESSING_STALE_HOURS * 60 * 60 * 1000);

        let pendingToday = 0;
        let processingStale = 0;
        let confirmedOverdue = 0;

        for (const item of filteredItems) {
            const status = normalizeStatus(item.status);
            const createdAt = new Date(item.createdAt);
            const requestDate = parseRequestDate(item);

            if (status === 'pending' && !Number.isNaN(createdAt.getTime()) && createdAt >= todayStart) {
                pendingToday += 1;
            }

            if (status === 'processing' && !Number.isNaN(createdAt.getTime()) && createdAt < staleThreshold) {
                processingStale += 1;
            }

            if (status === 'confirmed' && requestDate && requestDate < todayStart) {
                confirmedOverdue += 1;
            }
        }

        return {
            pendingToday,
            processingStale,
            confirmedOverdue,
        };
    }, [filteredItems]);

    const fetchRequests = async () => {
        if (!canFetch) return;

        setLoading(true);
        setError('');

        try {
            const response = await fetch('/api/internal/requests?limit=100', {
                headers: {
                },
            });

            const payload = (await response.json()) as InternalResponse | { error?: string };
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                setData(null);
                const message = payload && typeof payload === 'object' && 'error' in payload ? payload.error || 'Error' : 'Error';
                setError(message);
                pushToast('error', 'No se pudo cargar el panel', message);
                return;
            }

            setData(payload as InternalResponse);
            setLastSyncAt(new Date().toLocaleString());
            pushToast('success', 'Panel actualizado', 'Reservas sincronizadas correctamente.');
        } catch (requestError) {
            setData(null);
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setLoading(false);
        }
    };

    const signOutOperator = async () => {
        await supabase.auth.signOut();
        setData(null);
        setError('');
        pushToast('info', 'Sesión cerrada', 'Tu sesión fue cerrada.');
        router.replace(`/${locale}/internal/login`);
    };

    const getActions = (status: RequestStatus): Array<{ label: string; to: RequestStatus }> => {
        if (status === 'pending') return [{ label: 'Iniciar gestión', to: 'processing' }, { label: 'Cancelar', to: 'cancelled' }];
        if (status === 'processing') return [{ label: 'Confirmar', to: 'confirmed' }, { label: 'Cancelar', to: 'cancelled' }];
        if (status === 'confirmed') return [{ label: 'Completar', to: 'completed' }, { label: 'Cancelar', to: 'cancelled' }];
        return [];
    };

    const getEmailActions = (item: InternalRequestItem, status: RequestStatus): Array<{ label: string; template: ManualEmailTemplate }> => {
        if (status === 'processing') {
            return [
                ...(canRequestRecurrentePayment(item.paymentStatus) ? [{ label: 'Preparar pago', template: 'payment_instructions' as const }] : []),
                { label: 'No disponible', template: 'not_available' },
            ];
        }
        if (status === 'confirmed') {
            return [{ label: 'Enviar confirmación', template: 'booking_confirmed' }];
        }
        return [];
    };

    const toggleNote = (item: InternalRequestItem) => {
        const key = `${item.kind}-${item.id}`;
        setExpandedNotes((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const toggleCard = (item: InternalRequestItem) => {
        const key = `${item.kind}-${item.id}`;
        setExpandedCards((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const updateStatus = async (item: InternalRequestItem, nextStatus: RequestStatus) => {
        const currentStatus = normalizeStatus(item.status);
        if (currentStatus === nextStatus) return;

        // NEW: Open modern modal instead of using browser native methods
        if (nextStatus === 'confirmed') {
            setModal({
                isOpen: true,
                item,
                nextStatus,
                title: 'Confirmar reserva',
                description: `Estás a punto de confirmar la reserva de ${item.customerName}. Se avisará al proveedor y se enviará el correo final al cliente.`,
                confirmLabel: 'Confirmar y enviar correo',
                modalStatus: 'confirmed',
                showNoteInput: true,
                initialNote: 'Reserva confirmada y correo final enviado automáticamente',
                noteRequired: false,
                noteMinLength: 0,
            });
            return;
        }

        if (nextStatus === 'completed') {
            setModal({
                isOpen: true,
                item,
                nextStatus,
                title: 'Cerrar reserva completada',
                description: 'Confirma que el servicio se realizó con éxito para cerrar este caso.',
                confirmLabel: 'Cerrar reserva',
                modalStatus: 'completed',
                showNoteInput: true,
                initialNote: 'Servicio ejecutado y finalizado correctamente',
                noteRequired: false,
                noteMinLength: 0,
            });
            return;
        }

        if (nextStatus === 'cancelled') {
            const helper = getTransitionHelper(currentStatus, nextStatus);
            setModal({
                isOpen: true,
                item,
                nextStatus,
                title: 'Cancelar reserva',
                description: helper,
                confirmLabel: 'Confirmar cancelación',
                modalStatus: 'cancelled',
                showNoteInput: true,
                initialNote: '',
                noteRequired: true,
                noteMinLength: 5,
                noteHelper: 'Explica el motivo de la cancelación para que el equipo lo entienda después.',
            });
            return;
        }

        // For other transitions (e.g. processing)
        executeStatusUpdate(item, nextStatus, '');
    };

    const executeStatusUpdate = async (item: InternalRequestItem, nextStatus: RequestStatus, note: string) => {
        const currentStatus = normalizeStatus(item.status);
        
        // Final client-side validation for cancellations
        if (nextStatus === 'cancelled' && note.trim().length < 5) {
            pushToast('error', 'Nota requerida', 'Por favor escribe el motivo de la cancelación.');
            return;
        }

        setActionLoadingId(`${item.kind}-${item.id}-${nextStatus}`);
        setError('');
        try {
            const response = await fetch('/api/internal/requests/status', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
                body: JSON.stringify({
                    kind: item.kind,
                    id: item.id,
                    currentStatus,
                    nextStatus,
                    note: note || undefined,
                }),
            });

            const payload = await response.json();
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                if (response.status === 409) {
                    setError('Otro operador actualizó este caso. Actualiza la lista.');
                    pushToast('error', 'Conflicto de actualización', 'Otro operador ya cambió este caso.');
                    return;
                }
                const message = payload?.error || 'No se pudo actualizar estado.';
                setError(message);
                pushToast('error', 'No se pudo actualizar el estado', message);
                return;
            }

            pushToast('success', 'Reserva actualizada', 'El cambio se guardó correctamente.');
            if (typeof payload?.warning === 'string' && payload.warning.trim()) {
                pushToast('info', 'Notificación pendiente de revisión', payload.warning);
            }
            
            // Elite Automation: Send voucher if confirmed
            if (nextStatus === 'confirmed') {
                try {
                    pushToast('info', 'Enviando confirmación...', 'Estamos enviando el correo final al cliente.');
                    await sendCustomerEmail(item, 'booking_confirmed');
                } catch (emailErr) {
                    console.error('Failed to auto-send voucher:', emailErr);
                    pushToast('error', 'No se pudo enviar la confirmación', 'La reserva se actualizó, pero el correo falló.');
                }
            }

            await fetchRequests();
            setModal(prev => ({ ...prev, isOpen: false }));
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setActionLoadingId(null);
        }
    };

    const saveTourQuote = async (item: InternalRequestItem) => {
        const draft = quoteDrafts[item.id];
        const baseAmount = Number(draft?.amount);
        if (!draft?.reviewed || !Number.isFinite(baseAmount) || baseAmount < 5) return;
        setQuoteSaving(item.id);
        try {
            const response = await fetch('/api/internal/requests/quote', { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'x-admin-actor': actor.trim() || 'recepcion' }, body: JSON.stringify({ id: item.id, baseAmount, availabilityConfirmed: true }) });
            const payload = await response.json();
            if (!response.ok) throw new Error(payload.error || 'No se pudo guardar la cotización.');
            pushToast('success', 'Cotización guardada', 'Ahora puedes preparar el enlace de Recurrente.');
            await fetchRequests();
        } catch (err) { pushToast('error', 'No se pudo guardar la cotización', err instanceof Error ? err.message : 'Error de red'); }
        finally { setQuoteSaving(null); }
    };

    const sendCustomerEmail = async (item: InternalRequestItem, template: ManualEmailTemplate, payment?: { url: string; amount: number; reviewed: boolean; pickupTime?: string; connection?: string; dropoff?: string }) => {
        const localProduct = item.kind === 'tour' ? findLocalExperience(item.serviceSlug ?? undefined) : undefined;
        if (template === 'payment_instructions' && (!payment || !payment.reviewed || !(localProduct ? normalizeLocalExperienceProductUrl(payment.url) === localProduct.payment.productUrl : normalizeRecurrentePaymentUrl(payment.url)))) {
            pushToast('error', 'Revisa el pago', 'Necesitas un enlace real de Recurrente y confirmar el importe antes de enviar.');
            return;
        }
        if (isTestEmail(item.customerEmail)) {
            const message = 'Esta reserva usa un correo de prueba. Cambia el cliente a un correo real antes de enviar.';
            setError(message);
            pushToast('error', 'Correo de prueba', message);
            return;
        }

        const loadingKey = `${item.kind}-${item.id}-${template}`;
        setEmailActionLoadingId(loadingKey);
        setError('');

        try {
            const response = await fetch('/api/internal/requests/send-email', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
                body: JSON.stringify({
                    kind: item.kind,
                    id: item.id,
                    template,
                    ...(payment ? { paymentUrl: payment.url, expectedAmount: payment.amount, paymentReviewed: payment.reviewed, pickupTime: payment.pickupTime, connection: payment.connection, dropoff: payment.dropoff } : {}),
                }),
            });

            const payload = await response.json();
            if (typeof payload?.reviewUrl === 'string') {
                setReviewLinks(previous => ({ ...previous, [item.kind + '-' + item.id]: payload.reviewUrl }));
                setPaymentDraft(null);
            }
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                const message = payload?.error || payload?.detail || 'No se pudo enviar el correo.';
                setError(message);
                pushToast('error', 'No se pudo enviar el correo', payload?.paymentPrepared ? message + ' El enlace privado se preparó y puedes compartirlo manualmente.' : message);
                if (payload?.paymentPrepared) await fetchRequests();
                return;
            }

            const successTitle =
                template === 'payment_instructions'
                    ? 'Correo de pago enviado'
                    : template === 'not_available'
                      ? 'Correo de no disponibilidad enviado'
                      : 'Correo de confirmación enviado';

            if (payload?.simulated) {
                pushToast(
                    'info',
                    'Correo simulado',
                    'No se envió un correo real.'
                );
            } else {
                pushToast('success', successTitle, item.customerEmail);
                if (template === 'payment_instructions') setPaymentDraft(null);
            }
            await fetchRequests();
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setEmailActionLoadingId(null);
        }
    };

    const preparePaymentReview = async (item: InternalRequestItem, mode: 'issue' | 'recover', payment?: { url: string; amount: number; reviewed: boolean; pickupTime?: string; connection?: string; dropoff?: string }) => {
        const key = item.kind + '-' + item.id;
        setEmailActionLoadingId(key + '-review');
        setError('');
        try {
            const response = await fetch('/api/internal/requests/payment-review', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kind: item.kind, id: item.id, mode, ...(payment ? {
                    paymentUrl: payment.url, expectedAmount: payment.amount, paymentReviewed: payment.reviewed,
                    pickupTime: payment.pickupTime, connection: payment.connection, dropoff: payment.dropoff,
                } : {}) }),
            });
            const payload = await response.json();
            if (response.status === 401) {
                await supabase.auth.signOut();
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                return;
            }
            if (!response.ok || typeof payload.reviewUrl !== 'string') {
                pushToast('error', 'No se pudo preparar el enlace', payload.error || 'Revisa el estado de la reserva.');
                return;
            }
            setReviewLinks(previous => ({ ...previous, [key]: payload.reviewUrl }));
            setPaymentDraft(null);
            if (mode === 'issue') {
                pushToast('success', 'Enlace privado preparado', 'No se ha enviado ningún correo. Puedes copiarlo y compartirlo manualmente.');
                await fetchRequests();
            }
        } catch {
            pushToast('error', 'Error de red', 'No se pudo preparar el enlace privado.');
        } finally {
            setEmailActionLoadingId(null);
        }
    };

    const copyReviewLink = async (url: string) => {
        try {
            await navigator.clipboard.writeText(url);
            pushToast('success', 'Enlace copiado', 'Compártelo únicamente con la persona de la reserva.');
        } catch {
            pushToast('info', 'Copia manual', 'Selecciona el enlace y cópialo desde el campo.');
        }
    };

    const updatePaymentStatus = async (
        item: InternalRequestItem,
        paymentStatus: PaymentStatus,
        paymentMethod?: PaymentMethod
    ) => {
        const loadingKey = `${item.kind}-${item.id}-${paymentStatus}`;
        setPaymentActionLoadingId(loadingKey);
        setError('');

        try {
            const response = await fetch('/api/internal/requests/payment', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
                body: JSON.stringify({
                    kind: item.kind,
                    id: item.id,
                    paymentStatus,
                    paymentMethod: paymentMethod ?? item.paymentMethod ?? undefined,
                    paymentAmount: item.paymentAmount ?? item.totalPrice ?? undefined,
                    ...(paymentStatus === 'paid' && findLocalExperience(item.serviceSlug ?? undefined) ? { recurrenteReference: recurrenteReferences[item.id] } : {}),
                }),
            });

            const payload = await response.json();
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                const message = payload?.error || 'No se pudo actualizar el pago.';
                setError(message);
                pushToast('error', 'No se pudo actualizar el pago', message);
                return;
            }

            pushToast('success', 'Pago actualizado', getPaymentStatusLabel(paymentStatus));
            await fetchRequests();
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setPaymentActionLoadingId(null);
        }
    };

    const sendProviderEmail = async (item: InternalRequestItem, template: ProviderEmailTemplate) => {
        const loadingKey = `${item.kind}-${item.id}-${template}`;
        setEmailActionLoadingId(loadingKey);
        setError('');

        try {
            const response = await fetch('/api/internal/requests/send-email', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
                body: JSON.stringify({
                    kind: item.kind,
                    id: item.id,
                    template,
                }),
            });

            const payload = await response.json();
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                const message = payload?.error || 'No se pudo enviar el correo al proveedor.';
                setError(message);
                pushToast('error', 'No se pudo notificar al proveedor', message);
                return;
            }

            if (payload?.simulated) {
                pushToast(
                    'info',
                    'Correo simulado',
                    'No se envió un correo real.'
                );
            } else {
                pushToast('success', 'Proveedor notificado', payload?.recipientEmail || item.provider?.email || 'Correo enviado');
            }
            await fetchRequests();
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setEmailActionLoadingId(null);
        }
    };

    const processNotificationJobs = async () => {
        setNotificationJobsLoading(true);
        setError('');

        try {
            const response = await fetch('/api/internal/jobs/process-notifications?limit=20', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
            });
            const payload = (await response.json()) as ProcessNotificationsResponse | ProcessNotificationsErrorResponse;

            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                const baseMessage =
                    'error' in payload ? payload.error || 'No se pudieron enviar los correos pendientes.' : 'No se pudieron enviar los correos pendientes.';
                const message = 'detail' in payload && payload.detail ? `${baseMessage} ${payload.detail}` : baseMessage;
                setError(message);
                pushToast('error', 'No se pudieron enviar correos pendientes', message);
                return;
            }

            const summaryPayload = (payload as ProcessNotificationsResponse).summary;
            pushToast(
                'success',
                'Correos pendientes revisados',
                `${summaryPayload.sent} enviadas, ${summaryPayload.failed} fallidas, ${summaryPayload.skipped} omitidas.`
            );
            await fetchRequests();
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setNotificationJobsLoading(false);
        }
    };

    return (
        <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6">
            <div className="pointer-events-none fixed left-1/2 top-24 z-[120] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 flex-col gap-2">
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        className={`pointer-events-auto rounded-xl border px-3 py-2 text-sm shadow-lg backdrop-blur-sm transition-all ${
                            toast.kind === 'success'
                                ? 'border-emerald-400/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100'
                                : toast.kind === 'error'
                                    ? 'border-rose-400/40 bg-rose-50 text-rose-900 dark:bg-rose-500/15 dark:text-rose-100'
                                    : 'border-sky-400/40 bg-sky-50 text-sky-900 dark:bg-sky-500/15 dark:text-sky-100'
                        }`}
                    >
                        <p className="break-words font-medium">{toast.title}</p>
                        {toast.message ? <p className="mt-0.5 break-words text-xs opacity-90">{toast.message}</p> : null}
                    </div>
                ))}
            </div>
            <h1 className="text-2xl font-bold mb-2">Nómada Operations</h1>
            <p className="text-sm text-muted-foreground mb-6">
                Gestiona reservas, correos y seguimiento de tours, guías y shuttles.
            </p>
            <section className="mb-6 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_16px_50px_rgba(8,15,30,0.08)] dark:border-white/10 dark:bg-gradient-to-r dark:from-slate-900/88 dark:via-slate-900/72 dark:to-cyan-950/30 dark:shadow-[0_16px_50px_rgba(8,15,30,0.28)]">
                <div className="flex flex-col gap-4 px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-700 dark:text-cyan-200">
                                <span className="h-2 w-2 rounded-full bg-cyan-300 animate-pulse" />
                                <span>{lastSyncAt ? `Actualizado ${lastSyncAt}` : 'Sincronización pendiente'}</span>
                            </span>
                            {!authLoading ? (
                                <>
                                    <span className="rounded-full border border-border bg-background/70 px-3 py-1 text-xs text-foreground">
                                        Opera: {operatorName || operatorEmail}
                                    </span>
                                    {operatorRole ? (
                                        <span className="rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-700 dark:text-cyan-100">
                                            {operatorRole === 'admin' ? 'Admin' : 'Ops'}
                                        </span>
                                    ) : null}
                                    {accessSource ? (
                                        <span
                                            className={`rounded-full px-3 py-1 text-xs ${
                                                accessSource === 'directory'
                                                    ? 'border border-emerald-400/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-100'
                                                    : 'border border-amber-400/20 bg-amber-500/10 text-amber-700 dark:text-amber-100'
                                            }`}
                                        >
                                            {accessSource === 'directory' ? 'Acceso del equipo' : 'Acceso temporal'}
                                        </span>
                                    ) : null}
                                </>
                            ) : null}
                        </div>

                        <div className="mt-3 flex flex-col gap-3 xl:flex-row xl:items-center">
                            <label htmlFor="admin-actor" className="flex items-center gap-2 text-sm text-foreground">
                                <span className="text-xs uppercase tracking-wide text-muted-foreground">Nombre del operador</span>
                                <input
                                    id="admin-actor"
                                    type="text"
                                    value={actor}
                                    onChange={(event) => setActor(event.target.value)}
                                    placeholder="Nombre de quien opera"
                                    className="w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner sm:w-72"
                                />
                            </label>
                            {!authLoading ? (
                                <span className="truncate text-xs text-muted-foreground">{operatorEmail}</span>
                            ) : null}
                        </div>

                        {accessSource === 'env_fallback' ? (
                            <p className="mt-3 text-xs text-amber-700 dark:text-amber-200">
                                Este usuario todavía tiene acceso temporal. Agrégalo al equipo interno cuando puedas.
                            </p>
                        ) : null}
                        {error ? <p className="mt-3 text-sm text-rose-700 dark:text-rose-300">{error}</p> : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                        <button
                            type="button"
                            onClick={fetchRequests}
                            disabled={!canFetch || loading}
                            className="rounded-xl border border-cyan-400/30 bg-cyan-500/15 px-4 py-2 text-sm font-medium text-cyan-800 transition hover:border-cyan-300/50 hover:bg-cyan-500/20 disabled:opacity-50 dark:text-cyan-100"
                        >
                            {loading ? 'Cargando...' : 'Actualizar reservas'}
                        </button>
                        <button
                            type="button"
                            onClick={processNotificationJobs}
                            disabled={!canFetch || notificationJobsLoading || authLoading}
                            className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/15 px-4 py-2 text-sm font-medium text-fuchsia-800 transition hover:border-fuchsia-300/50 hover:bg-fuchsia-500/20 disabled:opacity-50 dark:text-fuchsia-100"
                        >
                            {notificationJobsLoading ? 'Reintentando...' : 'Reintentar correos pendientes'}
                        </button>
                        <button
                            type="button"
                            onClick={signOutOperator}
                            className="rounded-xl border border-border bg-background/70 px-4 py-2 text-sm text-foreground transition hover:border-primary/30 hover:text-primary"
                        >
                            Cerrar sesión
                        </button>
                        <a
                            href={`/${locale}`}
                            className="rounded-xl border border-border bg-transparent px-4 py-2 text-sm text-muted-foreground transition hover:border-primary/30 hover:text-foreground"
                        >
                            Volver
                        </a>
                    </div>
                </div>
            </section>

            <section className="mb-4 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_14px_42px_rgba(8,15,30,0.08)] dark:border-white/10 dark:bg-slate-950/55 dark:shadow-[0_14px_42px_rgba(8,15,30,0.28)]">
                <div className="border-b border-border px-4 py-3 sm:px-5 dark:border-white/10">
                    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                        <div>
                            <p className="text-[11px] uppercase tracking-[0.16em] text-cyan-700/75 dark:text-cyan-200/75">Operación</p>
                            <h2 className="mt-0.5 text-base font-semibold text-foreground">Reservas y filtros</h2>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs">
                            <span className="rounded-full border border-cyan-400/15 bg-cyan-500/10 px-3 py-1.5 text-cyan-700 dark:text-cyan-100">
                                {summary.total} visibles
                            </span>
                            <span className="rounded-full border border-violet-300/45 bg-violet-100/70 px-3 py-1.5 text-violet-800 dark:border-violet-400/20 dark:bg-violet-500/10 dark:text-violet-100">
                                Tours {summary.tours}
                            </span>
                            <span className="rounded-full border border-emerald-300/45 bg-emerald-100/70 px-3 py-1.5 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-100">
                                Guías {summary.guides}
                            </span>
                            <span className="rounded-full border border-cyan-300/45 bg-cyan-100/70 px-3 py-1.5 text-cyan-800 dark:border-cyan-400/20 dark:bg-cyan-500/10 dark:text-cyan-100">
                                Shuttles {summary.shuttles}
                            </span>
                        </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                        {[
                            ['Solicitudes abiertas (bruto)', 'Q' + commercial.open.toFixed(2)],
                            ['Viajes próximos sin pago (bruto)', 'Q' + commercial.upcoming.toFixed(2)],
                            ['Solicitudes próximas', String(commercial.count)],
                            ['Pagos registrados GTQ', 'Q' + commercial.paid.toFixed(2)],
                            ['Ventas Recurrente USD', 'US
                        ].map(([label, value]) => (
                            <div key={label} className="rounded-xl border border-border bg-background p-3">
                                <p className="text-xs text-muted-foreground">{label}</p>
                                <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{value}</p>
                            </div>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">Importes de las reservas filtradas, no beneficios. Se excluyen pruebas identificables por nombre o dominio de correo.</p>
                    <label className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                        <input type="checkbox" checked={showTests} onChange={(event) => setShowTests(event.target.checked)} />
                        Mostrar reservas de prueba identificables
                    </label>
                    <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_160px_160px_170px_170px_auto] lg:items-end">
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Buscar</span>
                            <input
                                type="search"
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                placeholder="Cliente, correo, servicio o ID"
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner placeholder:text-muted-foreground"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Estado</span>
                            <select
                                value={statusFilter}
                                onChange={(event) => setStatusFilter(event.target.value as 'all' | RequestStatus)}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            >
                                <option value="all">Todos</option>
                                <option value="pending">Nuevas</option>
                                <option value="processing">En gestión</option>
                                <option value="confirmed">Confirmadas</option>
                                <option value="completed">Completadas</option>
                                <option value="cancelled">Canceladas</option>
                            </select>
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Tipo</span>
                            <select
                                value={kindFilter}
                                onChange={(event) => setKindFilter(event.target.value as 'all' | InternalRequestItem['kind'])}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            >
                                <option value="all">Todos</option>
                                <option value="tour">Tours</option>
                                <option value="guide">Guías</option>
                                <option value="shuttle">Shuttles</option>
                            </select>
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Desde</span>
                            <input
                                type="date"
                                value={dateFrom}
                                onChange={(event) => setDateFrom(event.target.value)}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Hasta</span>
                            <input
                                type="date"
                                value={dateTo}
                                onChange={(event) => setDateTo(event.target.value)}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            />
                        </label>
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                setStatusFilter('all');
                                setKindFilter('all');
                                setDateFrom('');
                                setDateTo('');
                            }}
                            className="rounded-xl border border-border bg-background/70 px-3 py-2 text-sm text-muted-foreground transition hover:border-cyan-400/30 hover:text-cyan-700 dark:hover:text-cyan-100"
                        >
                            Limpiar
                        </button>
                    </div>
                </div>

                <div className="grid gap-2 px-4 py-3 sm:px-5 sm:grid-cols-2 xl:grid-cols-5">
                    <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-amber-700 dark:text-amber-200/80">Nuevas</p>
                            <p className="text-xl font-semibold text-foreground">{queueSummary.pending}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-amber-700/80 dark:text-amber-100/70">Pendientes por iniciar</p>
                    </div>
                    <div className="rounded-xl border border-sky-400/20 bg-sky-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-sky-700 dark:text-sky-200/80">En gestión</p>
                            <p className="text-xl font-semibold text-foreground">{queueSummary.processing}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-sky-700/80 dark:text-sky-100/70">{operations.processingStale} con más de {PROCESSING_STALE_HOURS}h</p>
                    </div>
                    <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-emerald-700 dark:text-emerald-200/80">Confirmadas</p>
                            <p className="text-xl font-semibold text-foreground">{queueSummary.confirmed}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-emerald-700/80 dark:text-emerald-100/70">{operations.pendingToday} nuevas hoy</p>
                    </div>
                    <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-rose-700 dark:text-rose-200/85">Urgentes</p>
                            <p className="text-xl font-semibold text-foreground">{operations.confirmedOverdue}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-rose-700/80 dark:text-rose-100/70">Confirmadas vencidas</p>
                    </div>
                    <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-rose-700 dark:text-rose-200/85">Correos</p>
                            <p className="text-xl font-semibold text-foreground">{summary.emailFailed}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-rose-700/80 dark:text-rose-100/70">Fallidos</p>
                    </div>
                </div>
                <div className="px-4 pb-4 sm:px-5">
                    <div className="rounded-2xl border border-fuchsia-400/12 bg-fuchsia-500/[0.035] p-3.5">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                                <p className="text-[11px] uppercase tracking-[0.16em] text-fuchsia-700/75 dark:text-fuchsia-200/75">Notificaciones</p>
                                <h3 className="mt-0.5 text-sm font-semibold text-foreground">Correos de seguimiento</h3>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Último intento: {summary.lastNotificationProcessedAt ? formatTimestamp(summary.lastNotificationProcessedAt) : 'Sin envíos registrados'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={processNotificationJobs}
                                disabled={!canFetch || notificationJobsLoading || authLoading}
                                className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/15 px-4 py-2 text-sm font-medium text-fuchsia-800 transition hover:border-fuchsia-300/50 hover:bg-fuchsia-500/20 disabled:opacity-50 dark:text-fuchsia-100"
                            >
                                {notificationJobsLoading
                                    ? 'Procesando...'
                                    : summary.notificationJobsFailed > 0
                                        ? 'Reintentar correos fallidos'
                                        : 'Enviar correos pendientes'}
                            </button>
                        </div>

                        <div className="mt-3 grid gap-2 sm:grid-cols-4">
                            <div className="rounded-xl border border-border bg-background/70 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Total</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsTotal}</p>
                            </div>
                            <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-amber-700 dark:text-amber-200/80">Pendientes</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsPending}</p>
                            </div>
                            <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-emerald-700 dark:text-emerald-200/80">Enviadas</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsSent}</p>
                            </div>
                            <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-rose-700 dark:text-rose-200/85">Fallidas</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsFailed}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <div className="space-y-4">
                {filteredItems.map((item) => {
                    const normalizedStatus = normalizeStatus(item.status);
                    const itemKey = `${item.kind}-${item.id}`;
                    const isExpanded = Boolean(expandedCards[itemKey]);
                    const notifications = item.notifications ?? [];
                    const notificationJobs = item.notificationJobs ?? [];
                    const serviceWindowBadge = getServiceWindowBadge(item, normalizedStatus);
                    const localProduct = item.kind === 'tour' ? findLocalExperience(item.serviceSlug ?? undefined) : undefined;
                    const isLocalExperience = Boolean(localProduct);
                    const storePayment = getLocalExperiencePayment(localProduct, item.partySize);
                    const priceLabel = formatMoney(item.totalPrice, isLocalExperience);
                    const timingLabel = getTimingLabel(item);
                    const showTiming = shouldShowTiming(item);
                    const locationSummary = summarizeLocationLabel(item.locationLabel, item.kind);
                    const primaryActions = getActions(normalizedStatus);
                    const manualEmailActions = getEmailActions(item, normalizedStatus);
                    const paymentQuote = isLocalExperience ? storePayment : getRecurrenteQuote(item.totalPrice);
                    const quoteDraft = quoteDrafts[item.id] ?? { amount: '', reviewed: false };
                    const activePaymentDraft = paymentDraft?.key === itemKey ? paymentDraft : null;
                    const activeReviewLink = reviewLinks[itemKey];
                    const reviewedPaymentUrl = localProduct ? normalizeLocalExperienceProductUrl(activePaymentDraft?.url) === localProduct.payment.productUrl ? localProduct.payment.productUrl : null : normalizeRecurrentePaymentUrl(activePaymentDraft?.url);
                    const providerNotification = getLatestProviderNotification(item);
                    const providerEmailKey = `${item.kind}-${item.id}-provider_confirmation`;
                    const kindTheme = getKindTheme(item.kind);
                    const statusTheme = getStatusTheme(normalizedStatus);
                    const criticalAlerts = getCriticalAlerts(item, normalizedStatus);
                    const hasCriticalAlerts = criticalAlerts.length > 0;
                    const canSendProviderConfirmation =
                        Boolean(item.provider?.email) &&
                        !isInternalProviderEmail(item.provider?.email) &&
                        item.provider?.isActive !== false &&
                        (normalizedStatus === 'confirmed' || normalizedStatus === 'completed');

                    return (
                        <article key={itemKey} className="overflow-hidden rounded-xl border border-border bg-card">
                            <button type="button" onClick={() => toggleCard(item)} aria-expanded={isExpanded}
                                className="grid w-full gap-3 p-4 text-left transition hover:bg-muted/40 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-foreground">{item.customerName}</p>
                                    <p className="mt-1 text-xs text-muted-foreground">{item.serviceName}</p>
                                    <p className="mt-1 text-xs text-muted-foreground">{formatServiceDate(item.date)} · {getPartySizeLabel(item.kind, item.partySize)}</p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className={`rounded-md border px-2 py-1 text-xs ${getStatusBadgeClasses(normalizedStatus)}`}>{getStatusLabel(normalizedStatus)}</span>
                                    <span className={`rounded-md border px-2 py-1 text-xs ${getPaymentStatusClasses(item.paymentStatus)}`}>{getPaymentStatusLabel(item.paymentStatus)}</span>
                                    {hasCriticalAlerts ? <span className="text-xs font-medium text-rose-600 dark:text-rose-300">Revisar incidencia</span> : null}
                                    {isLikelyTest(item) ? <span className="text-xs text-muted-foreground">Prueba</span> : null}
                                </div>
                                <div className="flex items-center justify-between gap-4 sm:justify-end">
                                    <span className="text-sm font-semibold tabular-nums">{priceLabel ?? 'Sin precio'}</span>
                                    <span className="text-xs text-muted-foreground">{isExpanded ? 'Cerrar' : 'Abrir'} →</span>
                                </div>
                            </button>
                            <div className={isExpanded ? "flex flex-col gap-4 border-t border-border" : "hidden"}>
                                <div className="grid gap-5 p-4 pl-5 sm:p-5 sm:pl-6 xl:grid-cols-[minmax(0,1fr)_390px] xl:items-start">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${kindTheme.badge}`}>
                                                {getKindLabel(item.kind)}
                                            </span>
                                            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${getStatusBadgeClasses(normalizedStatus)}`}>
                                                {getStatusLabel(normalizedStatus)}
                                            </span>
                                            {serviceWindowBadge ? (
                                                <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${serviceWindowBadge.className}`}>
                                                    {serviceWindowBadge.label}
                                                </span>
                                            ) : null}
                                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${getEmailStatusClasses(item.emailStatus)}`}>
                                                {getEmailStatusLabel(item.emailStatus)}
                                            </span>
                                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${getPaymentStatusClasses(item.paymentStatus)}`}>
                                                {getPaymentStatusLabel(item.paymentStatus)}
                                            </span>
                                        </div>

                                        <div className="mt-3">
                                            <h2 className="text-xl font-semibold leading-tight text-foreground">
                                                {item.serviceName}
                                            </h2>
                                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                                <span className="rounded-full border border-border bg-background/70 px-2 py-1">
                                                    ID #{item.id.slice(0, 8)}
                                                </span>
                                                <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                    Viaje: {formatServiceDate(item.date)}
                                                </span>
                                                <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                    Solicitud: {formatTimestamp(item.createdAt)}
                                                </span>
                                                {item.partySize ? (
                                                    <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                        {getPartySizeLabel(item.kind, item.partySize)}
                                                    </span>
                                                ) : null}
                                                {showTiming ? (
                                                    <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                        {timingLabel}
                                                    </span>
                                                ) : null}
                                                {priceLabel ? (
                                                    <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-200">
                                                        {priceLabel}
                                                    </span>
                                                ) : null}
                                            </div>
                                        </div>

                                        {hasCriticalAlerts ? (
                                            <div className="mt-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-rose-800 dark:text-rose-100">
                                                <p className="text-[11px] font-semibold uppercase tracking-[0.14em]">Atención requerida</p>
                                                <div className="mt-1 flex flex-wrap gap-1.5">
                                                    {criticalAlerts.map((alert) => (
                                                        <span
                                                            key={alert}
                                                            className="rounded-full border border-rose-400/25 bg-background/60 px-2 py-0.5 text-[11px] dark:bg-rose-950/25"
                                                        >
                                                            {alert}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : null}

                                        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                            <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Cliente</p>
                                                <p className="mt-1 text-sm font-medium">{item.customerName}</p>
                                            </div>
                                            <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Contacto</p>
                                                <p className="mt-1 truncate text-sm text-muted-foreground">{item.customerEmail}</p>
                                                {item.customerWhatsapp ? (
                                                    <p className="mt-0.5 text-xs text-cyan-700 dark:text-cyan-200">{item.customerWhatsapp}</p>
                                                ) : null}
                                            </div>
                                            {locationSummary ? (
                                                <div className="rounded-xl border border-border bg-background px-3 py-2.5 sm:col-span-2 dark:border-white/10 dark:bg-background/40">
                                                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                                                        {item.kind === 'shuttle' ? 'Recogida' : 'Encuentro'}
                                                    </p>
                                                    <p className="mt-1 text-sm text-foreground/90">{locationSummary}</p>
                                                </div>
                                            ) : null}
                                        </div>
                                    </div>

                                    <aside className="space-y-3 rounded-xl border border-border bg-background p-3.5">
                                        <div className={`rounded-2xl border px-3 py-2.5 ${statusTheme.focus}`}>
                                            <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]">
                                                <span className={`h-2 w-2 rounded-full ${statusTheme.dot}`} aria-hidden="true" />
                                                Foco operativo
                                            </p>
                                            <p className="mt-1 text-sm font-medium">{statusTheme.label}</p>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {primaryActions.map((action) => {
                                                const actionKey = `${item.kind}-${item.id}-${action.to}`;
                                                return (
                                                    <button
                                                        key={actionKey}
                                                        type="button"
                                                        onClick={() => updateStatus(item, action.to)}
                                                        disabled={Boolean(actionLoadingId) || authLoading || (action.to === 'confirmed' && item.kind === 'shuttle' && item.paymentStatus !== 'paid')}
                                                        title={action.to === 'confirmed' && item.kind === 'shuttle' && item.paymentStatus !== 'paid' ? 'Verifica y registra el pago antes de confirmar.' : undefined}
                                                        className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition disabled:opacity-50 ${getActionButtonClasses(normalizedStatus, action.to)}`}
                                                    >
                                                        {actionLoadingId === actionKey ? 'Procesando...' : action.label}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {item.kind === 'shuttle' && normalizedStatus === 'processing' && item.paymentStatus !== 'paid' ? (
                                            <p className="text-xs text-amber-700 dark:text-amber-200">Verifica y registra el pago antes de confirmar el shuttle.</p>
                                        ) : null}
                                        <button
                                            type="button"
                                            onClick={() => toggleCard(item)}
                                            className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-left text-sm text-muted-foreground transition hover:border-cyan-400/30 hover:text-cyan-700 dark:border-white/10 dark:bg-white/5 dark:hover:text-cyan-100"
                                        >
                                            {isExpanded ? 'Ocultar detalle' : 'Ver detalle'}
                                        </button>

                                        <div className="rounded-2xl border border-border bg-card p-3 dark:border-white/10 dark:bg-white/[0.03]">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Correos al usuario</p>
                                                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${getEmailStatusClasses(item.emailStatus)}`}>
                                                    {getEmailStatusLabel(item.emailStatus)}
                                                </span>
                                            </div>
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {manualEmailActions.map((action) => {
                                                    const emailKey = `${item.kind}-${item.id}-${action.template}`;
                                                    const hasTestEmail = isTestEmail(item.customerEmail);
                                                    return (
                                                        <button
                                                            key={emailKey}
                                                            type="button"
                                                            onClick={() => action.template === 'payment_instructions'
                                                                ? setPaymentDraft({ key: itemKey, url: localProduct?.payment.productUrl ?? '', reviewed: false })
                                                                : sendCustomerEmail(item, action.template)}
                                                            disabled={Boolean(emailActionLoadingId) || authLoading || hasTestEmail || (action.template === 'payment_instructions' && !paymentQuote)}
                                                            title={hasTestEmail ? 'Esta reserva usa un correo de prueba. Usa un correo real para enviar.' : undefined}
                                                            className="min-w-[118px] rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-left text-sm leading-snug text-emerald-800 transition hover:border-emerald-400/40 disabled:opacity-50 dark:text-emerald-100"
                                                        >
                                                            {emailActionLoadingId === emailKey ? 'Enviando...' : action.label}
                                                        </button>
                                                    );
                                                })}
                                                {manualEmailActions.length === 0 ? (
                                                    <span className="text-sm text-muted-foreground">No hay correos sugeridos en este paso.</span>
                                                ) : null}
                                                {isTestEmail(item.customerEmail) ? (
                                                    <span className="text-sm text-amber-700 dark:text-amber-200">
                                                        Correo de prueba: usa un correo real para enviar.
                                                    </span>
                                                ) : null}
                                            </div>
                                            {normalizedStatus === 'processing' && canRequestRecurrentePayment(item.paymentStatus) && !paymentQuote ? (
                                                item.kind === 'tour' && !isLocalExperience ? <div className="mt-3 space-y-3 rounded-xl border border-border bg-background p-3">
                                                    <label className="block text-sm font-medium">Total del servicio (GTQ, antes del 12% de tarjeta)
                                                        <input type="number" min="5" step="0.01" inputMode="decimal" value={quoteDraft.amount} onChange={event => setQuoteDrafts(previous => ({ ...previous, [item.id]: { amount: event.target.value, reviewed: false } }))} className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm" />
                                                    </label>
                                                    <label className="flex gap-2 text-sm"><input type="checkbox" checked={quoteDraft.reviewed} onChange={event => setQuoteDrafts(previous => ({ ...previous, [item.id]: { ...quoteDraft, reviewed: event.target.checked } }))} /> Confirmé disponibilidad y tarifa para este grupo.</label>
                                                    <button type="button" onClick={() => void saveTourQuote(item)} disabled={Boolean(quoteSaving) || !quoteDraft.reviewed || !Number.isFinite(Number(quoteDraft.amount)) || Number(quoteDraft.amount) < 5} className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm font-medium disabled:opacity-50">{quoteSaving === item.id ? 'Guardando…' : 'Guardar cotización'}</button>
                                                </div> : <p className="mt-2 text-xs text-amber-700 dark:text-amber-200">Define primero un precio exacto para esta reserva.</p>
                                            ) : null}
                                            {activePaymentDraft && paymentQuote && normalizedStatus === 'processing' && canRequestRecurrentePayment(item.paymentStatus) ? (
                                                <div className="mt-3 space-y-3 rounded-xl border border-emerald-400/25 bg-background p-3">
                                                    <div>
                                                        <p className="text-sm font-semibold text-foreground">Cobro mediante Recurrente</p>
                                                        <p className="mt-1 break-all text-xs text-muted-foreground">Destinatario: {item.customerEmail}</p>
                                                    </div>
                                                    <dl className="space-y-1 text-sm">
                                                        <div className="flex justify-between gap-2"><dt>Servicio</dt><dd>{formatMoney(paymentQuote.base, isLocalExperience)}</dd></div>
                                                        {storePayment ? <div className="flex justify-between gap-2"><dt>Paquetes en Recurrente</dt><dd>{storePayment.quantity}</dd></div> : <div className="flex justify-between gap-2"><dt>Recargo ({RECURRENTE_CARD_FEE_PERCENT}%)</dt><dd>{formatMoney(paymentQuote.fee)}</dd></div>}
                                                        <div className="flex justify-between gap-2 border-t border-border pt-2 font-semibold"><dt>Total a cobrar</dt><dd>{formatMoney(paymentQuote.total, isLocalExperience)} {isLocalExperience ? 'USD' : 'GTQ'}</dd></div>
                                                    </dl>
                                                    <a href={localProduct?.payment.productUrl ?? "https://app.recurrente.com"} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-cyan-700 underline dark:text-cyan-200">{isLocalExperience ? "Ver producto y precio exacto en Recurrente" : "Crear enlace en Recurrente"}</a>
                                                    <label className="block text-xs text-muted-foreground">
                                                        Enlace de pago de esta reserva
                                                        <input type="url" value={activePaymentDraft.url} readOnly={isLocalExperience}
                                                            onChange={(event) => setPaymentDraft({ ...activePaymentDraft, url: event.target.value, reviewed: false })}
                                                            placeholder="https://app.recurrente.com/s/..."
                                                            className="mt-1 w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
                                                            disabled={Boolean(emailActionLoadingId)} />
                                                    </label>
                                                    {activePaymentDraft.url && !reviewedPaymentUrl ? <p className="text-xs text-rose-600 dark:text-rose-200">Usa un enlace real de Nómada Fantasma o GuateRaw Travel, sin parámetros y no de prueba.</p> : null}
                                                    {reviewedPaymentUrl ? <a href={reviewedPaymentUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-cyan-700 underline dark:text-cyan-200">Verificar enlace y monto en Recurrente</a> : null}
                                                    {item.kind === 'shuttle' ? (
                                                        <div className="grid gap-2 sm:grid-cols-2">
                                                            <label className="text-xs text-muted-foreground">Hora de recogida confirmada (opcional)
                                                                <input type="time" value={activePaymentDraft.pickupTime ?? ''} onChange={event => setPaymentDraft({ ...activePaymentDraft, pickupTime: event.target.value, reviewed: false })}
                                                                    className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" />
                                                            </label>
                                                            <label className="text-xs text-muted-foreground">Conexión confirmada (opcional)
                                                                <input value={activePaymentDraft.connection ?? ''} maxLength={160} placeholder="Ej. Antigua · 15:00" onChange={event => setPaymentDraft({ ...activePaymentDraft, connection: event.target.value, reviewed: false })}
                                                                    className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" />
                                                            </label>
                                                            <label className="text-xs text-muted-foreground sm:col-span-2">Destino final (opcional)
                                                                <input value={activePaymentDraft.dropoff ?? ''} maxLength={160} onChange={event => setPaymentDraft({ ...activePaymentDraft, dropoff: event.target.value, reviewed: false })}
                                                                    className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" />
                                                            </label>
                                                        </div>
                                                    ) : null}
                                                    <label className="flex items-start gap-2 text-xs text-foreground">
                                                        <input type="checkbox" className="mt-0.5" checked={activePaymentDraft.reviewed}
                                                            disabled={!reviewedPaymentUrl || Boolean(emailActionLoadingId)}
                                                            onChange={(event) => setPaymentDraft({ ...activePaymentDraft, reviewed: event.target.checked })} />
                                                        Confirmé disponibilidad, destinatario, comercio, cantidad y el total exacto de {formatMoney(paymentQuote.total, isLocalExperience)} {isLocalExperience ? 'USD, sin recargo' : 'GTQ una sola vez'}.
                                                    </label>
                                                    <div className="flex flex-wrap gap-2">
                                                        <button type="button" disabled={!reviewedPaymentUrl || !activePaymentDraft.reviewed || Boolean(emailActionLoadingId) || authLoading || isTestEmail(item.customerEmail)}
                                                            onClick={() => { if (reviewedPaymentUrl) void sendCustomerEmail(item, 'payment_instructions', { ...activePaymentDraft, url: reviewedPaymentUrl, amount: paymentQuote.total }); }}
                                                            className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-800 disabled:opacity-50 dark:text-emerald-100">
                                                            {emailActionLoadingId ? 'Procesando...' : item.kind === 'shuttle' ? 'Enviar revisión por correo' : 'Enviar enlace de pago'}
                                                        </button>
                                                        {item.kind === 'shuttle' ? <button type="button" disabled={!reviewedPaymentUrl || !activePaymentDraft.reviewed || Boolean(emailActionLoadingId) || authLoading || isTestEmail(item.customerEmail)}
                                                            onClick={() => { if (reviewedPaymentUrl) void preparePaymentReview(item, 'issue', { ...activePaymentDraft, url: reviewedPaymentUrl, amount: paymentQuote.total }); }}
                                                            className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm font-medium text-cyan-800 disabled:opacity-50 dark:text-cyan-100">Crear enlace privado sin correo</button> : null}
                                                        <button type="button" onClick={() => setPaymentDraft(null)} disabled={Boolean(emailActionLoadingId)} className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground">Cerrar</button>
                                                    </div>
                                                </div>
                                            ) : null}
                                            {item.kind === 'shuttle' && normalizedStatus === 'processing' && item.paymentStatus === 'payment_requested' ? (
                                                <div className="mt-3 space-y-2 rounded-xl border border-cyan-400/25 bg-cyan-500/5 p-3">
                                                    <p className="text-sm font-semibold">Revisión privada de reserva</p>
                                                    <p className="text-xs text-muted-foreground">Enlace personal con vigencia limitada para compartir por WhatsApp o correo.</p>
                                                    {activeReviewLink ? <div className="space-y-2">
                                                        <input readOnly value={activeReviewLink} onFocus={event => event.target.select()} aria-label="Enlace privado de revisión"
                                                            className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground" />
                                                        <div className="flex flex-wrap gap-2">
                                                            <button type="button" onClick={() => void copyReviewLink(activeReviewLink)} className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm font-semibold">Copiar enlace</button>
                                                            <a href={activeReviewLink} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-border px-3 py-2 text-sm">Abrir revisión</a>
                                                        </div>
                                                    </div> : <button type="button" disabled={Boolean(emailActionLoadingId) || authLoading} onClick={() => void preparePaymentReview(item, 'recover')}
                                                        className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm font-semibold disabled:opacity-50">Recuperar enlace privado</button>}
                                                </div>
                                            ) : null}
                                        </div>

                                        <div className="rounded-2xl border border-emerald-400/10 bg-emerald-500/[0.04] p-3">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Pago</p>
                                                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${getPaymentStatusClasses(item.paymentStatus)}`}>
                                                    {getPaymentStatusLabel(item.paymentStatus)}
                                                </span>
                                            </div>
                                            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                                                <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                    <p className="text-muted-foreground">Monto</p>
                                                    <p className="mt-1 font-medium text-foreground">
                                                        {formatMoney(item.paymentAmount ?? item.totalPrice, isLocalExperience) ?? 'Por confirmar'}
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                    <p className="text-muted-foreground">Método</p>
                                                    <p className="mt-1 font-medium text-foreground">{getPaymentMethodLabel(item.paymentMethod)}</p>
                                                </div>
                                            </div>
                                            {item.paymentConfirmedAt ? (
                                                <p className="mt-2 text-[11px] text-muted-foreground">
                                                    Confirmado: {formatTimestamp(item.paymentConfirmedAt)}
                                                </p>
                                            ) : null}
                                            {isLocalExperience && item.paymentStatus === "paid" && <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-200">{normalizedStatus === "confirmed" ? "Venta atribuida a Nómada Fantasma · Comisión por liquidar con GuateRaw." : "Pago atribuido a Nómada Fantasma. Confirma el servicio para liquidar la comisión."}</p>}
                                            {isLocalExperience && ["payment_requested","proof_received"].includes(item.paymentStatus) && <label className="mt-3 block text-xs text-muted-foreground">Referencia única de pago Recurrente<input className="mt-1 w-full rounded-lg border border-border bg-background p-2 text-sm" value={recurrenteReferences[item.id] ?? ""} maxLength={100} onChange={event => setRecurrenteReferences(previous => ({...previous,[item.id]:event.target.value}))} placeholder="ID del pago verificado" /></label>}
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {item.paymentStatus !== 'paid' && item.paymentStatus !== 'proof_received' && (!isLocalExperience || item.paymentStatus === 'payment_requested') ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => updatePaymentStatus(item, 'proof_received')}
                                                        disabled={Boolean(paymentActionLoadingId) || authLoading}
                                                        className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-3 py-2 text-left text-sm leading-snug text-violet-800 transition hover:border-violet-400/40 disabled:opacity-50 dark:text-violet-100"
                                                    >
                                                        {paymentActionLoadingId === `${item.kind}-${item.id}-proof_received` ? 'Guardando...' : 'Comprobante recibido'}
                                                    </button>
                                                ) : null}
                                                {item.paymentStatus !== 'paid' && (!isLocalExperience || ['payment_requested', 'proof_received'].includes(item.paymentStatus)) ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => { if (!isLocalExperience || window.confirm('¿Verificaste en Recurrente el correo del cliente, producto, cantidad, referencia e importe exactos en USD?')) void updatePaymentStatus(item, 'paid', isLocalExperience ? 'card' : undefined); }}
                                                        disabled={Boolean(paymentActionLoadingId) || authLoading || (isLocalExperience && !/^[a-zA-Z0-9_-]{4,100}$/.test(recurrenteReferences[item.id]?.trim() ?? ''))}
                                                        className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-left text-sm leading-snug text-emerald-800 transition hover:border-emerald-400/40 disabled:opacity-50 dark:text-emerald-100"
                                                    >
                                                        {paymentActionLoadingId === `${item.kind}-${item.id}-paid` ? 'Guardando...' : 'Marcar pagado'}
                                                    </button>
                                                ) : null}
                                            </div>
                                        </div>

                                        <div className="rounded-2xl border border-cyan-400/10 bg-cyan-500/[0.04] p-3">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Proveedor</p>
                                                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${getProviderStatusClasses(item)}`}>
                                                    {getProviderStatusLabel(item)}
                                                </span>
                                            </div>
                                            <div className="mt-2 min-w-0">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {item.provider?.name || 'Sin proveedor asignado'}
                                                </p>
                                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                                    {item.provider?.email || 'Falta el correo del proveedor'}
                                                </p>
                                                {providerNotification ? (
                                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                                        Último envío: {getNotificationTemplateLabel(providerNotification.template)} · {providerNotification.recipient_email}
                                                    </p>
                                                ) : null}
                                            </div>
                                            {isInternalProviderEmail(item.provider?.email) ? (
                                                <p className="mt-2 text-xs text-amber-700 dark:text-amber-200">Este destinatario es de operaciones internas, no confirma que la agencia externa haya recibido la reserva. Contacta directamente a la agencia.</p>
                                            ) : null}
                                            <button
                                                type="button"
                                                onClick={() => sendProviderEmail(item, 'provider_confirmation')}
                                                disabled={!canSendProviderConfirmation || Boolean(emailActionLoadingId) || authLoading}
                                                className="mt-3 w-full rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-2 text-left text-sm text-cyan-800 transition hover:border-cyan-400/40 disabled:cursor-not-allowed disabled:opacity-50 dark:text-cyan-100"
                                            >
                                                {emailActionLoadingId === providerEmailKey
                                                    ? 'Enviando...'
                                                    : canSendProviderConfirmation
                                                        ? 'Reenviar confirmación al proveedor'
                                                        : isInternalProviderEmail(item.provider?.email)
                                                            ? 'Seguimiento manual con agencia'
                                                            : normalizedStatus === 'confirmed' || normalizedStatus === 'completed'
                                                                ? 'Falta el correo del proveedor'
                                                                : 'Se avisará al proveedor al confirmar'}
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2 text-xs">
                                            <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                <p className="text-muted-foreground">Intentos de correo</p>
                                                <p className="mt-1 font-medium text-foreground">{item.emailAttempts}</p>
                                            </div>
                                            <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                <p className="text-muted-foreground">Tipo</p>
                                                <p className={`mt-1 inline-flex rounded-full border px-2 py-0.5 font-medium ${kindTheme.chip}`}>
                                                    {getKindLabel(item.kind)}
                                                </p>
                                            </div>
                                        </div>

                                        {item.emailLastError ? (
                                            <p className="text-xs text-rose-400">{item.emailLastError}</p>
                                        ) : null}
                                    </aside>
                                </div>

                                {isExpanded ? (
                                    <div className="space-y-4 border-t border-border p-4 pt-4 sm:p-5 sm:pt-4 dark:border-white/10">
                                        <div className="min-w-0 space-y-4">
                                                <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
                                                    <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Siguiente paso</p>
                                                        <p className="mt-1 text-sm text-muted-foreground">{getChecklist(normalizedStatus)}</p>
                                                    </div>
                                                    <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Registro del caso</p>
                                                        <div className="mt-2">{renderQualityBadge(normalizedStatus, item.adminNotes)}</div>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                                                    <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                        Creada: {formatTimestamp(item.createdAt)}
                                                    </span>
                                                    {normalizedStatus === 'confirmed' ? (
                                                        <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                            Confirmado: {item.confirmedAt ? formatTimestamp(item.confirmedAt) : 'Pendiente'}
                                                        </span>
                                                    ) : null}
                                                    {normalizedStatus === 'cancelled' ? (
                                                        <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                            Cancelado: {item.cancelledAt ? formatTimestamp(item.cancelledAt) : 'Pendiente'}
                                                        </span>
                                                    ) : null}
                                                    {normalizedStatus === 'completed' ? (
                                                        <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                            Servicio cerrado: {item.confirmedAt ? formatTimestamp(item.confirmedAt) : 'Sin registro'}
                                                        </span>
                                                    ) : null}
                                                </div>

                                                {(normalizedStatus === 'confirmed' ||
                                                    normalizedStatus === 'cancelled' ||
                                                    normalizedStatus === 'completed') ? (
                                                    <div className="rounded-xl border border-border bg-background p-3 dark:border-white/10 dark:bg-background/40">
                                                        <div className="flex items-center justify-between gap-3">
                                                            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Nota interna</p>
                                                            {item.adminNotes && item.adminNotes.length > 110 ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => toggleNote(item)}
                                                                    className="text-xs text-cyan-700 transition hover:text-cyan-600 dark:text-cyan-300 dark:hover:text-cyan-200"
                                                                >
                                                                    {expandedNotes[itemKey] ? 'Ver menos' : 'Ver mas'}
                                                                </button>
                                                            ) : null}
                                                        </div>
                                                        <p className="mt-2 text-sm text-muted-foreground">
                                                            {item.adminNotes
                                                                ? (expandedNotes[itemKey] ? getReadableAdminNote(item.adminNotes) || 'Sin nota interna registrada.' : getNotePreview(item.adminNotes))
                                                                : 'Sin nota interna relevante.'}
                                                        </p>
                                                    </div>
                                                ) : null}
                                        </div>

                                        <section className="rounded-2xl border border-border bg-background p-3.5 dark:border-white/10 dark:bg-background/40">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Notificaciones</p>
                                                <span className="text-[11px] text-muted-foreground">
                                                    {notifications.length} registro{notifications.length === 1 ? '' : 's'}
                                                </span>
                                            </div>
                                            <div className="mt-3 grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
                                                {notifications.length > 0 ? notifications.slice(0, 6).map((notification) => (
                                                    <div
                                                        key={notification.id}
                                                        className="rounded-xl border border-border bg-card px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
                                                    >
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className={`rounded-full border px-2 py-0.5 ${getNotificationStatusClasses(notification.delivery_status)}`}>
                                                                {notification.delivery_status === 'sent' ? 'Enviado' : 'Falló'}
                                                            </span>
                                                            <span className="rounded-full border border-border bg-background/70 px-2 py-0.5 text-muted-foreground dark:border-white/10 dark:bg-black/10">
                                                                {getNotificationRecipientLabel(notification.recipient_type)}
                                                            </span>
                                                            <span className="text-foreground/90">{getNotificationTemplateLabel(notification.template)}</span>
                                                        </div>
                                                        <p className="mt-1 break-all text-muted-foreground">{notification.recipient_email}</p>
                                                    </div>
                                                )) : (
                                                    <span className="text-sm text-muted-foreground">Aún no hay trazabilidad registrada.</span>
                                                )}
                                            </div>
                                        </section>

                                        <section className="rounded-2xl border border-fuchsia-400/10 bg-fuchsia-500/[0.035] p-3.5">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Correos programados</p>
                                                <span className="text-[11px] text-muted-foreground">
                                                    {notificationJobs.length} correo{notificationJobs.length === 1 ? '' : 's'}
                                                </span>
                                            </div>
                                            <div className="mt-3 grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
                                                {notificationJobs.length > 0 ? notificationJobs.slice(0, 6).map((job) => (
                                                    <div
                                                        key={job.id}
                                                        className="rounded-xl border border-border bg-card px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
                                                    >
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className={`rounded-full border px-2 py-0.5 ${getNotificationJobStatusClasses(job.status)}`}>
                                                                {getNotificationJobStatusLabel(job.status)}
                                                            </span>
                                                            <span className="rounded-full border border-border bg-background/70 px-2 py-0.5 text-muted-foreground dark:border-white/10 dark:bg-black/10">
                                                                {getNotificationRecipientLabel(job.recipient_type)}
                                                            </span>
                                                            <span className="text-foreground/90">{getNotificationTemplateLabel(job.template)}</span>
                                                        </div>
                                                        <p className="mt-1 break-all text-muted-foreground">{job.recipient_email}</p>
                                                        <p className="mt-1 text-[11px] text-muted-foreground">
                                                            Intentos {job.attempts}/{job.max_attempts} · próximo {formatTimestamp(job.scheduled_at)}
                                                        </p>
                                                        {job.last_error ? (
                                                            <p className="mt-1 text-[11px] text-rose-700 dark:text-rose-300">{job.last_error}</p>
                                                        ) : null}
                                                    </div>
                                                )) : (
                                                    <span className="text-sm text-muted-foreground">Aún no hay correos programados registrados.</span>
                                                )}
                                            </div>
                                        </section>
                                    </div>
                                ) : null}
                            </div>
                        </article>
                    );
                })}

                {!loading && filteredItems.length === 0 ? (
                    <div className="rounded-2xl border p-8 text-center text-muted-foreground">
                        Sin reservas para mostrar.
                    </div>
                ) : null}
            </div>

            <TransitionModal
                isOpen={modal.isOpen}
                onClose={() => setModal(prev => ({ ...prev, isOpen: false }))}
                onConfirm={(note) => {
                    if (modal.item && modal.nextStatus) {
                        executeStatusUpdate(modal.item, modal.nextStatus, note);
                    }
                }}
                title={modal.title}
                description={modal.description}
                confirmLabel={modal.confirmLabel}
                status={modal.modalStatus}
                showNoteInput={modal.showNoteInput}
                initialNote={modal.initialNote}
                isLoading={!!actionLoadingId}
                noteRequired={modal.noteRequired}
                noteMinLength={modal.noteMinLength}
                noteHelper={modal.noteHelper}
            />
        </div>
    );
}
 : 'Q'}${value.toFixed(2)}`;
}

function getPartySizeLabel(kind: InternalRequestItem['kind'], value: number | null): string {
    if (!value || value < 1) return kind === 'shuttle' ? 'Sin pasajeros' : 'Sin viajeros';
    const label = kind === 'shuttle' ? (value === 1 ? 'pasajero' : 'pasajeros') : (value === 1 ? 'viajero' : 'viajeros');
    return `${value} ${label}`;
}

function getTimingLabel(item: InternalRequestItem): string {
    if (!item.requestedTime) return item.kind === 'shuttle' ? 'Sin hora' : 'Por confirmar';
    return item.requestedTime;
}

function shouldShowTiming(item: InternalRequestItem): boolean {
    return Boolean(item.requestedTime);
}

function getCriticalAlerts(item: InternalRequestItem, status: RequestStatus): string[] {
    const alerts: string[] = [];
    const requestDate = parseRequestDate(item);
    const today = toStartOfDay(new Date());

    if (requestDate && requestDate < today && status === 'confirmed') {
        alerts.push('Servicio confirmado con fecha vencida');
    }

    if (item.emailStatus === 'failed') {
        alerts.push('Correo al cliente falló');
    }

    if (item.paymentStatus === 'failed') {
        alerts.push('Pago con problema');
    }

    if (item.notificationJobs.some((job) => job.status === 'failed')) {
        alerts.push('Hay correos programados fallidos');
    }

    return alerts;
}

function getServiceWindowBadge(item: InternalRequestItem, status: RequestStatus) {
    const requestDate = parseRequestDate(item);
    if (!requestDate || status === 'cancelled' || status === 'completed') return null;

    const today = toStartOfDay(new Date());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (requestDate < today && status === 'confirmed') {
        return {
            label: 'Vencida',
            className: 'border-rose-400/30 bg-rose-500/15 text-rose-700 dark:text-rose-300',
        };
    }

    if (requestDate.getTime() === today.getTime()) {
        return {
            label: 'Hoy',
            className: 'border-amber-400/30 bg-amber-500/15 text-amber-300',
        };
    }

    if (requestDate.getTime() === tomorrow.getTime()) {
        return {
            label: 'Mañana',
            className: 'border-sky-400/30 bg-sky-500/15 text-sky-300',
        };
    }

    return null;
}

function getNotePreview(note: string, limit = 110): string {
    const cleanNote = getReadableAdminNote(note);
    if (cleanNote.length <= limit) return cleanNote;
    return `${cleanNote.slice(0, limit)}...`;
}

function getReadableAdminNote(note: string | null | undefined): string {
    const cleanNote = stripRequestMetadata(note);
    if (!cleanNote) return '';

    const normalizedLines = cleanNote
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) =>
            line
                .replace(/^\[[^\]]+\]\s*/, '')
                .replace(/^\([^)]+\)\s*/, '')
                .replace(/^(pending|processing|confirmed|cancelled|completed):\s*/i, '')
                .replace(/^email:booking_confirmed\s*$/i, 'Se envió la confirmación final al cliente')
                .replace(/^email:payment_instructions\s*$/i, 'Se enviaron instrucciones de pago al cliente')
                .replace(/^email:not_available\s*$/i, 'Se avisó al cliente que no hay disponibilidad')
                .replace(/^email:auto_booking_cancelled_customer:sent\s*$/i, 'Se avisó la cancelación al cliente')
                .replace(/^email:auto_booking_cancelled_agency:sent\s*$/i, 'Se avisó la cancelación al proveedor')
                .replace(/^email:auto_booking_cancelled_customer:failed\s*$/i, 'Falló el correo de cancelación al cliente')
                .replace(/^email:auto_booking_cancelled_agency:failed\s*$/i, 'Falló el correo de cancelación al proveedor')
                .replace(/^email:[^:]+:\w+\s*/i, '')
                .trim()
        )
        .filter(Boolean);

    if (normalizedLines.length === 0) return '';
    return normalizedLines[normalizedLines.length - 1];
}

function summarizeLocationLabel(value: string | null, kind: InternalRequestItem['kind']): string | null {
    if (!value) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;

    if (kind === 'tour') {
        if (/por confirmar|to be confirmed/i.test(trimmed)) {
            return 'Meetup por confirmar';
        }
        if (trimmed.length > 72) {
            return `${trimmed.slice(0, 72)}...`;
        }
    }

    return trimmed;
}

function noteHasAgencyEvidence(note: string): boolean {
    return /\bagencia\b/i.test(note);
}

function noteHasConfirmationEvidence(note: string): boolean {
    return /\bconfirm\w*\b/i.test(note);
}

function noteHasServiceExecutionEvidence(note: string): boolean {
    return /\b(servicio|tour|shuttle|traslado|realiz\w*|ejecut\w*|complet\w*)\b/i.test(note);
}

function noteHasReasonEvidence(note: string): boolean {
    return /\b(motivo|raz[oó]n|cancel\w*|cliente|agencia|no\s+disponible)\b/i.test(note);
}

function noteHasTemporalEvidence(note: string): boolean {
    return /\b(fecha|hora|hoy|ayer)\b/i.test(note) || /\b\d{1,2}:\d{2}\b/.test(note) || /\b\d{4}-\d{2}-\d{2}\b/.test(note);
}

function getTransitionHelper(fromStatus: RequestStatus, toStatus: RequestStatus): string {
    if (fromStatus === 'processing' && toStatus === 'confirmed') {
        return 'Debes confirmar que la agencia respondió. Incluye agencia, confirmación y fecha/hora.';
    }
    if (fromStatus === 'processing' && toStatus === 'cancelled') {
        return 'Debes registrar motivo de cancelación y contexto (cliente/agencia).';
    }
    if (fromStatus === 'confirmed' && toStatus === 'completed') {
        return 'Confirma que el servicio YA ocurrió. No usar para cierre administrativo.';
    }
    if (fromStatus === 'confirmed' && toStatus === 'cancelled') {
        return 'Registra por qué se cayó un caso ya confirmado.';
    }
    return `Debes documentar el cambio a ${toStatus} con contexto claro.`;
}

function getNoteQuality(status: RequestStatus, note: string | null): NoteQuality {
    const cleanNote = stripRequestMetadata(note);
    if (!(status === 'confirmed' || status === 'cancelled' || status === 'completed')) return 'strong';
    if (!cleanNote || cleanNote.trim().length < 18) return 'risk';

    const normalized = cleanNote.trim();
    const hasTime = noteHasTemporalEvidence(normalized);
    if (status === 'confirmed') {
        if (noteHasAgencyEvidence(normalized) && noteHasConfirmationEvidence(normalized) && hasTime) return 'strong';
        if (noteHasAgencyEvidence(normalized) || noteHasConfirmationEvidence(normalized)) return 'weak';
        return 'risk';
    }
    if (status === 'cancelled') {
        if (noteHasReasonEvidence(normalized) && hasTime) return 'strong';
        if (noteHasReasonEvidence(normalized)) return 'weak';
        return 'risk';
    }
    if (status === 'completed') {
        if (noteHasServiceExecutionEvidence(normalized) && hasTime) return 'strong';
        if (noteHasServiceExecutionEvidence(normalized)) return 'weak';
        return 'risk';
    }
    return 'weak';
}

function renderQualityBadge(status: RequestStatus, note: string | null) {
    const quality = getNoteQuality(status, note);
    if (quality === 'strong') {
        return <span className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-700 dark:text-emerald-300">Confiable</span>;
    }
    if (quality === 'weak') {
        return <span className="inline-flex items-center rounded-full border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-300">Débil</span>;
    }
    return <span className="inline-flex items-center rounded-full border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 text-xs text-rose-700 dark:text-rose-300">Riesgo</span>;
}

export default function RecepcionRequestsPage() {
    const params = useParams<{ locale?: string | string[] }>();
    const rawLocale = params?.locale;
    const locale = Array.isArray(rawLocale) ? rawLocale[0] : rawLocale || 'es';
    const router = useRouter();
    const [actor, setActor] = useState('recepcion');
    const [operatorEmail, setOperatorEmail] = useState('');
    const [operatorName, setOperatorName] = useState('');
    const [operatorRole, setOperatorRole] = useState<'admin' | 'ops' | null>(null);
    const [accessSource, setAccessSource] = useState<'directory' | 'env_fallback' | null>(null);
    const [authLoading, setAuthLoading] = useState(true);
    const [loading, setLoading] = useState(false);
    const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
    const [emailActionLoadingId, setEmailActionLoadingId] = useState<string | null>(null);
    const [paymentActionLoadingId, setPaymentActionLoadingId] = useState<string | null>(null);
    const [paymentDraft, setPaymentDraft] = useState<PaymentDraft | null>(null);
    const [quoteDrafts, setQuoteDrafts] = useState<Record<string, { amount: string; reviewed: boolean }>>({});
    const [quoteSaving, setQuoteSaving] = useState<string | null>(null);
    const [reviewLinks, setReviewLinks] = useState<Record<string, string>>({});
    const [notificationJobsLoading, setNotificationJobsLoading] = useState(false);

    // Modern Modal State
    const [modal, setModal] = useState<ModalState>({
        isOpen: false,
        item: null,
        nextStatus: null,
        title: '',
        description: '',
        confirmLabel: '',
        modalStatus: 'processing',
        showNoteInput: true,
        initialNote: '',
        noteRequired: false,
        noteMinLength: 0,
    });
    const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
    const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
    const [error, setError] = useState('');
    const [data, setData] = useState<InternalResponse | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
    const [kindFilter, setKindFilter] = useState<'all' | InternalRequestItem['kind']>('all');
    const [showTests, setShowTests] = useState(false);
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [toasts, setToasts] = useState<ToastMessage[]>([]);
    const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

    const pushToast = (kind: ToastKind, title: string, message?: string) => {
        const toast: ToastMessage = {
            id: Date.now() + Math.floor(Math.random() * 1000),
            kind,
            title,
            message,
        };
        setToasts((prev) => [...prev, toast]);
        window.setTimeout(() => {
            setToasts((prev) => prev.filter((entry) => entry.id !== toast.id));
        }, 3600);
    };

    useEffect(() => {
        let active = true;

        const loadUser = async () => {
            let authResult: Awaited<ReturnType<typeof supabase.auth.getUser>>;

            try {
                authResult = await supabase.auth.getUser();
            } catch {
                if (!active) return;
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                return;
            }

            const { data, error: authError } = authResult;

            if (!active) return;

            if (authError) {
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                return;
            }

            const user = data.user;

            if (!user?.email) {
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}`);
                return;
            }

            try {
                const sessionResponse = await fetch('/api/internal/session');
                const payload = (await sessionResponse.json()) as InternalSessionResponse | { error?: string };

                if (!active) return;

                if (!sessionResponse.ok || !('success' in payload)) {
                    await supabase.auth.signOut();
                    const errorCode = sessionResponse.status === 403 ? 'not-allowed' : 'auth-required';
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=${errorCode}`);
                    return;
                }

                setOperatorEmail(payload.user.email);
                setOperatorName(payload.user.displayName);
                setOperatorRole(payload.user.role);
                setAccessSource(payload.user.source);
                setActor(payload.user.actor);
                setAuthLoading(false);
            } catch {
                if (!active) return;
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
            }
        };

        void loadUser();

        return () => {
            active = false;
        };
    }, [locale, router]);

    useEffect(() => {
        if (!authLoading) {
            void fetchRequests();
        }
    }, [authLoading]);

    const canFetch = !authLoading;

    const normalizeStatus = (status: string | null): RequestStatus => {
        if (status === 'processing' || status === 'confirmed' || status === 'cancelled' || status === 'completed') {
            return status;
        }
        return 'pending';
    };

    const filteredItems = useMemo(() => {
        const items = data?.items ?? [];
        const normalizedQuery = searchQuery.trim().toLowerCase();
        return items.filter((item) => {
            if (!showTests && isLikelyTest(item)) return false;
            const normalizedStatus = normalizeStatus(item.status);
            if (statusFilter !== 'all' && normalizedStatus !== statusFilter) return false;
            if (kindFilter !== 'all' && item.kind !== kindFilter) return false;

            if (normalizedQuery) {
                const searchableText = [
                    item.id,
                    item.serviceName,
                    item.customerName,
                    item.customerEmail,
                    item.customerWhatsapp,
                    item.locationLabel,
                    item.details,
                    item.adminNotes,
                    getKindLabel(item.kind),
                    getStatusLabel(normalizedStatus),
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();

                if (!searchableText.includes(normalizedQuery)) return false;
            }

            const createdAt = new Date(item.createdAt);
            if (Number.isNaN(createdAt.getTime())) return false;

            if (dateFrom) {
                const fromStart = new Date(`${dateFrom}T00:00:00`);
                if (!Number.isNaN(fromStart.getTime()) && createdAt < fromStart) return false;
            }

            if (dateTo) {
                const toEnd = new Date(`${dateTo}T23:59:59.999`);
                if (!Number.isNaN(toEnd.getTime()) && createdAt > toEnd) return false;
            }

            return true;
        });
    }, [data, searchQuery, statusFilter, kindFilter, dateFrom, dateTo, showTests]);

    const commercial = useMemo(() => {
        const items = filteredItems.filter((item) => !isLikelyTest(item));
        const open = items.filter((item) => ['pending', 'processing'].includes(normalizeStatus(item.status)) && item.paymentStatus !== 'paid' && item.paymentStatus !== 'refunded');
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
        const upcoming = open.filter((item) => item.date.slice(0, 10) >= today);
        return {
            open: open.reduce((sum, item) => sum + (item.totalPrice ?? 0), 0),
            upcoming: upcoming.reduce((sum, item) => sum + (item.totalPrice ?? 0), 0),
            count: upcoming.length,
            paid: items.filter((item) => item.paymentStatus === 'paid').reduce((sum, item) => sum + (item.paymentAmount ?? 0), 0),
        };
    }, [filteredItems]);

    const summary = useMemo(
        () => ({
            total: filteredItems.length,
            tours: filteredItems.filter((item) => item.kind === 'tour').length,
            guides: filteredItems.filter((item) => item.kind === 'guide').length,
            shuttles: filteredItems.filter((item) => item.kind === 'shuttle').length,
            emailFailed: filteredItems.filter((item) => item.emailStatus === 'failed').length,
            notificationJobsPending: filteredItems.reduce(
                (count, item) => count + item.notificationJobs.filter((job) => job.status === 'pending' || job.status === 'processing').length,
                0
            ),
            notificationJobsFailed: filteredItems.reduce(
                (count, item) => count + item.notificationJobs.filter((job) => job.status === 'failed').length,
                0
            ),
            notificationJobsSent: filteredItems.reduce(
                (count, item) => count + item.notificationJobs.filter((job) => job.status === 'sent').length,
                0
            ),
            notificationJobsTotal: filteredItems.reduce(
                (count, item) => count + item.notificationJobs.length,
                0
            ),
            lastNotificationProcessedAt: filteredItems.reduce<string | null>((latest, item) => {
                const processedJobs = item.notificationJobs
                    .map((job) => job.processed_at)
                    .filter((value): value is string => Boolean(value));
                if (processedJobs.length === 0) return latest;
                const itemLatest = processedJobs.sort().at(-1) ?? null;
                if (!itemLatest) return latest;
                return !latest || itemLatest > latest ? itemLatest : latest;
            }, null),
        }),
        [filteredItems]
    );

    const queueSummary = useMemo(() => ({
        pending: filteredItems.filter((item) => normalizeStatus(item.status) === 'pending').length,
        processing: filteredItems.filter((item) => normalizeStatus(item.status) === 'processing').length,
        confirmed: filteredItems.filter((item) => normalizeStatus(item.status) === 'confirmed').length,
        closed: filteredItems.filter((item) => {
            const status = normalizeStatus(item.status);
            return status === 'completed' || status === 'cancelled';
        }).length,
    }), [filteredItems]);

    const operations = useMemo(() => {
        const now = new Date();
        const todayStart = toStartOfDay(now);
        const staleThreshold = new Date(now.getTime() - PROCESSING_STALE_HOURS * 60 * 60 * 1000);

        let pendingToday = 0;
        let processingStale = 0;
        let confirmedOverdue = 0;

        for (const item of filteredItems) {
            const status = normalizeStatus(item.status);
            const createdAt = new Date(item.createdAt);
            const requestDate = parseRequestDate(item);

            if (status === 'pending' && !Number.isNaN(createdAt.getTime()) && createdAt >= todayStart) {
                pendingToday += 1;
            }

            if (status === 'processing' && !Number.isNaN(createdAt.getTime()) && createdAt < staleThreshold) {
                processingStale += 1;
            }

            if (status === 'confirmed' && requestDate && requestDate < todayStart) {
                confirmedOverdue += 1;
            }
        }

        return {
            pendingToday,
            processingStale,
            confirmedOverdue,
        };
    }, [filteredItems]);

    const fetchRequests = async () => {
        if (!canFetch) return;

        setLoading(true);
        setError('');

        try {
            const response = await fetch('/api/internal/requests?limit=100', {
                headers: {
                },
            });

            const payload = (await response.json()) as InternalResponse | { error?: string };
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                setData(null);
                const message = payload && typeof payload === 'object' && 'error' in payload ? payload.error || 'Error' : 'Error';
                setError(message);
                pushToast('error', 'No se pudo cargar el panel', message);
                return;
            }

            setData(payload as InternalResponse);
            setLastSyncAt(new Date().toLocaleString());
            pushToast('success', 'Panel actualizado', 'Reservas sincronizadas correctamente.');
        } catch (requestError) {
            setData(null);
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setLoading(false);
        }
    };

    const signOutOperator = async () => {
        await supabase.auth.signOut();
        setData(null);
        setError('');
        pushToast('info', 'Sesión cerrada', 'Tu sesión fue cerrada.');
        router.replace(`/${locale}/internal/login`);
    };

    const getActions = (status: RequestStatus): Array<{ label: string; to: RequestStatus }> => {
        if (status === 'pending') return [{ label: 'Iniciar gestión', to: 'processing' }, { label: 'Cancelar', to: 'cancelled' }];
        if (status === 'processing') return [{ label: 'Confirmar', to: 'confirmed' }, { label: 'Cancelar', to: 'cancelled' }];
        if (status === 'confirmed') return [{ label: 'Completar', to: 'completed' }, { label: 'Cancelar', to: 'cancelled' }];
        return [];
    };

    const getEmailActions = (item: InternalRequestItem, status: RequestStatus): Array<{ label: string; template: ManualEmailTemplate }> => {
        if (status === 'processing') {
            return [
                ...(canRequestRecurrentePayment(item.paymentStatus) ? [{ label: 'Preparar pago', template: 'payment_instructions' as const }] : []),
                { label: 'No disponible', template: 'not_available' },
            ];
        }
        if (status === 'confirmed') {
            return [{ label: 'Enviar confirmación', template: 'booking_confirmed' }];
        }
        return [];
    };

    const toggleNote = (item: InternalRequestItem) => {
        const key = `${item.kind}-${item.id}`;
        setExpandedNotes((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const toggleCard = (item: InternalRequestItem) => {
        const key = `${item.kind}-${item.id}`;
        setExpandedCards((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const updateStatus = async (item: InternalRequestItem, nextStatus: RequestStatus) => {
        const currentStatus = normalizeStatus(item.status);
        if (currentStatus === nextStatus) return;

        // NEW: Open modern modal instead of using browser native methods
        if (nextStatus === 'confirmed') {
            setModal({
                isOpen: true,
                item,
                nextStatus,
                title: 'Confirmar reserva',
                description: `Estás a punto de confirmar la reserva de ${item.customerName}. Se avisará al proveedor y se enviará el correo final al cliente.`,
                confirmLabel: 'Confirmar y enviar correo',
                modalStatus: 'confirmed',
                showNoteInput: true,
                initialNote: 'Reserva confirmada y correo final enviado automáticamente',
                noteRequired: false,
                noteMinLength: 0,
            });
            return;
        }

        if (nextStatus === 'completed') {
            setModal({
                isOpen: true,
                item,
                nextStatus,
                title: 'Cerrar reserva completada',
                description: 'Confirma que el servicio se realizó con éxito para cerrar este caso.',
                confirmLabel: 'Cerrar reserva',
                modalStatus: 'completed',
                showNoteInput: true,
                initialNote: 'Servicio ejecutado y finalizado correctamente',
                noteRequired: false,
                noteMinLength: 0,
            });
            return;
        }

        if (nextStatus === 'cancelled') {
            const helper = getTransitionHelper(currentStatus, nextStatus);
            setModal({
                isOpen: true,
                item,
                nextStatus,
                title: 'Cancelar reserva',
                description: helper,
                confirmLabel: 'Confirmar cancelación',
                modalStatus: 'cancelled',
                showNoteInput: true,
                initialNote: '',
                noteRequired: true,
                noteMinLength: 5,
                noteHelper: 'Explica el motivo de la cancelación para que el equipo lo entienda después.',
            });
            return;
        }

        // For other transitions (e.g. processing)
        executeStatusUpdate(item, nextStatus, '');
    };

    const executeStatusUpdate = async (item: InternalRequestItem, nextStatus: RequestStatus, note: string) => {
        const currentStatus = normalizeStatus(item.status);
        
        // Final client-side validation for cancellations
        if (nextStatus === 'cancelled' && note.trim().length < 5) {
            pushToast('error', 'Nota requerida', 'Por favor escribe el motivo de la cancelación.');
            return;
        }

        setActionLoadingId(`${item.kind}-${item.id}-${nextStatus}`);
        setError('');
        try {
            const response = await fetch('/api/internal/requests/status', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
                body: JSON.stringify({
                    kind: item.kind,
                    id: item.id,
                    currentStatus,
                    nextStatus,
                    note: note || undefined,
                }),
            });

            const payload = await response.json();
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                if (response.status === 409) {
                    setError('Otro operador actualizó este caso. Actualiza la lista.');
                    pushToast('error', 'Conflicto de actualización', 'Otro operador ya cambió este caso.');
                    return;
                }
                const message = payload?.error || 'No se pudo actualizar estado.';
                setError(message);
                pushToast('error', 'No se pudo actualizar el estado', message);
                return;
            }

            pushToast('success', 'Reserva actualizada', 'El cambio se guardó correctamente.');
            if (typeof payload?.warning === 'string' && payload.warning.trim()) {
                pushToast('info', 'Notificación pendiente de revisión', payload.warning);
            }
            
            // Elite Automation: Send voucher if confirmed
            if (nextStatus === 'confirmed') {
                try {
                    pushToast('info', 'Enviando confirmación...', 'Estamos enviando el correo final al cliente.');
                    await sendCustomerEmail(item, 'booking_confirmed');
                } catch (emailErr) {
                    console.error('Failed to auto-send voucher:', emailErr);
                    pushToast('error', 'No se pudo enviar la confirmación', 'La reserva se actualizó, pero el correo falló.');
                }
            }

            await fetchRequests();
            setModal(prev => ({ ...prev, isOpen: false }));
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setActionLoadingId(null);
        }
    };

    const saveTourQuote = async (item: InternalRequestItem) => {
        const draft = quoteDrafts[item.id];
        const baseAmount = Number(draft?.amount);
        if (!draft?.reviewed || !Number.isFinite(baseAmount) || baseAmount < 5) return;
        setQuoteSaving(item.id);
        try {
            const response = await fetch('/api/internal/requests/quote', { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'x-admin-actor': actor.trim() || 'recepcion' }, body: JSON.stringify({ id: item.id, baseAmount, availabilityConfirmed: true }) });
            const payload = await response.json();
            if (!response.ok) throw new Error(payload.error || 'No se pudo guardar la cotización.');
            pushToast('success', 'Cotización guardada', 'Ahora puedes preparar el enlace de Recurrente.');
            await fetchRequests();
        } catch (err) { pushToast('error', 'No se pudo guardar la cotización', err instanceof Error ? err.message : 'Error de red'); }
        finally { setQuoteSaving(null); }
    };

    const sendCustomerEmail = async (item: InternalRequestItem, template: ManualEmailTemplate, payment?: { url: string; amount: number; reviewed: boolean; pickupTime?: string; connection?: string; dropoff?: string }) => {
        if (template === 'payment_instructions' && (!payment || !payment.reviewed || !normalizeRecurrentePaymentUrl(payment.url))) {
            pushToast('error', 'Revisa el pago', 'Necesitas un enlace real de Recurrente y confirmar el importe antes de enviar.');
            return;
        }
        if (isTestEmail(item.customerEmail)) {
            const message = 'Esta reserva usa un correo de prueba. Cambia el cliente a un correo real antes de enviar.';
            setError(message);
            pushToast('error', 'Correo de prueba', message);
            return;
        }

        const loadingKey = `${item.kind}-${item.id}-${template}`;
        setEmailActionLoadingId(loadingKey);
        setError('');

        try {
            const response = await fetch('/api/internal/requests/send-email', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
                body: JSON.stringify({
                    kind: item.kind,
                    id: item.id,
                    template,
                    ...(payment ? { paymentUrl: payment.url, expectedAmount: payment.amount, paymentReviewed: payment.reviewed, pickupTime: payment.pickupTime, connection: payment.connection, dropoff: payment.dropoff } : {}),
                }),
            });

            const payload = await response.json();
            if (typeof payload?.reviewUrl === 'string') {
                setReviewLinks(previous => ({ ...previous, [item.kind + '-' + item.id]: payload.reviewUrl }));
                setPaymentDraft(null);
            }
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                const message = payload?.error || payload?.detail || 'No se pudo enviar el correo.';
                setError(message);
                pushToast('error', 'No se pudo enviar el correo', payload?.paymentPrepared ? message + ' El enlace privado se preparó y puedes compartirlo manualmente.' : message);
                if (payload?.paymentPrepared) await fetchRequests();
                return;
            }

            const successTitle =
                template === 'payment_instructions'
                    ? 'Correo de pago enviado'
                    : template === 'not_available'
                      ? 'Correo de no disponibilidad enviado'
                      : 'Correo de confirmación enviado';

            if (payload?.simulated) {
                pushToast(
                    'info',
                    'Correo simulado',
                    'No se envió un correo real.'
                );
            } else {
                pushToast('success', successTitle, item.customerEmail);
                if (template === 'payment_instructions') setPaymentDraft(null);
            }
            await fetchRequests();
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setEmailActionLoadingId(null);
        }
    };

    const preparePaymentReview = async (item: InternalRequestItem, mode: 'issue' | 'recover', payment?: { url: string; amount: number; reviewed: boolean; pickupTime?: string; connection?: string; dropoff?: string }) => {
        const key = item.kind + '-' + item.id;
        setEmailActionLoadingId(key + '-review');
        setError('');
        try {
            const response = await fetch('/api/internal/requests/payment-review', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kind: item.kind, id: item.id, mode, ...(payment ? {
                    paymentUrl: payment.url, expectedAmount: payment.amount, paymentReviewed: payment.reviewed,
                    pickupTime: payment.pickupTime, connection: payment.connection, dropoff: payment.dropoff,
                } : {}) }),
            });
            const payload = await response.json();
            if (response.status === 401) {
                await supabase.auth.signOut();
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                return;
            }
            if (!response.ok || typeof payload.reviewUrl !== 'string') {
                pushToast('error', 'No se pudo preparar el enlace', payload.error || 'Revisa el estado de la reserva.');
                return;
            }
            setReviewLinks(previous => ({ ...previous, [key]: payload.reviewUrl }));
            setPaymentDraft(null);
            if (mode === 'issue') {
                pushToast('success', 'Enlace privado preparado', 'No se ha enviado ningún correo. Puedes copiarlo y compartirlo manualmente.');
                await fetchRequests();
            }
        } catch {
            pushToast('error', 'Error de red', 'No se pudo preparar el enlace privado.');
        } finally {
            setEmailActionLoadingId(null);
        }
    };

    const copyReviewLink = async (url: string) => {
        try {
            await navigator.clipboard.writeText(url);
            pushToast('success', 'Enlace copiado', 'Compártelo únicamente con la persona de la reserva.');
        } catch {
            pushToast('info', 'Copia manual', 'Selecciona el enlace y cópialo desde el campo.');
        }
    };

    const updatePaymentStatus = async (
        item: InternalRequestItem,
        paymentStatus: PaymentStatus,
        paymentMethod?: PaymentMethod
    ) => {
        const loadingKey = `${item.kind}-${item.id}-${paymentStatus}`;
        setPaymentActionLoadingId(loadingKey);
        setError('');

        try {
            const response = await fetch('/api/internal/requests/payment', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
                body: JSON.stringify({
                    kind: item.kind,
                    id: item.id,
                    paymentStatus,
                    paymentMethod: paymentMethod ?? item.paymentMethod ?? undefined,
                    paymentAmount: item.paymentAmount ?? item.totalPrice ?? undefined,
                }),
            });

            const payload = await response.json();
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                const message = payload?.error || 'No se pudo actualizar el pago.';
                setError(message);
                pushToast('error', 'No se pudo actualizar el pago', message);
                return;
            }

            pushToast('success', 'Pago actualizado', getPaymentStatusLabel(paymentStatus));
            await fetchRequests();
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setPaymentActionLoadingId(null);
        }
    };

    const sendProviderEmail = async (item: InternalRequestItem, template: ProviderEmailTemplate) => {
        const loadingKey = `${item.kind}-${item.id}-${template}`;
        setEmailActionLoadingId(loadingKey);
        setError('');

        try {
            const response = await fetch('/api/internal/requests/send-email', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
                body: JSON.stringify({
                    kind: item.kind,
                    id: item.id,
                    template,
                }),
            });

            const payload = await response.json();
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                const message = payload?.error || 'No se pudo enviar el correo al proveedor.';
                setError(message);
                pushToast('error', 'No se pudo notificar al proveedor', message);
                return;
            }

            if (payload?.simulated) {
                pushToast(
                    'info',
                    'Correo simulado',
                    'No se envió un correo real.'
                );
            } else {
                pushToast('success', 'Proveedor notificado', payload?.recipientEmail || item.provider?.email || 'Correo enviado');
            }
            await fetchRequests();
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setEmailActionLoadingId(null);
        }
    };

    const processNotificationJobs = async () => {
        setNotificationJobsLoading(true);
        setError('');

        try {
            const response = await fetch('/api/internal/jobs/process-notifications?limit=20', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
            });
            const payload = (await response.json()) as ProcessNotificationsResponse | ProcessNotificationsErrorResponse;

            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                const baseMessage =
                    'error' in payload ? payload.error || 'No se pudieron enviar los correos pendientes.' : 'No se pudieron enviar los correos pendientes.';
                const message = 'detail' in payload && payload.detail ? `${baseMessage} ${payload.detail}` : baseMessage;
                setError(message);
                pushToast('error', 'No se pudieron enviar correos pendientes', message);
                return;
            }

            const summaryPayload = (payload as ProcessNotificationsResponse).summary;
            pushToast(
                'success',
                'Correos pendientes revisados',
                `${summaryPayload.sent} enviadas, ${summaryPayload.failed} fallidas, ${summaryPayload.skipped} omitidas.`
            );
            await fetchRequests();
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setNotificationJobsLoading(false);
        }
    };

    return (
        <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6">
            <div className="pointer-events-none fixed left-1/2 top-24 z-[120] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 flex-col gap-2">
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        className={`pointer-events-auto rounded-xl border px-3 py-2 text-sm shadow-lg backdrop-blur-sm transition-all ${
                            toast.kind === 'success'
                                ? 'border-emerald-400/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100'
                                : toast.kind === 'error'
                                    ? 'border-rose-400/40 bg-rose-50 text-rose-900 dark:bg-rose-500/15 dark:text-rose-100'
                                    : 'border-sky-400/40 bg-sky-50 text-sky-900 dark:bg-sky-500/15 dark:text-sky-100'
                        }`}
                    >
                        <p className="break-words font-medium">{toast.title}</p>
                        {toast.message ? <p className="mt-0.5 break-words text-xs opacity-90">{toast.message}</p> : null}
                    </div>
                ))}
            </div>
            <h1 className="text-2xl font-bold mb-2">Nómada Operations</h1>
            <p className="text-sm text-muted-foreground mb-6">
                Gestiona reservas, correos y seguimiento de tours, guías y shuttles.
            </p>
            <section className="mb-6 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_16px_50px_rgba(8,15,30,0.08)] dark:border-white/10 dark:bg-gradient-to-r dark:from-slate-900/88 dark:via-slate-900/72 dark:to-cyan-950/30 dark:shadow-[0_16px_50px_rgba(8,15,30,0.28)]">
                <div className="flex flex-col gap-4 px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-700 dark:text-cyan-200">
                                <span className="h-2 w-2 rounded-full bg-cyan-300 animate-pulse" />
                                <span>{lastSyncAt ? `Actualizado ${lastSyncAt}` : 'Sincronización pendiente'}</span>
                            </span>
                            {!authLoading ? (
                                <>
                                    <span className="rounded-full border border-border bg-background/70 px-3 py-1 text-xs text-foreground">
                                        Opera: {operatorName || operatorEmail}
                                    </span>
                                    {operatorRole ? (
                                        <span className="rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-700 dark:text-cyan-100">
                                            {operatorRole === 'admin' ? 'Admin' : 'Ops'}
                                        </span>
                                    ) : null}
                                    {accessSource ? (
                                        <span
                                            className={`rounded-full px-3 py-1 text-xs ${
                                                accessSource === 'directory'
                                                    ? 'border border-emerald-400/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-100'
                                                    : 'border border-amber-400/20 bg-amber-500/10 text-amber-700 dark:text-amber-100'
                                            }`}
                                        >
                                            {accessSource === 'directory' ? 'Acceso del equipo' : 'Acceso temporal'}
                                        </span>
                                    ) : null}
                                </>
                            ) : null}
                        </div>

                        <div className="mt-3 flex flex-col gap-3 xl:flex-row xl:items-center">
                            <label htmlFor="admin-actor" className="flex items-center gap-2 text-sm text-foreground">
                                <span className="text-xs uppercase tracking-wide text-muted-foreground">Nombre del operador</span>
                                <input
                                    id="admin-actor"
                                    type="text"
                                    value={actor}
                                    onChange={(event) => setActor(event.target.value)}
                                    placeholder="Nombre de quien opera"
                                    className="w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner sm:w-72"
                                />
                            </label>
                            {!authLoading ? (
                                <span className="truncate text-xs text-muted-foreground">{operatorEmail}</span>
                            ) : null}
                        </div>

                        {accessSource === 'env_fallback' ? (
                            <p className="mt-3 text-xs text-amber-700 dark:text-amber-200">
                                Este usuario todavía tiene acceso temporal. Agrégalo al equipo interno cuando puedas.
                            </p>
                        ) : null}
                        {error ? <p className="mt-3 text-sm text-rose-700 dark:text-rose-300">{error}</p> : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                        <button
                            type="button"
                            onClick={fetchRequests}
                            disabled={!canFetch || loading}
                            className="rounded-xl border border-cyan-400/30 bg-cyan-500/15 px-4 py-2 text-sm font-medium text-cyan-800 transition hover:border-cyan-300/50 hover:bg-cyan-500/20 disabled:opacity-50 dark:text-cyan-100"
                        >
                            {loading ? 'Cargando...' : 'Actualizar reservas'}
                        </button>
                        <button
                            type="button"
                            onClick={processNotificationJobs}
                            disabled={!canFetch || notificationJobsLoading || authLoading}
                            className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/15 px-4 py-2 text-sm font-medium text-fuchsia-800 transition hover:border-fuchsia-300/50 hover:bg-fuchsia-500/20 disabled:opacity-50 dark:text-fuchsia-100"
                        >
                            {notificationJobsLoading ? 'Reintentando...' : 'Reintentar correos pendientes'}
                        </button>
                        <button
                            type="button"
                            onClick={signOutOperator}
                            className="rounded-xl border border-border bg-background/70 px-4 py-2 text-sm text-foreground transition hover:border-primary/30 hover:text-primary"
                        >
                            Cerrar sesión
                        </button>
                        <a
                            href={`/${locale}`}
                            className="rounded-xl border border-border bg-transparent px-4 py-2 text-sm text-muted-foreground transition hover:border-primary/30 hover:text-foreground"
                        >
                            Volver
                        </a>
                    </div>
                </div>
            </section>

            <section className="mb-4 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_14px_42px_rgba(8,15,30,0.08)] dark:border-white/10 dark:bg-slate-950/55 dark:shadow-[0_14px_42px_rgba(8,15,30,0.28)]">
                <div className="border-b border-border px-4 py-3 sm:px-5 dark:border-white/10">
                    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                        <div>
                            <p className="text-[11px] uppercase tracking-[0.16em] text-cyan-700/75 dark:text-cyan-200/75">Operación</p>
                            <h2 className="mt-0.5 text-base font-semibold text-foreground">Reservas y filtros</h2>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs">
                            <span className="rounded-full border border-cyan-400/15 bg-cyan-500/10 px-3 py-1.5 text-cyan-700 dark:text-cyan-100">
                                {summary.total} visibles
                            </span>
                            <span className="rounded-full border border-violet-300/45 bg-violet-100/70 px-3 py-1.5 text-violet-800 dark:border-violet-400/20 dark:bg-violet-500/10 dark:text-violet-100">
                                Tours {summary.tours}
                            </span>
                            <span className="rounded-full border border-emerald-300/45 bg-emerald-100/70 px-3 py-1.5 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-100">
                                Guías {summary.guides}
                            </span>
                            <span className="rounded-full border border-cyan-300/45 bg-cyan-100/70 px-3 py-1.5 text-cyan-800 dark:border-cyan-400/20 dark:bg-cyan-500/10 dark:text-cyan-100">
                                Shuttles {summary.shuttles}
                            </span>
                        </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                        {[
                            ['Solicitudes abiertas (bruto)', 'Q' + commercial.open.toFixed(2)],
                            ['Viajes próximos sin pago (bruto)', 'Q' + commercial.upcoming.toFixed(2)],
                            ['Solicitudes próximas', String(commercial.count)],
                            ['Pagos registrados', 'Q' + commercial.paid.toFixed(2)],
                        ].map(([label, value]) => (
                            <div key={label} className="rounded-xl border border-border bg-background p-3">
                                <p className="text-xs text-muted-foreground">{label}</p>
                                <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{value}</p>
                            </div>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">Importes de las reservas filtradas, no beneficios. Se excluyen pruebas identificables por nombre o dominio de correo.</p>
                    <label className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                        <input type="checkbox" checked={showTests} onChange={(event) => setShowTests(event.target.checked)} />
                        Mostrar reservas de prueba identificables
                    </label>
                    <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_160px_160px_170px_170px_auto] lg:items-end">
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Buscar</span>
                            <input
                                type="search"
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                placeholder="Cliente, correo, servicio o ID"
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner placeholder:text-muted-foreground"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Estado</span>
                            <select
                                value={statusFilter}
                                onChange={(event) => setStatusFilter(event.target.value as 'all' | RequestStatus)}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            >
                                <option value="all">Todos</option>
                                <option value="pending">Nuevas</option>
                                <option value="processing">En gestión</option>
                                <option value="confirmed">Confirmadas</option>
                                <option value="completed">Completadas</option>
                                <option value="cancelled">Canceladas</option>
                            </select>
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Tipo</span>
                            <select
                                value={kindFilter}
                                onChange={(event) => setKindFilter(event.target.value as 'all' | InternalRequestItem['kind'])}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            >
                                <option value="all">Todos</option>
                                <option value="tour">Tours</option>
                                <option value="guide">Guías</option>
                                <option value="shuttle">Shuttles</option>
                            </select>
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Desde</span>
                            <input
                                type="date"
                                value={dateFrom}
                                onChange={(event) => setDateFrom(event.target.value)}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Hasta</span>
                            <input
                                type="date"
                                value={dateTo}
                                onChange={(event) => setDateTo(event.target.value)}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            />
                        </label>
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                setStatusFilter('all');
                                setKindFilter('all');
                                setDateFrom('');
                                setDateTo('');
                            }}
                            className="rounded-xl border border-border bg-background/70 px-3 py-2 text-sm text-muted-foreground transition hover:border-cyan-400/30 hover:text-cyan-700 dark:hover:text-cyan-100"
                        >
                            Limpiar
                        </button>
                    </div>
                </div>

                <div className="grid gap-2 px-4 py-3 sm:px-5 sm:grid-cols-2 xl:grid-cols-5">
                    <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-amber-700 dark:text-amber-200/80">Nuevas</p>
                            <p className="text-xl font-semibold text-foreground">{queueSummary.pending}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-amber-700/80 dark:text-amber-100/70">Pendientes por iniciar</p>
                    </div>
                    <div className="rounded-xl border border-sky-400/20 bg-sky-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-sky-700 dark:text-sky-200/80">En gestión</p>
                            <p className="text-xl font-semibold text-foreground">{queueSummary.processing}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-sky-700/80 dark:text-sky-100/70">{operations.processingStale} con más de {PROCESSING_STALE_HOURS}h</p>
                    </div>
                    <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-emerald-700 dark:text-emerald-200/80">Confirmadas</p>
                            <p className="text-xl font-semibold text-foreground">{queueSummary.confirmed}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-emerald-700/80 dark:text-emerald-100/70">{operations.pendingToday} nuevas hoy</p>
                    </div>
                    <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-rose-700 dark:text-rose-200/85">Urgentes</p>
                            <p className="text-xl font-semibold text-foreground">{operations.confirmedOverdue}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-rose-700/80 dark:text-rose-100/70">Confirmadas vencidas</p>
                    </div>
                    <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-rose-700 dark:text-rose-200/85">Correos</p>
                            <p className="text-xl font-semibold text-foreground">{summary.emailFailed}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-rose-700/80 dark:text-rose-100/70">Fallidos</p>
                    </div>
                </div>
                <div className="px-4 pb-4 sm:px-5">
                    <div className="rounded-2xl border border-fuchsia-400/12 bg-fuchsia-500/[0.035] p-3.5">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                                <p className="text-[11px] uppercase tracking-[0.16em] text-fuchsia-700/75 dark:text-fuchsia-200/75">Notificaciones</p>
                                <h3 className="mt-0.5 text-sm font-semibold text-foreground">Correos de seguimiento</h3>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Último intento: {summary.lastNotificationProcessedAt ? formatTimestamp(summary.lastNotificationProcessedAt) : 'Sin envíos registrados'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={processNotificationJobs}
                                disabled={!canFetch || notificationJobsLoading || authLoading}
                                className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/15 px-4 py-2 text-sm font-medium text-fuchsia-800 transition hover:border-fuchsia-300/50 hover:bg-fuchsia-500/20 disabled:opacity-50 dark:text-fuchsia-100"
                            >
                                {notificationJobsLoading
                                    ? 'Procesando...'
                                    : summary.notificationJobsFailed > 0
                                        ? 'Reintentar correos fallidos'
                                        : 'Enviar correos pendientes'}
                            </button>
                        </div>

                        <div className="mt-3 grid gap-2 sm:grid-cols-4">
                            <div className="rounded-xl border border-border bg-background/70 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Total</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsTotal}</p>
                            </div>
                            <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-amber-700 dark:text-amber-200/80">Pendientes</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsPending}</p>
                            </div>
                            <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-emerald-700 dark:text-emerald-200/80">Enviadas</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsSent}</p>
                            </div>
                            <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-rose-700 dark:text-rose-200/85">Fallidas</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsFailed}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <div className="space-y-4">
                {filteredItems.map((item) => {
                    const normalizedStatus = normalizeStatus(item.status);
                    const itemKey = `${item.kind}-${item.id}`;
                    const isExpanded = Boolean(expandedCards[itemKey]);
                    const notifications = item.notifications ?? [];
                    const notificationJobs = item.notificationJobs ?? [];
                    const serviceWindowBadge = getServiceWindowBadge(item, normalizedStatus);
                    const priceLabel = formatMoney(item.totalPrice);
                    const timingLabel = getTimingLabel(item);
                    const showTiming = shouldShowTiming(item);
                    const locationSummary = summarizeLocationLabel(item.locationLabel, item.kind);
                    const primaryActions = getActions(normalizedStatus);
                    const manualEmailActions = getEmailActions(item, normalizedStatus);
                    const paymentQuote = getRecurrenteQuote(item.totalPrice);
                    const isLocalExperience = item.kind === 'tour' && Boolean(findLocalExperience(item.serviceSlug ?? undefined));
                    const quoteDraft = quoteDrafts[item.id] ?? { amount: '', reviewed: false };
                    const activePaymentDraft = paymentDraft?.key === itemKey ? paymentDraft : null;
                    const activeReviewLink = reviewLinks[itemKey];
                    const reviewedPaymentUrl = normalizeRecurrentePaymentUrl(activePaymentDraft?.url);
                    const providerNotification = getLatestProviderNotification(item);
                    const providerEmailKey = `${item.kind}-${item.id}-provider_confirmation`;
                    const kindTheme = getKindTheme(item.kind);
                    const statusTheme = getStatusTheme(normalizedStatus);
                    const criticalAlerts = getCriticalAlerts(item, normalizedStatus);
                    const hasCriticalAlerts = criticalAlerts.length > 0;
                    const canSendProviderConfirmation =
                        Boolean(item.provider?.email) &&
                        !isInternalProviderEmail(item.provider?.email) &&
                        item.provider?.isActive !== false &&
                        (normalizedStatus === 'confirmed' || normalizedStatus === 'completed');

                    return (
                        <article key={itemKey} className="overflow-hidden rounded-xl border border-border bg-card">
                            <button type="button" onClick={() => toggleCard(item)} aria-expanded={isExpanded}
                                className="grid w-full gap-3 p-4 text-left transition hover:bg-muted/40 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-foreground">{item.customerName}</p>
                                    <p className="mt-1 text-xs text-muted-foreground">{item.serviceName}</p>
                                    <p className="mt-1 text-xs text-muted-foreground">{formatServiceDate(item.date)} · {getPartySizeLabel(item.kind, item.partySize)}</p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className={`rounded-md border px-2 py-1 text-xs ${getStatusBadgeClasses(normalizedStatus)}`}>{getStatusLabel(normalizedStatus)}</span>
                                    <span className={`rounded-md border px-2 py-1 text-xs ${getPaymentStatusClasses(item.paymentStatus)}`}>{getPaymentStatusLabel(item.paymentStatus)}</span>
                                    {hasCriticalAlerts ? <span className="text-xs font-medium text-rose-600 dark:text-rose-300">Revisar incidencia</span> : null}
                                    {isLikelyTest(item) ? <span className="text-xs text-muted-foreground">Prueba</span> : null}
                                </div>
                                <div className="flex items-center justify-between gap-4 sm:justify-end">
                                    <span className="text-sm font-semibold tabular-nums">{priceLabel ?? 'Sin precio'}</span>
                                    <span className="text-xs text-muted-foreground">{isExpanded ? 'Cerrar' : 'Abrir'} →</span>
                                </div>
                            </button>
                            <div className={isExpanded ? "flex flex-col gap-4 border-t border-border" : "hidden"}>
                                <div className="grid gap-5 p-4 pl-5 sm:p-5 sm:pl-6 xl:grid-cols-[minmax(0,1fr)_390px] xl:items-start">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${kindTheme.badge}`}>
                                                {getKindLabel(item.kind)}
                                            </span>
                                            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${getStatusBadgeClasses(normalizedStatus)}`}>
                                                {getStatusLabel(normalizedStatus)}
                                            </span>
                                            {serviceWindowBadge ? (
                                                <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${serviceWindowBadge.className}`}>
                                                    {serviceWindowBadge.label}
                                                </span>
                                            ) : null}
                                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${getEmailStatusClasses(item.emailStatus)}`}>
                                                {getEmailStatusLabel(item.emailStatus)}
                                            </span>
                                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${getPaymentStatusClasses(item.paymentStatus)}`}>
                                                {getPaymentStatusLabel(item.paymentStatus)}
                                            </span>
                                        </div>

                                        <div className="mt-3">
                                            <h2 className="text-xl font-semibold leading-tight text-foreground">
                                                {item.serviceName}
                                            </h2>
                                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                                <span className="rounded-full border border-border bg-background/70 px-2 py-1">
                                                    ID #{item.id.slice(0, 8)}
                                                </span>
                                                <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                    Viaje: {formatServiceDate(item.date)}
                                                </span>
                                                <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                    Solicitud: {formatTimestamp(item.createdAt)}
                                                </span>
                                                {item.partySize ? (
                                                    <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                        {getPartySizeLabel(item.kind, item.partySize)}
                                                    </span>
                                                ) : null}
                                                {showTiming ? (
                                                    <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                        {timingLabel}
                                                    </span>
                                                ) : null}
                                                {priceLabel ? (
                                                    <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-200">
                                                        {priceLabel}
                                                    </span>
                                                ) : null}
                                            </div>
                                        </div>

                                        {hasCriticalAlerts ? (
                                            <div className="mt-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-rose-800 dark:text-rose-100">
                                                <p className="text-[11px] font-semibold uppercase tracking-[0.14em]">Atención requerida</p>
                                                <div className="mt-1 flex flex-wrap gap-1.5">
                                                    {criticalAlerts.map((alert) => (
                                                        <span
                                                            key={alert}
                                                            className="rounded-full border border-rose-400/25 bg-background/60 px-2 py-0.5 text-[11px] dark:bg-rose-950/25"
                                                        >
                                                            {alert}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : null}

                                        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                            <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Cliente</p>
                                                <p className="mt-1 text-sm font-medium">{item.customerName}</p>
                                            </div>
                                            <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Contacto</p>
                                                <p className="mt-1 truncate text-sm text-muted-foreground">{item.customerEmail}</p>
                                                {item.customerWhatsapp ? (
                                                    <p className="mt-0.5 text-xs text-cyan-700 dark:text-cyan-200">{item.customerWhatsapp}</p>
                                                ) : null}
                                            </div>
                                            {locationSummary ? (
                                                <div className="rounded-xl border border-border bg-background px-3 py-2.5 sm:col-span-2 dark:border-white/10 dark:bg-background/40">
                                                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                                                        {item.kind === 'shuttle' ? 'Recogida' : 'Encuentro'}
                                                    </p>
                                                    <p className="mt-1 text-sm text-foreground/90">{locationSummary}</p>
                                                </div>
                                            ) : null}
                                        </div>
                                    </div>

                                    <aside className="space-y-3 rounded-xl border border-border bg-background p-3.5">
                                        <div className={`rounded-2xl border px-3 py-2.5 ${statusTheme.focus}`}>
                                            <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]">
                                                <span className={`h-2 w-2 rounded-full ${statusTheme.dot}`} aria-hidden="true" />
                                                Foco operativo
                                            </p>
                                            <p className="mt-1 text-sm font-medium">{statusTheme.label}</p>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {primaryActions.map((action) => {
                                                const actionKey = `${item.kind}-${item.id}-${action.to}`;
                                                return (
                                                    <button
                                                        key={actionKey}
                                                        type="button"
                                                        onClick={() => updateStatus(item, action.to)}
                                                        disabled={Boolean(actionLoadingId) || authLoading || (action.to === 'confirmed' && item.kind === 'shuttle' && item.paymentStatus !== 'paid')}
                                                        title={action.to === 'confirmed' && item.kind === 'shuttle' && item.paymentStatus !== 'paid' ? 'Verifica y registra el pago antes de confirmar.' : undefined}
                                                        className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition disabled:opacity-50 ${getActionButtonClasses(normalizedStatus, action.to)}`}
                                                    >
                                                        {actionLoadingId === actionKey ? 'Procesando...' : action.label}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {item.kind === 'shuttle' && normalizedStatus === 'processing' && item.paymentStatus !== 'paid' ? (
                                            <p className="text-xs text-amber-700 dark:text-amber-200">Verifica y registra el pago antes de confirmar el shuttle.</p>
                                        ) : null}
                                        <button
                                            type="button"
                                            onClick={() => toggleCard(item)}
                                            className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-left text-sm text-muted-foreground transition hover:border-cyan-400/30 hover:text-cyan-700 dark:border-white/10 dark:bg-white/5 dark:hover:text-cyan-100"
                                        >
                                            {isExpanded ? 'Ocultar detalle' : 'Ver detalle'}
                                        </button>

                                        <div className="rounded-2xl border border-border bg-card p-3 dark:border-white/10 dark:bg-white/[0.03]">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Correos al usuario</p>
                                                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${getEmailStatusClasses(item.emailStatus)}`}>
                                                    {getEmailStatusLabel(item.emailStatus)}
                                                </span>
                                            </div>
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {manualEmailActions.map((action) => {
                                                    const emailKey = `${item.kind}-${item.id}-${action.template}`;
                                                    const hasTestEmail = isTestEmail(item.customerEmail);
                                                    return (
                                                        <button
                                                            key={emailKey}
                                                            type="button"
                                                            onClick={() => action.template === 'payment_instructions'
                                                                ? setPaymentDraft({ key: itemKey, url: '', reviewed: false })
                                                                : sendCustomerEmail(item, action.template)}
                                                            disabled={Boolean(emailActionLoadingId) || authLoading || hasTestEmail || (action.template === 'payment_instructions' && !paymentQuote)}
                                                            title={hasTestEmail ? 'Esta reserva usa un correo de prueba. Usa un correo real para enviar.' : undefined}
                                                            className="min-w-[118px] rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-left text-sm leading-snug text-emerald-800 transition hover:border-emerald-400/40 disabled:opacity-50 dark:text-emerald-100"
                                                        >
                                                            {emailActionLoadingId === emailKey ? 'Enviando...' : action.label}
                                                        </button>
                                                    );
                                                })}
                                                {manualEmailActions.length === 0 ? (
                                                    <span className="text-sm text-muted-foreground">No hay correos sugeridos en este paso.</span>
                                                ) : null}
                                                {isTestEmail(item.customerEmail) ? (
                                                    <span className="text-sm text-amber-700 dark:text-amber-200">
                                                        Correo de prueba: usa un correo real para enviar.
                                                    </span>
                                                ) : null}
                                            </div>
                                            {normalizedStatus === 'processing' && canRequestRecurrentePayment(item.paymentStatus) && !paymentQuote ? (
                                                item.kind === 'tour' ? <div className="mt-3 space-y-3 rounded-xl border border-border bg-background p-3">
                                                    <label className="block text-sm font-medium">Total del servicio (GTQ, antes del 12% de tarjeta)
                                                        <input type="number" min="5" step="0.01" inputMode="decimal" value={quoteDraft.amount} onChange={event => setQuoteDrafts(previous => ({ ...previous, [item.id]: { amount: event.target.value, reviewed: false } }))} className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm" />
                                                    </label>
                                                    <label className="flex gap-2 text-sm"><input type="checkbox" checked={quoteDraft.reviewed} onChange={event => setQuoteDrafts(previous => ({ ...previous, [item.id]: { ...quoteDraft, reviewed: event.target.checked } }))} /> Confirmé disponibilidad y tarifa para este grupo.</label>
                                                    <button type="button" onClick={() => void saveTourQuote(item)} disabled={Boolean(quoteSaving) || !quoteDraft.reviewed || !Number.isFinite(Number(quoteDraft.amount)) || Number(quoteDraft.amount) < 5} className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm font-medium disabled:opacity-50">{quoteSaving === item.id ? 'Guardando…' : 'Guardar cotización'}</button>
                                                </div> : <p className="mt-2 text-xs text-amber-700 dark:text-amber-200">Define primero un precio exacto para esta reserva.</p>
                                            ) : null}
                                            {activePaymentDraft && paymentQuote && normalizedStatus === 'processing' && canRequestRecurrentePayment(item.paymentStatus) ? (
                                                <div className="mt-3 space-y-3 rounded-xl border border-emerald-400/25 bg-background p-3">
                                                    <div>
                                                        <p className="text-sm font-semibold text-foreground">Cobro mediante Recurrente</p>
                                                        <p className="mt-1 break-all text-xs text-muted-foreground">Destinatario: {item.customerEmail}</p>
                                                    </div>
                                                    <dl className="space-y-1 text-sm">
                                                        <div className="flex justify-between gap-2"><dt>Servicio</dt><dd>{formatMoney(paymentQuote.base)}</dd></div>
                                                        <div className="flex justify-between gap-2"><dt>Recargo ({RECURRENTE_CARD_FEE_PERCENT}%)</dt><dd>{formatMoney(paymentQuote.fee)}</dd></div>
                                                        <div className="flex justify-between gap-2 border-t border-border pt-2 font-semibold"><dt>Total a cobrar</dt><dd>{formatMoney(paymentQuote.total)} GTQ</dd></div>
                                                    </dl>
                                                    <a href="https://app.recurrente.com" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-cyan-700 underline dark:text-cyan-200">Crear enlace en Recurrente</a>
                                                    <label className="block text-xs text-muted-foreground">
                                                        Enlace de pago de esta reserva
                                                        <input type="url" value={activePaymentDraft.url}
                                                            onChange={(event) => setPaymentDraft({ ...activePaymentDraft, url: event.target.value, reviewed: false })}
                                                            placeholder="https://app.recurrente.com/s/..."
                                                            className="mt-1 w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
                                                            disabled={Boolean(emailActionLoadingId)} />
                                                    </label>
                                                    {activePaymentDraft.url && !reviewedPaymentUrl ? <p className="text-xs text-rose-600 dark:text-rose-200">Usa un enlace real de Nómada Fantasma o GuateRaw Travel, sin parámetros y no de prueba.</p> : null}
                                                    {reviewedPaymentUrl ? <a href={reviewedPaymentUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-cyan-700 underline dark:text-cyan-200">Verificar enlace y monto en Recurrente</a> : null}
                                                    {item.kind === 'shuttle' ? (
                                                        <div className="grid gap-2 sm:grid-cols-2">
                                                            <label className="text-xs text-muted-foreground">Hora de recogida confirmada (opcional)
                                                                <input type="time" value={activePaymentDraft.pickupTime ?? ''} onChange={event => setPaymentDraft({ ...activePaymentDraft, pickupTime: event.target.value, reviewed: false })}
                                                                    className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" />
                                                            </label>
                                                            <label className="text-xs text-muted-foreground">Conexión confirmada (opcional)
                                                                <input value={activePaymentDraft.connection ?? ''} maxLength={160} placeholder="Ej. Antigua · 15:00" onChange={event => setPaymentDraft({ ...activePaymentDraft, connection: event.target.value, reviewed: false })}
                                                                    className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" />
                                                            </label>
                                                            <label className="text-xs text-muted-foreground sm:col-span-2">Destino final (opcional)
                                                                <input value={activePaymentDraft.dropoff ?? ''} maxLength={160} onChange={event => setPaymentDraft({ ...activePaymentDraft, dropoff: event.target.value, reviewed: false })}
                                                                    className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" />
                                                            </label>
                                                        </div>
                                                    ) : null}
                                                    <label className="flex items-start gap-2 text-xs text-foreground">
                                                        <input type="checkbox" className="mt-0.5" checked={activePaymentDraft.reviewed}
                                                            disabled={!reviewedPaymentUrl || Boolean(emailActionLoadingId)}
                                                            onChange={(event) => setPaymentDraft({ ...activePaymentDraft, reviewed: event.target.checked })} />
                                                        Confirmé disponibilidad, destinatario, comercio y que el enlace cobra exactamente {formatMoney(paymentQuote.total)} GTQ una sola vez.
                                                    </label>
                                                    <div className="flex flex-wrap gap-2">
                                                        <button type="button" disabled={!reviewedPaymentUrl || !activePaymentDraft.reviewed || Boolean(emailActionLoadingId) || authLoading || isTestEmail(item.customerEmail)}
                                                            onClick={() => { if (reviewedPaymentUrl) void sendCustomerEmail(item, 'payment_instructions', { ...activePaymentDraft, url: reviewedPaymentUrl, amount: paymentQuote.total }); }}
                                                            className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-800 disabled:opacity-50 dark:text-emerald-100">
                                                            {emailActionLoadingId ? 'Procesando...' : item.kind === 'shuttle' ? 'Enviar revisión por correo' : 'Enviar enlace de pago'}
                                                        </button>
                                                        {item.kind === 'shuttle' ? <button type="button" disabled={!reviewedPaymentUrl || !activePaymentDraft.reviewed || Boolean(emailActionLoadingId) || authLoading || isTestEmail(item.customerEmail)}
                                                            onClick={() => { if (reviewedPaymentUrl) void preparePaymentReview(item, 'issue', { ...activePaymentDraft, url: reviewedPaymentUrl, amount: paymentQuote.total }); }}
                                                            className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm font-medium text-cyan-800 disabled:opacity-50 dark:text-cyan-100">Crear enlace privado sin correo</button> : null}
                                                        <button type="button" onClick={() => setPaymentDraft(null)} disabled={Boolean(emailActionLoadingId)} className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground">Cerrar</button>
                                                    </div>
                                                </div>
                                            ) : null}
                                            {item.kind === 'shuttle' && normalizedStatus === 'processing' && item.paymentStatus === 'payment_requested' ? (
                                                <div className="mt-3 space-y-2 rounded-xl border border-cyan-400/25 bg-cyan-500/5 p-3">
                                                    <p className="text-sm font-semibold">Revisión privada de reserva</p>
                                                    <p className="text-xs text-muted-foreground">Enlace personal con vigencia limitada para compartir por WhatsApp o correo.</p>
                                                    {activeReviewLink ? <div className="space-y-2">
                                                        <input readOnly value={activeReviewLink} onFocus={event => event.target.select()} aria-label="Enlace privado de revisión"
                                                            className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground" />
                                                        <div className="flex flex-wrap gap-2">
                                                            <button type="button" onClick={() => void copyReviewLink(activeReviewLink)} className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm font-semibold">Copiar enlace</button>
                                                            <a href={activeReviewLink} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-border px-3 py-2 text-sm">Abrir revisión</a>
                                                        </div>
                                                    </div> : <button type="button" disabled={Boolean(emailActionLoadingId) || authLoading} onClick={() => void preparePaymentReview(item, 'recover')}
                                                        className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm font-semibold disabled:opacity-50">Recuperar enlace privado</button>}
                                                </div>
                                            ) : null}
                                        </div>

                                        <div className="rounded-2xl border border-emerald-400/10 bg-emerald-500/[0.04] p-3">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Pago</p>
                                                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${getPaymentStatusClasses(item.paymentStatus)}`}>
                                                    {getPaymentStatusLabel(item.paymentStatus)}
                                                </span>
                                            </div>
                                            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                                                <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                    <p className="text-muted-foreground">Monto</p>
                                                    <p className="mt-1 font-medium text-foreground">
                                                        {formatMoney(item.paymentAmount ?? item.totalPrice) ?? 'Por confirmar'}
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                    <p className="text-muted-foreground">Método</p>
                                                    <p className="mt-1 font-medium text-foreground">{getPaymentMethodLabel(item.paymentMethod)}</p>
                                                </div>
                                            </div>
                                            {item.paymentConfirmedAt ? (
                                                <p className="mt-2 text-[11px] text-muted-foreground">
                                                    Confirmado: {formatTimestamp(item.paymentConfirmedAt)}
                                                </p>
                                            ) : null}
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {item.paymentStatus !== 'paid' && item.paymentStatus !== 'proof_received' && (!isLocalExperience || item.paymentStatus === 'payment_requested') ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => updatePaymentStatus(item, 'proof_received')}
                                                        disabled={Boolean(paymentActionLoadingId) || authLoading}
                                                        className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-3 py-2 text-left text-sm leading-snug text-violet-800 transition hover:border-violet-400/40 disabled:opacity-50 dark:text-violet-100"
                                                    >
                                                        {paymentActionLoadingId === `${item.kind}-${item.id}-proof_received` ? 'Guardando...' : 'Comprobante recibido'}
                                                    </button>
                                                ) : null}
                                                {item.paymentStatus !== 'paid' && (!isLocalExperience || ['payment_requested', 'proof_received'].includes(item.paymentStatus)) ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => { if (!isLocalExperience || window.confirm('¿Verificaste en Recurrente el pago de esta reserva por el importe exacto?')) void updatePaymentStatus(item, 'paid', isLocalExperience ? 'card' : undefined); }}
                                                        disabled={Boolean(paymentActionLoadingId) || authLoading}
                                                        className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-left text-sm leading-snug text-emerald-800 transition hover:border-emerald-400/40 disabled:opacity-50 dark:text-emerald-100"
                                                    >
                                                        {paymentActionLoadingId === `${item.kind}-${item.id}-paid` ? 'Guardando...' : 'Marcar pagado'}
                                                    </button>
                                                ) : null}
                                            </div>
                                        </div>

                                        <div className="rounded-2xl border border-cyan-400/10 bg-cyan-500/[0.04] p-3">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Proveedor</p>
                                                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${getProviderStatusClasses(item)}`}>
                                                    {getProviderStatusLabel(item)}
                                                </span>
                                            </div>
                                            <div className="mt-2 min-w-0">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {item.provider?.name || 'Sin proveedor asignado'}
                                                </p>
                                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                                    {item.provider?.email || 'Falta el correo del proveedor'}
                                                </p>
                                                {providerNotification ? (
                                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                                        Último envío: {getNotificationTemplateLabel(providerNotification.template)} · {providerNotification.recipient_email}
                                                    </p>
                                                ) : null}
                                            </div>
                                            {isInternalProviderEmail(item.provider?.email) ? (
                                                <p className="mt-2 text-xs text-amber-700 dark:text-amber-200">Este destinatario es de operaciones internas, no confirma que la agencia externa haya recibido la reserva. Contacta directamente a la agencia.</p>
                                            ) : null}
                                            <button
                                                type="button"
                                                onClick={() => sendProviderEmail(item, 'provider_confirmation')}
                                                disabled={!canSendProviderConfirmation || Boolean(emailActionLoadingId) || authLoading}
                                                className="mt-3 w-full rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-2 text-left text-sm text-cyan-800 transition hover:border-cyan-400/40 disabled:cursor-not-allowed disabled:opacity-50 dark:text-cyan-100"
                                            >
                                                {emailActionLoadingId === providerEmailKey
                                                    ? 'Enviando...'
                                                    : canSendProviderConfirmation
                                                        ? 'Reenviar confirmación al proveedor'
                                                        : isInternalProviderEmail(item.provider?.email)
                                                            ? 'Seguimiento manual con agencia'
                                                            : normalizedStatus === 'confirmed' || normalizedStatus === 'completed'
                                                                ? 'Falta el correo del proveedor'
                                                                : 'Se avisará al proveedor al confirmar'}
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2 text-xs">
                                            <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                <p className="text-muted-foreground">Intentos de correo</p>
                                                <p className="mt-1 font-medium text-foreground">{item.emailAttempts}</p>
                                            </div>
                                            <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                <p className="text-muted-foreground">Tipo</p>
                                                <p className={`mt-1 inline-flex rounded-full border px-2 py-0.5 font-medium ${kindTheme.chip}`}>
                                                    {getKindLabel(item.kind)}
                                                </p>
                                            </div>
                                        </div>

                                        {item.emailLastError ? (
                                            <p className="text-xs text-rose-400">{item.emailLastError}</p>
                                        ) : null}
                                    </aside>
                                </div>

                                {isExpanded ? (
                                    <div className="space-y-4 border-t border-border p-4 pt-4 sm:p-5 sm:pt-4 dark:border-white/10">
                                        <div className="min-w-0 space-y-4">
                                                <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
                                                    <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Siguiente paso</p>
                                                        <p className="mt-1 text-sm text-muted-foreground">{getChecklist(normalizedStatus)}</p>
                                                    </div>
                                                    <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Registro del caso</p>
                                                        <div className="mt-2">{renderQualityBadge(normalizedStatus, item.adminNotes)}</div>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                                                    <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                        Creada: {formatTimestamp(item.createdAt)}
                                                    </span>
                                                    {normalizedStatus === 'confirmed' ? (
                                                        <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                            Confirmado: {item.confirmedAt ? formatTimestamp(item.confirmedAt) : 'Pendiente'}
                                                        </span>
                                                    ) : null}
                                                    {normalizedStatus === 'cancelled' ? (
                                                        <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                            Cancelado: {item.cancelledAt ? formatTimestamp(item.cancelledAt) : 'Pendiente'}
                                                        </span>
                                                    ) : null}
                                                    {normalizedStatus === 'completed' ? (
                                                        <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                            Servicio cerrado: {item.confirmedAt ? formatTimestamp(item.confirmedAt) : 'Sin registro'}
                                                        </span>
                                                    ) : null}
                                                </div>

                                                {(normalizedStatus === 'confirmed' ||
                                                    normalizedStatus === 'cancelled' ||
                                                    normalizedStatus === 'completed') ? (
                                                    <div className="rounded-xl border border-border bg-background p-3 dark:border-white/10 dark:bg-background/40">
                                                        <div className="flex items-center justify-between gap-3">
                                                            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Nota interna</p>
                                                            {item.adminNotes && item.adminNotes.length > 110 ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => toggleNote(item)}
                                                                    className="text-xs text-cyan-700 transition hover:text-cyan-600 dark:text-cyan-300 dark:hover:text-cyan-200"
                                                                >
                                                                    {expandedNotes[itemKey] ? 'Ver menos' : 'Ver mas'}
                                                                </button>
                                                            ) : null}
                                                        </div>
                                                        <p className="mt-2 text-sm text-muted-foreground">
                                                            {item.adminNotes
                                                                ? (expandedNotes[itemKey] ? getReadableAdminNote(item.adminNotes) || 'Sin nota interna registrada.' : getNotePreview(item.adminNotes))
                                                                : 'Sin nota interna relevante.'}
                                                        </p>
                                                    </div>
                                                ) : null}
                                        </div>

                                        <section className="rounded-2xl border border-border bg-background p-3.5 dark:border-white/10 dark:bg-background/40">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Notificaciones</p>
                                                <span className="text-[11px] text-muted-foreground">
                                                    {notifications.length} registro{notifications.length === 1 ? '' : 's'}
                                                </span>
                                            </div>
                                            <div className="mt-3 grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
                                                {notifications.length > 0 ? notifications.slice(0, 6).map((notification) => (
                                                    <div
                                                        key={notification.id}
                                                        className="rounded-xl border border-border bg-card px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
                                                    >
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className={`rounded-full border px-2 py-0.5 ${getNotificationStatusClasses(notification.delivery_status)}`}>
                                                                {notification.delivery_status === 'sent' ? 'Enviado' : 'Falló'}
                                                            </span>
                                                            <span className="rounded-full border border-border bg-background/70 px-2 py-0.5 text-muted-foreground dark:border-white/10 dark:bg-black/10">
                                                                {getNotificationRecipientLabel(notification.recipient_type)}
                                                            </span>
                                                            <span className="text-foreground/90">{getNotificationTemplateLabel(notification.template)}</span>
                                                        </div>
                                                        <p className="mt-1 break-all text-muted-foreground">{notification.recipient_email}</p>
                                                    </div>
                                                )) : (
                                                    <span className="text-sm text-muted-foreground">Aún no hay trazabilidad registrada.</span>
                                                )}
                                            </div>
                                        </section>

                                        <section className="rounded-2xl border border-fuchsia-400/10 bg-fuchsia-500/[0.035] p-3.5">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Correos programados</p>
                                                <span className="text-[11px] text-muted-foreground">
                                                    {notificationJobs.length} correo{notificationJobs.length === 1 ? '' : 's'}
                                                </span>
                                            </div>
                                            <div className="mt-3 grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
                                                {notificationJobs.length > 0 ? notificationJobs.slice(0, 6).map((job) => (
                                                    <div
                                                        key={job.id}
                                                        className="rounded-xl border border-border bg-card px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
                                                    >
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className={`rounded-full border px-2 py-0.5 ${getNotificationJobStatusClasses(job.status)}`}>
                                                                {getNotificationJobStatusLabel(job.status)}
                                                            </span>
                                                            <span className="rounded-full border border-border bg-background/70 px-2 py-0.5 text-muted-foreground dark:border-white/10 dark:bg-black/10">
                                                                {getNotificationRecipientLabel(job.recipient_type)}
                                                            </span>
                                                            <span className="text-foreground/90">{getNotificationTemplateLabel(job.template)}</span>
                                                        </div>
                                                        <p className="mt-1 break-all text-muted-foreground">{job.recipient_email}</p>
                                                        <p className="mt-1 text-[11px] text-muted-foreground">
                                                            Intentos {job.attempts}/{job.max_attempts} · próximo {formatTimestamp(job.scheduled_at)}
                                                        </p>
                                                        {job.last_error ? (
                                                            <p className="mt-1 text-[11px] text-rose-700 dark:text-rose-300">{job.last_error}</p>
                                                        ) : null}
                                                    </div>
                                                )) : (
                                                    <span className="text-sm text-muted-foreground">Aún no hay correos programados registrados.</span>
                                                )}
                                            </div>
                                        </section>
                                    </div>
                                ) : null}
                            </div>
                        </article>
                    );
                })}

                {!loading && filteredItems.length === 0 ? (
                    <div className="rounded-2xl border p-8 text-center text-muted-foreground">
                        Sin reservas para mostrar.
                    </div>
                ) : null}
            </div>

            <TransitionModal
                isOpen={modal.isOpen}
                onClose={() => setModal(prev => ({ ...prev, isOpen: false }))}
                onConfirm={(note) => {
                    if (modal.item && modal.nextStatus) {
                        executeStatusUpdate(modal.item, modal.nextStatus, note);
                    }
                }}
                title={modal.title}
                description={modal.description}
                confirmLabel={modal.confirmLabel}
                status={modal.modalStatus}
                showNoteInput={modal.showNoteInput}
                initialNote={modal.initialNote}
                isLoading={!!actionLoadingId}
                noteRequired={modal.noteRequired}
                noteMinLength={modal.noteMinLength}
                noteHelper={modal.noteHelper}
            />
        </div>
    );
}
 + commercial.paidUSD.toFixed(2)],
                            ['Comisiones por liquidar', String(commercial.pendingCommission)],
                        ].map(([label, value]) => (
                            <div key={label} className="rounded-xl border border-border bg-background p-3">
                                <p className="text-xs text-muted-foreground">{label}</p>
                                <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{value}</p>
                            </div>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">Importes de las reservas filtradas, no beneficios. Se excluyen pruebas identificables por nombre o dominio de correo.</p>
                    <label className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                        <input type="checkbox" checked={showTests} onChange={(event) => setShowTests(event.target.checked)} />
                        Mostrar reservas de prueba identificables
                    </label>
                    <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_160px_160px_170px_170px_auto] lg:items-end">
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Buscar</span>
                            <input
                                type="search"
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                placeholder="Cliente, correo, servicio o ID"
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner placeholder:text-muted-foreground"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Estado</span>
                            <select
                                value={statusFilter}
                                onChange={(event) => setStatusFilter(event.target.value as 'all' | RequestStatus)}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            >
                                <option value="all">Todos</option>
                                <option value="pending">Nuevas</option>
                                <option value="processing">En gestión</option>
                                <option value="confirmed">Confirmadas</option>
                                <option value="completed">Completadas</option>
                                <option value="cancelled">Canceladas</option>
                            </select>
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Tipo</span>
                            <select
                                value={kindFilter}
                                onChange={(event) => setKindFilter(event.target.value as 'all' | InternalRequestItem['kind'])}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            >
                                <option value="all">Todos</option>
                                <option value="tour">Tours</option>
                                <option value="guide">Guías</option>
                                <option value="shuttle">Shuttles</option>
                            </select>
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Desde</span>
                            <input
                                type="date"
                                value={dateFrom}
                                onChange={(event) => setDateFrom(event.target.value)}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Hasta</span>
                            <input
                                type="date"
                                value={dateTo}
                                onChange={(event) => setDateTo(event.target.value)}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            />
                        </label>
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                setStatusFilter('all');
                                setKindFilter('all');
                                setDateFrom('');
                                setDateTo('');
                            }}
                            className="rounded-xl border border-border bg-background/70 px-3 py-2 text-sm text-muted-foreground transition hover:border-cyan-400/30 hover:text-cyan-700 dark:hover:text-cyan-100"
                        >
                            Limpiar
                        </button>
                    </div>
                </div>

                <div className="grid gap-2 px-4 py-3 sm:px-5 sm:grid-cols-2 xl:grid-cols-5">
                    <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-amber-700 dark:text-amber-200/80">Nuevas</p>
                            <p className="text-xl font-semibold text-foreground">{queueSummary.pending}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-amber-700/80 dark:text-amber-100/70">Pendientes por iniciar</p>
                    </div>
                    <div className="rounded-xl border border-sky-400/20 bg-sky-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-sky-700 dark:text-sky-200/80">En gestión</p>
                            <p className="text-xl font-semibold text-foreground">{queueSummary.processing}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-sky-700/80 dark:text-sky-100/70">{operations.processingStale} con más de {PROCESSING_STALE_HOURS}h</p>
                    </div>
                    <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-emerald-700 dark:text-emerald-200/80">Confirmadas</p>
                            <p className="text-xl font-semibold text-foreground">{queueSummary.confirmed}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-emerald-700/80 dark:text-emerald-100/70">{operations.pendingToday} nuevas hoy</p>
                    </div>
                    <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-rose-700 dark:text-rose-200/85">Urgentes</p>
                            <p className="text-xl font-semibold text-foreground">{operations.confirmedOverdue}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-rose-700/80 dark:text-rose-100/70">Confirmadas vencidas</p>
                    </div>
                    <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-rose-700 dark:text-rose-200/85">Correos</p>
                            <p className="text-xl font-semibold text-foreground">{summary.emailFailed}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-rose-700/80 dark:text-rose-100/70">Fallidos</p>
                    </div>
                </div>
                <div className="px-4 pb-4 sm:px-5">
                    <div className="rounded-2xl border border-fuchsia-400/12 bg-fuchsia-500/[0.035] p-3.5">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                                <p className="text-[11px] uppercase tracking-[0.16em] text-fuchsia-700/75 dark:text-fuchsia-200/75">Notificaciones</p>
                                <h3 className="mt-0.5 text-sm font-semibold text-foreground">Correos de seguimiento</h3>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Último intento: {summary.lastNotificationProcessedAt ? formatTimestamp(summary.lastNotificationProcessedAt) : 'Sin envíos registrados'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={processNotificationJobs}
                                disabled={!canFetch || notificationJobsLoading || authLoading}
                                className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/15 px-4 py-2 text-sm font-medium text-fuchsia-800 transition hover:border-fuchsia-300/50 hover:bg-fuchsia-500/20 disabled:opacity-50 dark:text-fuchsia-100"
                            >
                                {notificationJobsLoading
                                    ? 'Procesando...'
                                    : summary.notificationJobsFailed > 0
                                        ? 'Reintentar correos fallidos'
                                        : 'Enviar correos pendientes'}
                            </button>
                        </div>

                        <div className="mt-3 grid gap-2 sm:grid-cols-4">
                            <div className="rounded-xl border border-border bg-background/70 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Total</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsTotal}</p>
                            </div>
                            <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-amber-700 dark:text-amber-200/80">Pendientes</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsPending}</p>
                            </div>
                            <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-emerald-700 dark:text-emerald-200/80">Enviadas</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsSent}</p>
                            </div>
                            <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-rose-700 dark:text-rose-200/85">Fallidas</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsFailed}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <div className="space-y-4">
                {filteredItems.map((item) => {
                    const normalizedStatus = normalizeStatus(item.status);
                    const itemKey = `${item.kind}-${item.id}`;
                    const isExpanded = Boolean(expandedCards[itemKey]);
                    const notifications = item.notifications ?? [];
                    const notificationJobs = item.notificationJobs ?? [];
                    const serviceWindowBadge = getServiceWindowBadge(item, normalizedStatus);
                    const priceLabel = formatMoney(item.totalPrice);
                    const timingLabel = getTimingLabel(item);
                    const showTiming = shouldShowTiming(item);
                    const locationSummary = summarizeLocationLabel(item.locationLabel, item.kind);
                    const primaryActions = getActions(normalizedStatus);
                    const manualEmailActions = getEmailActions(item, normalizedStatus);
                    const paymentQuote = getRecurrenteQuote(item.totalPrice);
                    const isLocalExperience = item.kind === 'tour' && Boolean(findLocalExperience(item.serviceSlug ?? undefined));
                    const quoteDraft = quoteDrafts[item.id] ?? { amount: '', reviewed: false };
                    const activePaymentDraft = paymentDraft?.key === itemKey ? paymentDraft : null;
                    const activeReviewLink = reviewLinks[itemKey];
                    const reviewedPaymentUrl = normalizeRecurrentePaymentUrl(activePaymentDraft?.url);
                    const providerNotification = getLatestProviderNotification(item);
                    const providerEmailKey = `${item.kind}-${item.id}-provider_confirmation`;
                    const kindTheme = getKindTheme(item.kind);
                    const statusTheme = getStatusTheme(normalizedStatus);
                    const criticalAlerts = getCriticalAlerts(item, normalizedStatus);
                    const hasCriticalAlerts = criticalAlerts.length > 0;
                    const canSendProviderConfirmation =
                        Boolean(item.provider?.email) &&
                        !isInternalProviderEmail(item.provider?.email) &&
                        item.provider?.isActive !== false &&
                        (normalizedStatus === 'confirmed' || normalizedStatus === 'completed');

                    return (
                        <article key={itemKey} className="overflow-hidden rounded-xl border border-border bg-card">
                            <button type="button" onClick={() => toggleCard(item)} aria-expanded={isExpanded}
                                className="grid w-full gap-3 p-4 text-left transition hover:bg-muted/40 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-foreground">{item.customerName}</p>
                                    <p className="mt-1 text-xs text-muted-foreground">{item.serviceName}</p>
                                    <p className="mt-1 text-xs text-muted-foreground">{formatServiceDate(item.date)} · {getPartySizeLabel(item.kind, item.partySize)}</p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className={`rounded-md border px-2 py-1 text-xs ${getStatusBadgeClasses(normalizedStatus)}`}>{getStatusLabel(normalizedStatus)}</span>
                                    <span className={`rounded-md border px-2 py-1 text-xs ${getPaymentStatusClasses(item.paymentStatus)}`}>{getPaymentStatusLabel(item.paymentStatus)}</span>
                                    {hasCriticalAlerts ? <span className="text-xs font-medium text-rose-600 dark:text-rose-300">Revisar incidencia</span> : null}
                                    {isLikelyTest(item) ? <span className="text-xs text-muted-foreground">Prueba</span> : null}
                                </div>
                                <div className="flex items-center justify-between gap-4 sm:justify-end">
                                    <span className="text-sm font-semibold tabular-nums">{priceLabel ?? 'Sin precio'}</span>
                                    <span className="text-xs text-muted-foreground">{isExpanded ? 'Cerrar' : 'Abrir'} →</span>
                                </div>
                            </button>
                            <div className={isExpanded ? "flex flex-col gap-4 border-t border-border" : "hidden"}>
                                <div className="grid gap-5 p-4 pl-5 sm:p-5 sm:pl-6 xl:grid-cols-[minmax(0,1fr)_390px] xl:items-start">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${kindTheme.badge}`}>
                                                {getKindLabel(item.kind)}
                                            </span>
                                            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${getStatusBadgeClasses(normalizedStatus)}`}>
                                                {getStatusLabel(normalizedStatus)}
                                            </span>
                                            {serviceWindowBadge ? (
                                                <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${serviceWindowBadge.className}`}>
                                                    {serviceWindowBadge.label}
                                                </span>
                                            ) : null}
                                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${getEmailStatusClasses(item.emailStatus)}`}>
                                                {getEmailStatusLabel(item.emailStatus)}
                                            </span>
                                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${getPaymentStatusClasses(item.paymentStatus)}`}>
                                                {getPaymentStatusLabel(item.paymentStatus)}
                                            </span>
                                        </div>

                                        <div className="mt-3">
                                            <h2 className="text-xl font-semibold leading-tight text-foreground">
                                                {item.serviceName}
                                            </h2>
                                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                                <span className="rounded-full border border-border bg-background/70 px-2 py-1">
                                                    ID #{item.id.slice(0, 8)}
                                                </span>
                                                <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                    Viaje: {formatServiceDate(item.date)}
                                                </span>
                                                <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                    Solicitud: {formatTimestamp(item.createdAt)}
                                                </span>
                                                {item.partySize ? (
                                                    <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                        {getPartySizeLabel(item.kind, item.partySize)}
                                                    </span>
                                                ) : null}
                                                {showTiming ? (
                                                    <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                        {timingLabel}
                                                    </span>
                                                ) : null}
                                                {priceLabel ? (
                                                    <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-200">
                                                        {priceLabel}
                                                    </span>
                                                ) : null}
                                            </div>
                                        </div>

                                        {hasCriticalAlerts ? (
                                            <div className="mt-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-rose-800 dark:text-rose-100">
                                                <p className="text-[11px] font-semibold uppercase tracking-[0.14em]">Atención requerida</p>
                                                <div className="mt-1 flex flex-wrap gap-1.5">
                                                    {criticalAlerts.map((alert) => (
                                                        <span
                                                            key={alert}
                                                            className="rounded-full border border-rose-400/25 bg-background/60 px-2 py-0.5 text-[11px] dark:bg-rose-950/25"
                                                        >
                                                            {alert}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : null}

                                        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                            <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Cliente</p>
                                                <p className="mt-1 text-sm font-medium">{item.customerName}</p>
                                            </div>
                                            <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Contacto</p>
                                                <p className="mt-1 truncate text-sm text-muted-foreground">{item.customerEmail}</p>
                                                {item.customerWhatsapp ? (
                                                    <p className="mt-0.5 text-xs text-cyan-700 dark:text-cyan-200">{item.customerWhatsapp}</p>
                                                ) : null}
                                            </div>
                                            {locationSummary ? (
                                                <div className="rounded-xl border border-border bg-background px-3 py-2.5 sm:col-span-2 dark:border-white/10 dark:bg-background/40">
                                                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                                                        {item.kind === 'shuttle' ? 'Recogida' : 'Encuentro'}
                                                    </p>
                                                    <p className="mt-1 text-sm text-foreground/90">{locationSummary}</p>
                                                </div>
                                            ) : null}
                                        </div>
                                    </div>

                                    <aside className="space-y-3 rounded-xl border border-border bg-background p-3.5">
                                        <div className={`rounded-2xl border px-3 py-2.5 ${statusTheme.focus}`}>
                                            <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]">
                                                <span className={`h-2 w-2 rounded-full ${statusTheme.dot}`} aria-hidden="true" />
                                                Foco operativo
                                            </p>
                                            <p className="mt-1 text-sm font-medium">{statusTheme.label}</p>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {primaryActions.map((action) => {
                                                const actionKey = `${item.kind}-${item.id}-${action.to}`;
                                                return (
                                                    <button
                                                        key={actionKey}
                                                        type="button"
                                                        onClick={() => updateStatus(item, action.to)}
                                                        disabled={Boolean(actionLoadingId) || authLoading || (action.to === 'confirmed' && item.kind === 'shuttle' && item.paymentStatus !== 'paid')}
                                                        title={action.to === 'confirmed' && item.kind === 'shuttle' && item.paymentStatus !== 'paid' ? 'Verifica y registra el pago antes de confirmar.' : undefined}
                                                        className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition disabled:opacity-50 ${getActionButtonClasses(normalizedStatus, action.to)}`}
                                                    >
                                                        {actionLoadingId === actionKey ? 'Procesando...' : action.label}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {item.kind === 'shuttle' && normalizedStatus === 'processing' && item.paymentStatus !== 'paid' ? (
                                            <p className="text-xs text-amber-700 dark:text-amber-200">Verifica y registra el pago antes de confirmar el shuttle.</p>
                                        ) : null}
                                        <button
                                            type="button"
                                            onClick={() => toggleCard(item)}
                                            className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-left text-sm text-muted-foreground transition hover:border-cyan-400/30 hover:text-cyan-700 dark:border-white/10 dark:bg-white/5 dark:hover:text-cyan-100"
                                        >
                                            {isExpanded ? 'Ocultar detalle' : 'Ver detalle'}
                                        </button>

                                        <div className="rounded-2xl border border-border bg-card p-3 dark:border-white/10 dark:bg-white/[0.03]">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Correos al usuario</p>
                                                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${getEmailStatusClasses(item.emailStatus)}`}>
                                                    {getEmailStatusLabel(item.emailStatus)}
                                                </span>
                                            </div>
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {manualEmailActions.map((action) => {
                                                    const emailKey = `${item.kind}-${item.id}-${action.template}`;
                                                    const hasTestEmail = isTestEmail(item.customerEmail);
                                                    return (
                                                        <button
                                                            key={emailKey}
                                                            type="button"
                                                            onClick={() => action.template === 'payment_instructions'
                                                                ? setPaymentDraft({ key: itemKey, url: '', reviewed: false })
                                                                : sendCustomerEmail(item, action.template)}
                                                            disabled={Boolean(emailActionLoadingId) || authLoading || hasTestEmail || (action.template === 'payment_instructions' && !paymentQuote)}
                                                            title={hasTestEmail ? 'Esta reserva usa un correo de prueba. Usa un correo real para enviar.' : undefined}
                                                            className="min-w-[118px] rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-left text-sm leading-snug text-emerald-800 transition hover:border-emerald-400/40 disabled:opacity-50 dark:text-emerald-100"
                                                        >
                                                            {emailActionLoadingId === emailKey ? 'Enviando...' : action.label}
                                                        </button>
                                                    );
                                                })}
                                                {manualEmailActions.length === 0 ? (
                                                    <span className="text-sm text-muted-foreground">No hay correos sugeridos en este paso.</span>
                                                ) : null}
                                                {isTestEmail(item.customerEmail) ? (
                                                    <span className="text-sm text-amber-700 dark:text-amber-200">
                                                        Correo de prueba: usa un correo real para enviar.
                                                    </span>
                                                ) : null}
                                            </div>
                                            {normalizedStatus === 'processing' && canRequestRecurrentePayment(item.paymentStatus) && !paymentQuote ? (
                                                item.kind === 'tour' ? <div className="mt-3 space-y-3 rounded-xl border border-border bg-background p-3">
                                                    <label className="block text-sm font-medium">Total del servicio (GTQ, antes del 12% de tarjeta)
                                                        <input type="number" min="5" step="0.01" inputMode="decimal" value={quoteDraft.amount} onChange={event => setQuoteDrafts(previous => ({ ...previous, [item.id]: { amount: event.target.value, reviewed: false } }))} className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm" />
                                                    </label>
                                                    <label className="flex gap-2 text-sm"><input type="checkbox" checked={quoteDraft.reviewed} onChange={event => setQuoteDrafts(previous => ({ ...previous, [item.id]: { ...quoteDraft, reviewed: event.target.checked } }))} /> Confirmé disponibilidad y tarifa para este grupo.</label>
                                                    <button type="button" onClick={() => void saveTourQuote(item)} disabled={Boolean(quoteSaving) || !quoteDraft.reviewed || !Number.isFinite(Number(quoteDraft.amount)) || Number(quoteDraft.amount) < 5} className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm font-medium disabled:opacity-50">{quoteSaving === item.id ? 'Guardando…' : 'Guardar cotización'}</button>
                                                </div> : <p className="mt-2 text-xs text-amber-700 dark:text-amber-200">Define primero un precio exacto para esta reserva.</p>
                                            ) : null}
                                            {activePaymentDraft && paymentQuote && normalizedStatus === 'processing' && canRequestRecurrentePayment(item.paymentStatus) ? (
                                                <div className="mt-3 space-y-3 rounded-xl border border-emerald-400/25 bg-background p-3">
                                                    <div>
                                                        <p className="text-sm font-semibold text-foreground">Cobro mediante Recurrente</p>
                                                        <p className="mt-1 break-all text-xs text-muted-foreground">Destinatario: {item.customerEmail}</p>
                                                    </div>
                                                    <dl className="space-y-1 text-sm">
                                                        <div className="flex justify-between gap-2"><dt>Servicio</dt><dd>{formatMoney(paymentQuote.base)}</dd></div>
                                                        <div className="flex justify-between gap-2"><dt>Recargo ({RECURRENTE_CARD_FEE_PERCENT}%)</dt><dd>{formatMoney(paymentQuote.fee)}</dd></div>
                                                        <div className="flex justify-between gap-2 border-t border-border pt-2 font-semibold"><dt>Total a cobrar</dt><dd>{formatMoney(paymentQuote.total)} GTQ</dd></div>
                                                    </dl>
                                                    <a href="https://app.recurrente.com" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-cyan-700 underline dark:text-cyan-200">Crear enlace en Recurrente</a>
                                                    <label className="block text-xs text-muted-foreground">
                                                        Enlace de pago de esta reserva
                                                        <input type="url" value={activePaymentDraft.url}
                                                            onChange={(event) => setPaymentDraft({ ...activePaymentDraft, url: event.target.value, reviewed: false })}
                                                            placeholder="https://app.recurrente.com/s/..."
                                                            className="mt-1 w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
                                                            disabled={Boolean(emailActionLoadingId)} />
                                                    </label>
                                                    {activePaymentDraft.url && !reviewedPaymentUrl ? <p className="text-xs text-rose-600 dark:text-rose-200">Usa un enlace real de Nómada Fantasma o GuateRaw Travel, sin parámetros y no de prueba.</p> : null}
                                                    {reviewedPaymentUrl ? <a href={reviewedPaymentUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-cyan-700 underline dark:text-cyan-200">Verificar enlace y monto en Recurrente</a> : null}
                                                    {item.kind === 'shuttle' ? (
                                                        <div className="grid gap-2 sm:grid-cols-2">
                                                            <label className="text-xs text-muted-foreground">Hora de recogida confirmada (opcional)
                                                                <input type="time" value={activePaymentDraft.pickupTime ?? ''} onChange={event => setPaymentDraft({ ...activePaymentDraft, pickupTime: event.target.value, reviewed: false })}
                                                                    className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" />
                                                            </label>
                                                            <label className="text-xs text-muted-foreground">Conexión confirmada (opcional)
                                                                <input value={activePaymentDraft.connection ?? ''} maxLength={160} placeholder="Ej. Antigua · 15:00" onChange={event => setPaymentDraft({ ...activePaymentDraft, connection: event.target.value, reviewed: false })}
                                                                    className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" />
                                                            </label>
                                                            <label className="text-xs text-muted-foreground sm:col-span-2">Destino final (opcional)
                                                                <input value={activePaymentDraft.dropoff ?? ''} maxLength={160} onChange={event => setPaymentDraft({ ...activePaymentDraft, dropoff: event.target.value, reviewed: false })}
                                                                    className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" />
                                                            </label>
                                                        </div>
                                                    ) : null}
                                                    <label className="flex items-start gap-2 text-xs text-foreground">
                                                        <input type="checkbox" className="mt-0.5" checked={activePaymentDraft.reviewed}
                                                            disabled={!reviewedPaymentUrl || Boolean(emailActionLoadingId)}
                                                            onChange={(event) => setPaymentDraft({ ...activePaymentDraft, reviewed: event.target.checked })} />
                                                        Confirmé disponibilidad, destinatario, comercio y que el enlace cobra exactamente {formatMoney(paymentQuote.total)} GTQ una sola vez.
                                                    </label>
                                                    <div className="flex flex-wrap gap-2">
                                                        <button type="button" disabled={!reviewedPaymentUrl || !activePaymentDraft.reviewed || Boolean(emailActionLoadingId) || authLoading || isTestEmail(item.customerEmail)}
                                                            onClick={() => { if (reviewedPaymentUrl) void sendCustomerEmail(item, 'payment_instructions', { ...activePaymentDraft, url: reviewedPaymentUrl, amount: paymentQuote.total }); }}
                                                            className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-800 disabled:opacity-50 dark:text-emerald-100">
                                                            {emailActionLoadingId ? 'Procesando...' : item.kind === 'shuttle' ? 'Enviar revisión por correo' : 'Enviar enlace de pago'}
                                                        </button>
                                                        {item.kind === 'shuttle' ? <button type="button" disabled={!reviewedPaymentUrl || !activePaymentDraft.reviewed || Boolean(emailActionLoadingId) || authLoading || isTestEmail(item.customerEmail)}
                                                            onClick={() => { if (reviewedPaymentUrl) void preparePaymentReview(item, 'issue', { ...activePaymentDraft, url: reviewedPaymentUrl, amount: paymentQuote.total }); }}
                                                            className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm font-medium text-cyan-800 disabled:opacity-50 dark:text-cyan-100">Crear enlace privado sin correo</button> : null}
                                                        <button type="button" onClick={() => setPaymentDraft(null)} disabled={Boolean(emailActionLoadingId)} className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground">Cerrar</button>
                                                    </div>
                                                </div>
                                            ) : null}
                                            {item.kind === 'shuttle' && normalizedStatus === 'processing' && item.paymentStatus === 'payment_requested' ? (
                                                <div className="mt-3 space-y-2 rounded-xl border border-cyan-400/25 bg-cyan-500/5 p-3">
                                                    <p className="text-sm font-semibold">Revisión privada de reserva</p>
                                                    <p className="text-xs text-muted-foreground">Enlace personal con vigencia limitada para compartir por WhatsApp o correo.</p>
                                                    {activeReviewLink ? <div className="space-y-2">
                                                        <input readOnly value={activeReviewLink} onFocus={event => event.target.select()} aria-label="Enlace privado de revisión"
                                                            className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground" />
                                                        <div className="flex flex-wrap gap-2">
                                                            <button type="button" onClick={() => void copyReviewLink(activeReviewLink)} className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm font-semibold">Copiar enlace</button>
                                                            <a href={activeReviewLink} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-border px-3 py-2 text-sm">Abrir revisión</a>
                                                        </div>
                                                    </div> : <button type="button" disabled={Boolean(emailActionLoadingId) || authLoading} onClick={() => void preparePaymentReview(item, 'recover')}
                                                        className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm font-semibold disabled:opacity-50">Recuperar enlace privado</button>}
                                                </div>
                                            ) : null}
                                        </div>

                                        <div className="rounded-2xl border border-emerald-400/10 bg-emerald-500/[0.04] p-3">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Pago</p>
                                                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${getPaymentStatusClasses(item.paymentStatus)}`}>
                                                    {getPaymentStatusLabel(item.paymentStatus)}
                                                </span>
                                            </div>
                                            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                                                <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                    <p className="text-muted-foreground">Monto</p>
                                                    <p className="mt-1 font-medium text-foreground">
                                                        {formatMoney(item.paymentAmount ?? item.totalPrice) ?? 'Por confirmar'}
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                    <p className="text-muted-foreground">Método</p>
                                                    <p className="mt-1 font-medium text-foreground">{getPaymentMethodLabel(item.paymentMethod)}</p>
                                                </div>
                                            </div>
                                            {item.paymentConfirmedAt ? (
                                                <p className="mt-2 text-[11px] text-muted-foreground">
                                                    Confirmado: {formatTimestamp(item.paymentConfirmedAt)}
                                                </p>
                                            ) : null}
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {item.paymentStatus !== 'paid' && item.paymentStatus !== 'proof_received' && (!isLocalExperience || item.paymentStatus === 'payment_requested') ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => updatePaymentStatus(item, 'proof_received')}
                                                        disabled={Boolean(paymentActionLoadingId) || authLoading}
                                                        className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-3 py-2 text-left text-sm leading-snug text-violet-800 transition hover:border-violet-400/40 disabled:opacity-50 dark:text-violet-100"
                                                    >
                                                        {paymentActionLoadingId === `${item.kind}-${item.id}-proof_received` ? 'Guardando...' : 'Comprobante recibido'}
                                                    </button>
                                                ) : null}
                                                {item.paymentStatus !== 'paid' && (!isLocalExperience || ['payment_requested', 'proof_received'].includes(item.paymentStatus)) ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => { if (!isLocalExperience || window.confirm('¿Verificaste en Recurrente el pago de esta reserva por el importe exacto?')) void updatePaymentStatus(item, 'paid', isLocalExperience ? 'card' : undefined); }}
                                                        disabled={Boolean(paymentActionLoadingId) || authLoading}
                                                        className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-left text-sm leading-snug text-emerald-800 transition hover:border-emerald-400/40 disabled:opacity-50 dark:text-emerald-100"
                                                    >
                                                        {paymentActionLoadingId === `${item.kind}-${item.id}-paid` ? 'Guardando...' : 'Marcar pagado'}
                                                    </button>
                                                ) : null}
                                            </div>
                                        </div>

                                        <div className="rounded-2xl border border-cyan-400/10 bg-cyan-500/[0.04] p-3">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Proveedor</p>
                                                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${getProviderStatusClasses(item)}`}>
                                                    {getProviderStatusLabel(item)}
                                                </span>
                                            </div>
                                            <div className="mt-2 min-w-0">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {item.provider?.name || 'Sin proveedor asignado'}
                                                </p>
                                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                                    {item.provider?.email || 'Falta el correo del proveedor'}
                                                </p>
                                                {providerNotification ? (
                                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                                        Último envío: {getNotificationTemplateLabel(providerNotification.template)} · {providerNotification.recipient_email}
                                                    </p>
                                                ) : null}
                                            </div>
                                            {isInternalProviderEmail(item.provider?.email) ? (
                                                <p className="mt-2 text-xs text-amber-700 dark:text-amber-200">Este destinatario es de operaciones internas, no confirma que la agencia externa haya recibido la reserva. Contacta directamente a la agencia.</p>
                                            ) : null}
                                            <button
                                                type="button"
                                                onClick={() => sendProviderEmail(item, 'provider_confirmation')}
                                                disabled={!canSendProviderConfirmation || Boolean(emailActionLoadingId) || authLoading}
                                                className="mt-3 w-full rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-2 text-left text-sm text-cyan-800 transition hover:border-cyan-400/40 disabled:cursor-not-allowed disabled:opacity-50 dark:text-cyan-100"
                                            >
                                                {emailActionLoadingId === providerEmailKey
                                                    ? 'Enviando...'
                                                    : canSendProviderConfirmation
                                                        ? 'Reenviar confirmación al proveedor'
                                                        : isInternalProviderEmail(item.provider?.email)
                                                            ? 'Seguimiento manual con agencia'
                                                            : normalizedStatus === 'confirmed' || normalizedStatus === 'completed'
                                                                ? 'Falta el correo del proveedor'
                                                                : 'Se avisará al proveedor al confirmar'}
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2 text-xs">
                                            <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                <p className="text-muted-foreground">Intentos de correo</p>
                                                <p className="mt-1 font-medium text-foreground">{item.emailAttempts}</p>
                                            </div>
                                            <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                <p className="text-muted-foreground">Tipo</p>
                                                <p className={`mt-1 inline-flex rounded-full border px-2 py-0.5 font-medium ${kindTheme.chip}`}>
                                                    {getKindLabel(item.kind)}
                                                </p>
                                            </div>
                                        </div>

                                        {item.emailLastError ? (
                                            <p className="text-xs text-rose-400">{item.emailLastError}</p>
                                        ) : null}
                                    </aside>
                                </div>

                                {isExpanded ? (
                                    <div className="space-y-4 border-t border-border p-4 pt-4 sm:p-5 sm:pt-4 dark:border-white/10">
                                        <div className="min-w-0 space-y-4">
                                                <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
                                                    <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Siguiente paso</p>
                                                        <p className="mt-1 text-sm text-muted-foreground">{getChecklist(normalizedStatus)}</p>
                                                    </div>
                                                    <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Registro del caso</p>
                                                        <div className="mt-2">{renderQualityBadge(normalizedStatus, item.adminNotes)}</div>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                                                    <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                        Creada: {formatTimestamp(item.createdAt)}
                                                    </span>
                                                    {normalizedStatus === 'confirmed' ? (
                                                        <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                            Confirmado: {item.confirmedAt ? formatTimestamp(item.confirmedAt) : 'Pendiente'}
                                                        </span>
                                                    ) : null}
                                                    {normalizedStatus === 'cancelled' ? (
                                                        <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                            Cancelado: {item.cancelledAt ? formatTimestamp(item.cancelledAt) : 'Pendiente'}
                                                        </span>
                                                    ) : null}
                                                    {normalizedStatus === 'completed' ? (
                                                        <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                            Servicio cerrado: {item.confirmedAt ? formatTimestamp(item.confirmedAt) : 'Sin registro'}
                                                        </span>
                                                    ) : null}
                                                </div>

                                                {(normalizedStatus === 'confirmed' ||
                                                    normalizedStatus === 'cancelled' ||
                                                    normalizedStatus === 'completed') ? (
                                                    <div className="rounded-xl border border-border bg-background p-3 dark:border-white/10 dark:bg-background/40">
                                                        <div className="flex items-center justify-between gap-3">
                                                            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Nota interna</p>
                                                            {item.adminNotes && item.adminNotes.length > 110 ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => toggleNote(item)}
                                                                    className="text-xs text-cyan-700 transition hover:text-cyan-600 dark:text-cyan-300 dark:hover:text-cyan-200"
                                                                >
                                                                    {expandedNotes[itemKey] ? 'Ver menos' : 'Ver mas'}
                                                                </button>
                                                            ) : null}
                                                        </div>
                                                        <p className="mt-2 text-sm text-muted-foreground">
                                                            {item.adminNotes
                                                                ? (expandedNotes[itemKey] ? getReadableAdminNote(item.adminNotes) || 'Sin nota interna registrada.' : getNotePreview(item.adminNotes))
                                                                : 'Sin nota interna relevante.'}
                                                        </p>
                                                    </div>
                                                ) : null}
                                        </div>

                                        <section className="rounded-2xl border border-border bg-background p-3.5 dark:border-white/10 dark:bg-background/40">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Notificaciones</p>
                                                <span className="text-[11px] text-muted-foreground">
                                                    {notifications.length} registro{notifications.length === 1 ? '' : 's'}
                                                </span>
                                            </div>
                                            <div className="mt-3 grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
                                                {notifications.length > 0 ? notifications.slice(0, 6).map((notification) => (
                                                    <div
                                                        key={notification.id}
                                                        className="rounded-xl border border-border bg-card px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
                                                    >
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className={`rounded-full border px-2 py-0.5 ${getNotificationStatusClasses(notification.delivery_status)}`}>
                                                                {notification.delivery_status === 'sent' ? 'Enviado' : 'Falló'}
                                                            </span>
                                                            <span className="rounded-full border border-border bg-background/70 px-2 py-0.5 text-muted-foreground dark:border-white/10 dark:bg-black/10">
                                                                {getNotificationRecipientLabel(notification.recipient_type)}
                                                            </span>
                                                            <span className="text-foreground/90">{getNotificationTemplateLabel(notification.template)}</span>
                                                        </div>
                                                        <p className="mt-1 break-all text-muted-foreground">{notification.recipient_email}</p>
                                                    </div>
                                                )) : (
                                                    <span className="text-sm text-muted-foreground">Aún no hay trazabilidad registrada.</span>
                                                )}
                                            </div>
                                        </section>

                                        <section className="rounded-2xl border border-fuchsia-400/10 bg-fuchsia-500/[0.035] p-3.5">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Correos programados</p>
                                                <span className="text-[11px] text-muted-foreground">
                                                    {notificationJobs.length} correo{notificationJobs.length === 1 ? '' : 's'}
                                                </span>
                                            </div>
                                            <div className="mt-3 grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
                                                {notificationJobs.length > 0 ? notificationJobs.slice(0, 6).map((job) => (
                                                    <div
                                                        key={job.id}
                                                        className="rounded-xl border border-border bg-card px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
                                                    >
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className={`rounded-full border px-2 py-0.5 ${getNotificationJobStatusClasses(job.status)}`}>
                                                                {getNotificationJobStatusLabel(job.status)}
                                                            </span>
                                                            <span className="rounded-full border border-border bg-background/70 px-2 py-0.5 text-muted-foreground dark:border-white/10 dark:bg-black/10">
                                                                {getNotificationRecipientLabel(job.recipient_type)}
                                                            </span>
                                                            <span className="text-foreground/90">{getNotificationTemplateLabel(job.template)}</span>
                                                        </div>
                                                        <p className="mt-1 break-all text-muted-foreground">{job.recipient_email}</p>
                                                        <p className="mt-1 text-[11px] text-muted-foreground">
                                                            Intentos {job.attempts}/{job.max_attempts} · próximo {formatTimestamp(job.scheduled_at)}
                                                        </p>
                                                        {job.last_error ? (
                                                            <p className="mt-1 text-[11px] text-rose-700 dark:text-rose-300">{job.last_error}</p>
                                                        ) : null}
                                                    </div>
                                                )) : (
                                                    <span className="text-sm text-muted-foreground">Aún no hay correos programados registrados.</span>
                                                )}
                                            </div>
                                        </section>
                                    </div>
                                ) : null}
                            </div>
                        </article>
                    );
                })}

                {!loading && filteredItems.length === 0 ? (
                    <div className="rounded-2xl border p-8 text-center text-muted-foreground">
                        Sin reservas para mostrar.
                    </div>
                ) : null}
            </div>

            <TransitionModal
                isOpen={modal.isOpen}
                onClose={() => setModal(prev => ({ ...prev, isOpen: false }))}
                onConfirm={(note) => {
                    if (modal.item && modal.nextStatus) {
                        executeStatusUpdate(modal.item, modal.nextStatus, note);
                    }
                }}
                title={modal.title}
                description={modal.description}
                confirmLabel={modal.confirmLabel}
                status={modal.modalStatus}
                showNoteInput={modal.showNoteInput}
                initialNote={modal.initialNote}
                isLoading={!!actionLoadingId}
                noteRequired={modal.noteRequired}
                noteMinLength={modal.noteMinLength}
                noteHelper={modal.noteHelper}
            />
        </div>
    );
}
 : 'Q'}${value.toFixed(2)}`;
}

function getPartySizeLabel(kind: InternalRequestItem['kind'], value: number | null): string {
    if (!value || value < 1) return kind === 'shuttle' ? 'Sin pasajeros' : 'Sin viajeros';
    const label = kind === 'shuttle' ? (value === 1 ? 'pasajero' : 'pasajeros') : (value === 1 ? 'viajero' : 'viajeros');
    return `${value} ${label}`;
}

function getTimingLabel(item: InternalRequestItem): string {
    if (!item.requestedTime) return item.kind === 'shuttle' ? 'Sin hora' : 'Por confirmar';
    return item.requestedTime;
}

function shouldShowTiming(item: InternalRequestItem): boolean {
    return Boolean(item.requestedTime);
}

function getCriticalAlerts(item: InternalRequestItem, status: RequestStatus): string[] {
    const alerts: string[] = [];
    const requestDate = parseRequestDate(item);
    const today = toStartOfDay(new Date());

    if (requestDate && requestDate < today && status === 'confirmed') {
        alerts.push('Servicio confirmado con fecha vencida');
    }

    if (item.emailStatus === 'failed') {
        alerts.push('Correo al cliente falló');
    }

    if (item.paymentStatus === 'failed') {
        alerts.push('Pago con problema');
    }

    if (item.notificationJobs.some((job) => job.status === 'failed')) {
        alerts.push('Hay correos programados fallidos');
    }

    return alerts;
}

function getServiceWindowBadge(item: InternalRequestItem, status: RequestStatus) {
    const requestDate = parseRequestDate(item);
    if (!requestDate || status === 'cancelled' || status === 'completed') return null;

    const today = toStartOfDay(new Date());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (requestDate < today && status === 'confirmed') {
        return {
            label: 'Vencida',
            className: 'border-rose-400/30 bg-rose-500/15 text-rose-700 dark:text-rose-300',
        };
    }

    if (requestDate.getTime() === today.getTime()) {
        return {
            label: 'Hoy',
            className: 'border-amber-400/30 bg-amber-500/15 text-amber-300',
        };
    }

    if (requestDate.getTime() === tomorrow.getTime()) {
        return {
            label: 'Mañana',
            className: 'border-sky-400/30 bg-sky-500/15 text-sky-300',
        };
    }

    return null;
}

function getNotePreview(note: string, limit = 110): string {
    const cleanNote = getReadableAdminNote(note);
    if (cleanNote.length <= limit) return cleanNote;
    return `${cleanNote.slice(0, limit)}...`;
}

function getReadableAdminNote(note: string | null | undefined): string {
    const cleanNote = stripRequestMetadata(note);
    if (!cleanNote) return '';

    const normalizedLines = cleanNote
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) =>
            line
                .replace(/^\[[^\]]+\]\s*/, '')
                .replace(/^\([^)]+\)\s*/, '')
                .replace(/^(pending|processing|confirmed|cancelled|completed):\s*/i, '')
                .replace(/^email:booking_confirmed\s*$/i, 'Se envió la confirmación final al cliente')
                .replace(/^email:payment_instructions\s*$/i, 'Se enviaron instrucciones de pago al cliente')
                .replace(/^email:not_available\s*$/i, 'Se avisó al cliente que no hay disponibilidad')
                .replace(/^email:auto_booking_cancelled_customer:sent\s*$/i, 'Se avisó la cancelación al cliente')
                .replace(/^email:auto_booking_cancelled_agency:sent\s*$/i, 'Se avisó la cancelación al proveedor')
                .replace(/^email:auto_booking_cancelled_customer:failed\s*$/i, 'Falló el correo de cancelación al cliente')
                .replace(/^email:auto_booking_cancelled_agency:failed\s*$/i, 'Falló el correo de cancelación al proveedor')
                .replace(/^email:[^:]+:\w+\s*/i, '')
                .trim()
        )
        .filter(Boolean);

    if (normalizedLines.length === 0) return '';
    return normalizedLines[normalizedLines.length - 1];
}

function summarizeLocationLabel(value: string | null, kind: InternalRequestItem['kind']): string | null {
    if (!value) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;

    if (kind === 'tour') {
        if (/por confirmar|to be confirmed/i.test(trimmed)) {
            return 'Meetup por confirmar';
        }
        if (trimmed.length > 72) {
            return `${trimmed.slice(0, 72)}...`;
        }
    }

    return trimmed;
}

function noteHasAgencyEvidence(note: string): boolean {
    return /\bagencia\b/i.test(note);
}

function noteHasConfirmationEvidence(note: string): boolean {
    return /\bconfirm\w*\b/i.test(note);
}

function noteHasServiceExecutionEvidence(note: string): boolean {
    return /\b(servicio|tour|shuttle|traslado|realiz\w*|ejecut\w*|complet\w*)\b/i.test(note);
}

function noteHasReasonEvidence(note: string): boolean {
    return /\b(motivo|raz[oó]n|cancel\w*|cliente|agencia|no\s+disponible)\b/i.test(note);
}

function noteHasTemporalEvidence(note: string): boolean {
    return /\b(fecha|hora|hoy|ayer)\b/i.test(note) || /\b\d{1,2}:\d{2}\b/.test(note) || /\b\d{4}-\d{2}-\d{2}\b/.test(note);
}

function getTransitionHelper(fromStatus: RequestStatus, toStatus: RequestStatus): string {
    if (fromStatus === 'processing' && toStatus === 'confirmed') {
        return 'Debes confirmar que la agencia respondió. Incluye agencia, confirmación y fecha/hora.';
    }
    if (fromStatus === 'processing' && toStatus === 'cancelled') {
        return 'Debes registrar motivo de cancelación y contexto (cliente/agencia).';
    }
    if (fromStatus === 'confirmed' && toStatus === 'completed') {
        return 'Confirma que el servicio YA ocurrió. No usar para cierre administrativo.';
    }
    if (fromStatus === 'confirmed' && toStatus === 'cancelled') {
        return 'Registra por qué se cayó un caso ya confirmado.';
    }
    return `Debes documentar el cambio a ${toStatus} con contexto claro.`;
}

function getNoteQuality(status: RequestStatus, note: string | null): NoteQuality {
    const cleanNote = stripRequestMetadata(note);
    if (!(status === 'confirmed' || status === 'cancelled' || status === 'completed')) return 'strong';
    if (!cleanNote || cleanNote.trim().length < 18) return 'risk';

    const normalized = cleanNote.trim();
    const hasTime = noteHasTemporalEvidence(normalized);
    if (status === 'confirmed') {
        if (noteHasAgencyEvidence(normalized) && noteHasConfirmationEvidence(normalized) && hasTime) return 'strong';
        if (noteHasAgencyEvidence(normalized) || noteHasConfirmationEvidence(normalized)) return 'weak';
        return 'risk';
    }
    if (status === 'cancelled') {
        if (noteHasReasonEvidence(normalized) && hasTime) return 'strong';
        if (noteHasReasonEvidence(normalized)) return 'weak';
        return 'risk';
    }
    if (status === 'completed') {
        if (noteHasServiceExecutionEvidence(normalized) && hasTime) return 'strong';
        if (noteHasServiceExecutionEvidence(normalized)) return 'weak';
        return 'risk';
    }
    return 'weak';
}

function renderQualityBadge(status: RequestStatus, note: string | null) {
    const quality = getNoteQuality(status, note);
    if (quality === 'strong') {
        return <span className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-700 dark:text-emerald-300">Confiable</span>;
    }
    if (quality === 'weak') {
        return <span className="inline-flex items-center rounded-full border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-300">Débil</span>;
    }
    return <span className="inline-flex items-center rounded-full border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 text-xs text-rose-700 dark:text-rose-300">Riesgo</span>;
}

export default function RecepcionRequestsPage() {
    const params = useParams<{ locale?: string | string[] }>();
    const rawLocale = params?.locale;
    const locale = Array.isArray(rawLocale) ? rawLocale[0] : rawLocale || 'es';
    const router = useRouter();
    const [actor, setActor] = useState('recepcion');
    const [operatorEmail, setOperatorEmail] = useState('');
    const [operatorName, setOperatorName] = useState('');
    const [operatorRole, setOperatorRole] = useState<'admin' | 'ops' | null>(null);
    const [accessSource, setAccessSource] = useState<'directory' | 'env_fallback' | null>(null);
    const [authLoading, setAuthLoading] = useState(true);
    const [loading, setLoading] = useState(false);
    const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
    const [emailActionLoadingId, setEmailActionLoadingId] = useState<string | null>(null);
    const [paymentActionLoadingId, setPaymentActionLoadingId] = useState<string | null>(null);
    const [paymentDraft, setPaymentDraft] = useState<PaymentDraft | null>(null);
    const [quoteDrafts, setQuoteDrafts] = useState<Record<string, { amount: string; reviewed: boolean }>>({});
    const [quoteSaving, setQuoteSaving] = useState<string | null>(null);
    const [reviewLinks, setReviewLinks] = useState<Record<string, string>>({});
    const [notificationJobsLoading, setNotificationJobsLoading] = useState(false);

    // Modern Modal State
    const [modal, setModal] = useState<ModalState>({
        isOpen: false,
        item: null,
        nextStatus: null,
        title: '',
        description: '',
        confirmLabel: '',
        modalStatus: 'processing',
        showNoteInput: true,
        initialNote: '',
        noteRequired: false,
        noteMinLength: 0,
    });
    const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
    const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
    const [error, setError] = useState('');
    const [data, setData] = useState<InternalResponse | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
    const [kindFilter, setKindFilter] = useState<'all' | InternalRequestItem['kind']>('all');
    const [showTests, setShowTests] = useState(false);
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [toasts, setToasts] = useState<ToastMessage[]>([]);
    const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

    const pushToast = (kind: ToastKind, title: string, message?: string) => {
        const toast: ToastMessage = {
            id: Date.now() + Math.floor(Math.random() * 1000),
            kind,
            title,
            message,
        };
        setToasts((prev) => [...prev, toast]);
        window.setTimeout(() => {
            setToasts((prev) => prev.filter((entry) => entry.id !== toast.id));
        }, 3600);
    };

    useEffect(() => {
        let active = true;

        const loadUser = async () => {
            let authResult: Awaited<ReturnType<typeof supabase.auth.getUser>>;

            try {
                authResult = await supabase.auth.getUser();
            } catch {
                if (!active) return;
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                return;
            }

            const { data, error: authError } = authResult;

            if (!active) return;

            if (authError) {
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                return;
            }

            const user = data.user;

            if (!user?.email) {
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}`);
                return;
            }

            try {
                const sessionResponse = await fetch('/api/internal/session');
                const payload = (await sessionResponse.json()) as InternalSessionResponse | { error?: string };

                if (!active) return;

                if (!sessionResponse.ok || !('success' in payload)) {
                    await supabase.auth.signOut();
                    const errorCode = sessionResponse.status === 403 ? 'not-allowed' : 'auth-required';
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=${errorCode}`);
                    return;
                }

                setOperatorEmail(payload.user.email);
                setOperatorName(payload.user.displayName);
                setOperatorRole(payload.user.role);
                setAccessSource(payload.user.source);
                setActor(payload.user.actor);
                setAuthLoading(false);
            } catch {
                if (!active) return;
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
            }
        };

        void loadUser();

        return () => {
            active = false;
        };
    }, [locale, router]);

    useEffect(() => {
        if (!authLoading) {
            void fetchRequests();
        }
    }, [authLoading]);

    const canFetch = !authLoading;

    const normalizeStatus = (status: string | null): RequestStatus => {
        if (status === 'processing' || status === 'confirmed' || status === 'cancelled' || status === 'completed') {
            return status;
        }
        return 'pending';
    };

    const filteredItems = useMemo(() => {
        const items = data?.items ?? [];
        const normalizedQuery = searchQuery.trim().toLowerCase();
        return items.filter((item) => {
            if (!showTests && isLikelyTest(item)) return false;
            const normalizedStatus = normalizeStatus(item.status);
            if (statusFilter !== 'all' && normalizedStatus !== statusFilter) return false;
            if (kindFilter !== 'all' && item.kind !== kindFilter) return false;

            if (normalizedQuery) {
                const searchableText = [
                    item.id,
                    item.serviceName,
                    item.customerName,
                    item.customerEmail,
                    item.customerWhatsapp,
                    item.locationLabel,
                    item.details,
                    item.adminNotes,
                    getKindLabel(item.kind),
                    getStatusLabel(normalizedStatus),
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();

                if (!searchableText.includes(normalizedQuery)) return false;
            }

            const createdAt = new Date(item.createdAt);
            if (Number.isNaN(createdAt.getTime())) return false;

            if (dateFrom) {
                const fromStart = new Date(`${dateFrom}T00:00:00`);
                if (!Number.isNaN(fromStart.getTime()) && createdAt < fromStart) return false;
            }

            if (dateTo) {
                const toEnd = new Date(`${dateTo}T23:59:59.999`);
                if (!Number.isNaN(toEnd.getTime()) && createdAt > toEnd) return false;
            }

            return true;
        });
    }, [data, searchQuery, statusFilter, kindFilter, dateFrom, dateTo, showTests]);

    const commercial = useMemo(() => {
        const items = filteredItems.filter((item) => !isLikelyTest(item));
        const open = items.filter((item) => ['pending', 'processing'].includes(normalizeStatus(item.status)) && item.paymentStatus !== 'paid' && item.paymentStatus !== 'refunded');
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
        const upcoming = open.filter((item) => item.date.slice(0, 10) >= today);
        return {
            open: open.reduce((sum, item) => sum + (item.totalPrice ?? 0), 0),
            upcoming: upcoming.reduce((sum, item) => sum + (item.totalPrice ?? 0), 0),
            count: upcoming.length,
            paid: items.filter((item) => item.paymentStatus === 'paid').reduce((sum, item) => sum + (item.paymentAmount ?? 0), 0),
        };
    }, [filteredItems]);

    const summary = useMemo(
        () => ({
            total: filteredItems.length,
            tours: filteredItems.filter((item) => item.kind === 'tour').length,
            guides: filteredItems.filter((item) => item.kind === 'guide').length,
            shuttles: filteredItems.filter((item) => item.kind === 'shuttle').length,
            emailFailed: filteredItems.filter((item) => item.emailStatus === 'failed').length,
            notificationJobsPending: filteredItems.reduce(
                (count, item) => count + item.notificationJobs.filter((job) => job.status === 'pending' || job.status === 'processing').length,
                0
            ),
            notificationJobsFailed: filteredItems.reduce(
                (count, item) => count + item.notificationJobs.filter((job) => job.status === 'failed').length,
                0
            ),
            notificationJobsSent: filteredItems.reduce(
                (count, item) => count + item.notificationJobs.filter((job) => job.status === 'sent').length,
                0
            ),
            notificationJobsTotal: filteredItems.reduce(
                (count, item) => count + item.notificationJobs.length,
                0
            ),
            lastNotificationProcessedAt: filteredItems.reduce<string | null>((latest, item) => {
                const processedJobs = item.notificationJobs
                    .map((job) => job.processed_at)
                    .filter((value): value is string => Boolean(value));
                if (processedJobs.length === 0) return latest;
                const itemLatest = processedJobs.sort().at(-1) ?? null;
                if (!itemLatest) return latest;
                return !latest || itemLatest > latest ? itemLatest : latest;
            }, null),
        }),
        [filteredItems]
    );

    const queueSummary = useMemo(() => ({
        pending: filteredItems.filter((item) => normalizeStatus(item.status) === 'pending').length,
        processing: filteredItems.filter((item) => normalizeStatus(item.status) === 'processing').length,
        confirmed: filteredItems.filter((item) => normalizeStatus(item.status) === 'confirmed').length,
        closed: filteredItems.filter((item) => {
            const status = normalizeStatus(item.status);
            return status === 'completed' || status === 'cancelled';
        }).length,
    }), [filteredItems]);

    const operations = useMemo(() => {
        const now = new Date();
        const todayStart = toStartOfDay(now);
        const staleThreshold = new Date(now.getTime() - PROCESSING_STALE_HOURS * 60 * 60 * 1000);

        let pendingToday = 0;
        let processingStale = 0;
        let confirmedOverdue = 0;

        for (const item of filteredItems) {
            const status = normalizeStatus(item.status);
            const createdAt = new Date(item.createdAt);
            const requestDate = parseRequestDate(item);

            if (status === 'pending' && !Number.isNaN(createdAt.getTime()) && createdAt >= todayStart) {
                pendingToday += 1;
            }

            if (status === 'processing' && !Number.isNaN(createdAt.getTime()) && createdAt < staleThreshold) {
                processingStale += 1;
            }

            if (status === 'confirmed' && requestDate && requestDate < todayStart) {
                confirmedOverdue += 1;
            }
        }

        return {
            pendingToday,
            processingStale,
            confirmedOverdue,
        };
    }, [filteredItems]);

    const fetchRequests = async () => {
        if (!canFetch) return;

        setLoading(true);
        setError('');

        try {
            const response = await fetch('/api/internal/requests?limit=100', {
                headers: {
                },
            });

            const payload = (await response.json()) as InternalResponse | { error?: string };
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                setData(null);
                const message = payload && typeof payload === 'object' && 'error' in payload ? payload.error || 'Error' : 'Error';
                setError(message);
                pushToast('error', 'No se pudo cargar el panel', message);
                return;
            }

            setData(payload as InternalResponse);
            setLastSyncAt(new Date().toLocaleString());
            pushToast('success', 'Panel actualizado', 'Reservas sincronizadas correctamente.');
        } catch (requestError) {
            setData(null);
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setLoading(false);
        }
    };

    const signOutOperator = async () => {
        await supabase.auth.signOut();
        setData(null);
        setError('');
        pushToast('info', 'Sesión cerrada', 'Tu sesión fue cerrada.');
        router.replace(`/${locale}/internal/login`);
    };

    const getActions = (status: RequestStatus): Array<{ label: string; to: RequestStatus }> => {
        if (status === 'pending') return [{ label: 'Iniciar gestión', to: 'processing' }, { label: 'Cancelar', to: 'cancelled' }];
        if (status === 'processing') return [{ label: 'Confirmar', to: 'confirmed' }, { label: 'Cancelar', to: 'cancelled' }];
        if (status === 'confirmed') return [{ label: 'Completar', to: 'completed' }, { label: 'Cancelar', to: 'cancelled' }];
        return [];
    };

    const getEmailActions = (item: InternalRequestItem, status: RequestStatus): Array<{ label: string; template: ManualEmailTemplate }> => {
        if (status === 'processing') {
            return [
                ...(canRequestRecurrentePayment(item.paymentStatus) ? [{ label: 'Preparar pago', template: 'payment_instructions' as const }] : []),
                { label: 'No disponible', template: 'not_available' },
            ];
        }
        if (status === 'confirmed') {
            return [{ label: 'Enviar confirmación', template: 'booking_confirmed' }];
        }
        return [];
    };

    const toggleNote = (item: InternalRequestItem) => {
        const key = `${item.kind}-${item.id}`;
        setExpandedNotes((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const toggleCard = (item: InternalRequestItem) => {
        const key = `${item.kind}-${item.id}`;
        setExpandedCards((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const updateStatus = async (item: InternalRequestItem, nextStatus: RequestStatus) => {
        const currentStatus = normalizeStatus(item.status);
        if (currentStatus === nextStatus) return;

        // NEW: Open modern modal instead of using browser native methods
        if (nextStatus === 'confirmed') {
            setModal({
                isOpen: true,
                item,
                nextStatus,
                title: 'Confirmar reserva',
                description: `Estás a punto de confirmar la reserva de ${item.customerName}. Se avisará al proveedor y se enviará el correo final al cliente.`,
                confirmLabel: 'Confirmar y enviar correo',
                modalStatus: 'confirmed',
                showNoteInput: true,
                initialNote: 'Reserva confirmada y correo final enviado automáticamente',
                noteRequired: false,
                noteMinLength: 0,
            });
            return;
        }

        if (nextStatus === 'completed') {
            setModal({
                isOpen: true,
                item,
                nextStatus,
                title: 'Cerrar reserva completada',
                description: 'Confirma que el servicio se realizó con éxito para cerrar este caso.',
                confirmLabel: 'Cerrar reserva',
                modalStatus: 'completed',
                showNoteInput: true,
                initialNote: 'Servicio ejecutado y finalizado correctamente',
                noteRequired: false,
                noteMinLength: 0,
            });
            return;
        }

        if (nextStatus === 'cancelled') {
            const helper = getTransitionHelper(currentStatus, nextStatus);
            setModal({
                isOpen: true,
                item,
                nextStatus,
                title: 'Cancelar reserva',
                description: helper,
                confirmLabel: 'Confirmar cancelación',
                modalStatus: 'cancelled',
                showNoteInput: true,
                initialNote: '',
                noteRequired: true,
                noteMinLength: 5,
                noteHelper: 'Explica el motivo de la cancelación para que el equipo lo entienda después.',
            });
            return;
        }

        // For other transitions (e.g. processing)
        executeStatusUpdate(item, nextStatus, '');
    };

    const executeStatusUpdate = async (item: InternalRequestItem, nextStatus: RequestStatus, note: string) => {
        const currentStatus = normalizeStatus(item.status);
        
        // Final client-side validation for cancellations
        if (nextStatus === 'cancelled' && note.trim().length < 5) {
            pushToast('error', 'Nota requerida', 'Por favor escribe el motivo de la cancelación.');
            return;
        }

        setActionLoadingId(`${item.kind}-${item.id}-${nextStatus}`);
        setError('');
        try {
            const response = await fetch('/api/internal/requests/status', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
                body: JSON.stringify({
                    kind: item.kind,
                    id: item.id,
                    currentStatus,
                    nextStatus,
                    note: note || undefined,
                }),
            });

            const payload = await response.json();
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                if (response.status === 409) {
                    setError('Otro operador actualizó este caso. Actualiza la lista.');
                    pushToast('error', 'Conflicto de actualización', 'Otro operador ya cambió este caso.');
                    return;
                }
                const message = payload?.error || 'No se pudo actualizar estado.';
                setError(message);
                pushToast('error', 'No se pudo actualizar el estado', message);
                return;
            }

            pushToast('success', 'Reserva actualizada', 'El cambio se guardó correctamente.');
            if (typeof payload?.warning === 'string' && payload.warning.trim()) {
                pushToast('info', 'Notificación pendiente de revisión', payload.warning);
            }
            
            // Elite Automation: Send voucher if confirmed
            if (nextStatus === 'confirmed') {
                try {
                    pushToast('info', 'Enviando confirmación...', 'Estamos enviando el correo final al cliente.');
                    await sendCustomerEmail(item, 'booking_confirmed');
                } catch (emailErr) {
                    console.error('Failed to auto-send voucher:', emailErr);
                    pushToast('error', 'No se pudo enviar la confirmación', 'La reserva se actualizó, pero el correo falló.');
                }
            }

            await fetchRequests();
            setModal(prev => ({ ...prev, isOpen: false }));
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setActionLoadingId(null);
        }
    };

    const saveTourQuote = async (item: InternalRequestItem) => {
        const draft = quoteDrafts[item.id];
        const baseAmount = Number(draft?.amount);
        if (!draft?.reviewed || !Number.isFinite(baseAmount) || baseAmount < 5) return;
        setQuoteSaving(item.id);
        try {
            const response = await fetch('/api/internal/requests/quote', { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'x-admin-actor': actor.trim() || 'recepcion' }, body: JSON.stringify({ id: item.id, baseAmount, availabilityConfirmed: true }) });
            const payload = await response.json();
            if (!response.ok) throw new Error(payload.error || 'No se pudo guardar la cotización.');
            pushToast('success', 'Cotización guardada', 'Ahora puedes preparar el enlace de Recurrente.');
            await fetchRequests();
        } catch (err) { pushToast('error', 'No se pudo guardar la cotización', err instanceof Error ? err.message : 'Error de red'); }
        finally { setQuoteSaving(null); }
    };

    const sendCustomerEmail = async (item: InternalRequestItem, template: ManualEmailTemplate, payment?: { url: string; amount: number; reviewed: boolean; pickupTime?: string; connection?: string; dropoff?: string }) => {
        if (template === 'payment_instructions' && (!payment || !payment.reviewed || !normalizeRecurrentePaymentUrl(payment.url))) {
            pushToast('error', 'Revisa el pago', 'Necesitas un enlace real de Recurrente y confirmar el importe antes de enviar.');
            return;
        }
        if (isTestEmail(item.customerEmail)) {
            const message = 'Esta reserva usa un correo de prueba. Cambia el cliente a un correo real antes de enviar.';
            setError(message);
            pushToast('error', 'Correo de prueba', message);
            return;
        }

        const loadingKey = `${item.kind}-${item.id}-${template}`;
        setEmailActionLoadingId(loadingKey);
        setError('');

        try {
            const response = await fetch('/api/internal/requests/send-email', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
                body: JSON.stringify({
                    kind: item.kind,
                    id: item.id,
                    template,
                    ...(payment ? { paymentUrl: payment.url, expectedAmount: payment.amount, paymentReviewed: payment.reviewed, pickupTime: payment.pickupTime, connection: payment.connection, dropoff: payment.dropoff } : {}),
                }),
            });

            const payload = await response.json();
            if (typeof payload?.reviewUrl === 'string') {
                setReviewLinks(previous => ({ ...previous, [item.kind + '-' + item.id]: payload.reviewUrl }));
                setPaymentDraft(null);
            }
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                const message = payload?.error || payload?.detail || 'No se pudo enviar el correo.';
                setError(message);
                pushToast('error', 'No se pudo enviar el correo', payload?.paymentPrepared ? message + ' El enlace privado se preparó y puedes compartirlo manualmente.' : message);
                if (payload?.paymentPrepared) await fetchRequests();
                return;
            }

            const successTitle =
                template === 'payment_instructions'
                    ? 'Correo de pago enviado'
                    : template === 'not_available'
                      ? 'Correo de no disponibilidad enviado'
                      : 'Correo de confirmación enviado';

            if (payload?.simulated) {
                pushToast(
                    'info',
                    'Correo simulado',
                    'No se envió un correo real.'
                );
            } else {
                pushToast('success', successTitle, item.customerEmail);
                if (template === 'payment_instructions') setPaymentDraft(null);
            }
            await fetchRequests();
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setEmailActionLoadingId(null);
        }
    };

    const preparePaymentReview = async (item: InternalRequestItem, mode: 'issue' | 'recover', payment?: { url: string; amount: number; reviewed: boolean; pickupTime?: string; connection?: string; dropoff?: string }) => {
        const key = item.kind + '-' + item.id;
        setEmailActionLoadingId(key + '-review');
        setError('');
        try {
            const response = await fetch('/api/internal/requests/payment-review', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kind: item.kind, id: item.id, mode, ...(payment ? {
                    paymentUrl: payment.url, expectedAmount: payment.amount, paymentReviewed: payment.reviewed,
                    pickupTime: payment.pickupTime, connection: payment.connection, dropoff: payment.dropoff,
                } : {}) }),
            });
            const payload = await response.json();
            if (response.status === 401) {
                await supabase.auth.signOut();
                router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                return;
            }
            if (!response.ok || typeof payload.reviewUrl !== 'string') {
                pushToast('error', 'No se pudo preparar el enlace', payload.error || 'Revisa el estado de la reserva.');
                return;
            }
            setReviewLinks(previous => ({ ...previous, [key]: payload.reviewUrl }));
            setPaymentDraft(null);
            if (mode === 'issue') {
                pushToast('success', 'Enlace privado preparado', 'No se ha enviado ningún correo. Puedes copiarlo y compartirlo manualmente.');
                await fetchRequests();
            }
        } catch {
            pushToast('error', 'Error de red', 'No se pudo preparar el enlace privado.');
        } finally {
            setEmailActionLoadingId(null);
        }
    };

    const copyReviewLink = async (url: string) => {
        try {
            await navigator.clipboard.writeText(url);
            pushToast('success', 'Enlace copiado', 'Compártelo únicamente con la persona de la reserva.');
        } catch {
            pushToast('info', 'Copia manual', 'Selecciona el enlace y cópialo desde el campo.');
        }
    };

    const updatePaymentStatus = async (
        item: InternalRequestItem,
        paymentStatus: PaymentStatus,
        paymentMethod?: PaymentMethod
    ) => {
        const loadingKey = `${item.kind}-${item.id}-${paymentStatus}`;
        setPaymentActionLoadingId(loadingKey);
        setError('');

        try {
            const response = await fetch('/api/internal/requests/payment', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
                body: JSON.stringify({
                    kind: item.kind,
                    id: item.id,
                    paymentStatus,
                    paymentMethod: paymentMethod ?? item.paymentMethod ?? undefined,
                    paymentAmount: item.paymentAmount ?? item.totalPrice ?? undefined,
                }),
            });

            const payload = await response.json();
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                const message = payload?.error || 'No se pudo actualizar el pago.';
                setError(message);
                pushToast('error', 'No se pudo actualizar el pago', message);
                return;
            }

            pushToast('success', 'Pago actualizado', getPaymentStatusLabel(paymentStatus));
            await fetchRequests();
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setPaymentActionLoadingId(null);
        }
    };

    const sendProviderEmail = async (item: InternalRequestItem, template: ProviderEmailTemplate) => {
        const loadingKey = `${item.kind}-${item.id}-${template}`;
        setEmailActionLoadingId(loadingKey);
        setError('');

        try {
            const response = await fetch('/api/internal/requests/send-email', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
                body: JSON.stringify({
                    kind: item.kind,
                    id: item.id,
                    template,
                }),
            });

            const payload = await response.json();
            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                const message = payload?.error || 'No se pudo enviar el correo al proveedor.';
                setError(message);
                pushToast('error', 'No se pudo notificar al proveedor', message);
                return;
            }

            if (payload?.simulated) {
                pushToast(
                    'info',
                    'Correo simulado',
                    'No se envió un correo real.'
                );
            } else {
                pushToast('success', 'Proveedor notificado', payload?.recipientEmail || item.provider?.email || 'Correo enviado');
            }
            await fetchRequests();
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setEmailActionLoadingId(null);
        }
    };

    const processNotificationJobs = async () => {
        setNotificationJobsLoading(true);
        setError('');

        try {
            const response = await fetch('/api/internal/jobs/process-notifications?limit=20', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'x-admin-actor': actor.trim() || 'recepcion',
                },
            });
            const payload = (await response.json()) as ProcessNotificationsResponse | ProcessNotificationsErrorResponse;

            if (!response.ok) {
                if (response.status === 401) {
                    await supabase.auth.signOut();
                    router.replace(`/${locale}/internal/login?next=${encodeURIComponent(`/${locale}/internal/recepcion`)}&error=auth-required`);
                    return;
                }
                const baseMessage =
                    'error' in payload ? payload.error || 'No se pudieron enviar los correos pendientes.' : 'No se pudieron enviar los correos pendientes.';
                const message = 'detail' in payload && payload.detail ? `${baseMessage} ${payload.detail}` : baseMessage;
                setError(message);
                pushToast('error', 'No se pudieron enviar correos pendientes', message);
                return;
            }

            const summaryPayload = (payload as ProcessNotificationsResponse).summary;
            pushToast(
                'success',
                'Correos pendientes revisados',
                `${summaryPayload.sent} enviadas, ${summaryPayload.failed} fallidas, ${summaryPayload.skipped} omitidas.`
            );
            await fetchRequests();
        } catch (requestError) {
            const message = requestError instanceof Error ? requestError.message : 'Error de red';
            setError(message);
            pushToast('error', 'Error de red', message);
        } finally {
            setNotificationJobsLoading(false);
        }
    };

    return (
        <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6">
            <div className="pointer-events-none fixed left-1/2 top-24 z-[120] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 flex-col gap-2">
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        className={`pointer-events-auto rounded-xl border px-3 py-2 text-sm shadow-lg backdrop-blur-sm transition-all ${
                            toast.kind === 'success'
                                ? 'border-emerald-400/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100'
                                : toast.kind === 'error'
                                    ? 'border-rose-400/40 bg-rose-50 text-rose-900 dark:bg-rose-500/15 dark:text-rose-100'
                                    : 'border-sky-400/40 bg-sky-50 text-sky-900 dark:bg-sky-500/15 dark:text-sky-100'
                        }`}
                    >
                        <p className="break-words font-medium">{toast.title}</p>
                        {toast.message ? <p className="mt-0.5 break-words text-xs opacity-90">{toast.message}</p> : null}
                    </div>
                ))}
            </div>
            <h1 className="text-2xl font-bold mb-2">Nómada Operations</h1>
            <p className="text-sm text-muted-foreground mb-6">
                Gestiona reservas, correos y seguimiento de tours, guías y shuttles.
            </p>
            <section className="mb-6 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_16px_50px_rgba(8,15,30,0.08)] dark:border-white/10 dark:bg-gradient-to-r dark:from-slate-900/88 dark:via-slate-900/72 dark:to-cyan-950/30 dark:shadow-[0_16px_50px_rgba(8,15,30,0.28)]">
                <div className="flex flex-col gap-4 px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-700 dark:text-cyan-200">
                                <span className="h-2 w-2 rounded-full bg-cyan-300 animate-pulse" />
                                <span>{lastSyncAt ? `Actualizado ${lastSyncAt}` : 'Sincronización pendiente'}</span>
                            </span>
                            {!authLoading ? (
                                <>
                                    <span className="rounded-full border border-border bg-background/70 px-3 py-1 text-xs text-foreground">
                                        Opera: {operatorName || operatorEmail}
                                    </span>
                                    {operatorRole ? (
                                        <span className="rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-700 dark:text-cyan-100">
                                            {operatorRole === 'admin' ? 'Admin' : 'Ops'}
                                        </span>
                                    ) : null}
                                    {accessSource ? (
                                        <span
                                            className={`rounded-full px-3 py-1 text-xs ${
                                                accessSource === 'directory'
                                                    ? 'border border-emerald-400/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-100'
                                                    : 'border border-amber-400/20 bg-amber-500/10 text-amber-700 dark:text-amber-100'
                                            }`}
                                        >
                                            {accessSource === 'directory' ? 'Acceso del equipo' : 'Acceso temporal'}
                                        </span>
                                    ) : null}
                                </>
                            ) : null}
                        </div>

                        <div className="mt-3 flex flex-col gap-3 xl:flex-row xl:items-center">
                            <label htmlFor="admin-actor" className="flex items-center gap-2 text-sm text-foreground">
                                <span className="text-xs uppercase tracking-wide text-muted-foreground">Nombre del operador</span>
                                <input
                                    id="admin-actor"
                                    type="text"
                                    value={actor}
                                    onChange={(event) => setActor(event.target.value)}
                                    placeholder="Nombre de quien opera"
                                    className="w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner sm:w-72"
                                />
                            </label>
                            {!authLoading ? (
                                <span className="truncate text-xs text-muted-foreground">{operatorEmail}</span>
                            ) : null}
                        </div>

                        {accessSource === 'env_fallback' ? (
                            <p className="mt-3 text-xs text-amber-700 dark:text-amber-200">
                                Este usuario todavía tiene acceso temporal. Agrégalo al equipo interno cuando puedas.
                            </p>
                        ) : null}
                        {error ? <p className="mt-3 text-sm text-rose-700 dark:text-rose-300">{error}</p> : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                        <button
                            type="button"
                            onClick={fetchRequests}
                            disabled={!canFetch || loading}
                            className="rounded-xl border border-cyan-400/30 bg-cyan-500/15 px-4 py-2 text-sm font-medium text-cyan-800 transition hover:border-cyan-300/50 hover:bg-cyan-500/20 disabled:opacity-50 dark:text-cyan-100"
                        >
                            {loading ? 'Cargando...' : 'Actualizar reservas'}
                        </button>
                        <button
                            type="button"
                            onClick={processNotificationJobs}
                            disabled={!canFetch || notificationJobsLoading || authLoading}
                            className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/15 px-4 py-2 text-sm font-medium text-fuchsia-800 transition hover:border-fuchsia-300/50 hover:bg-fuchsia-500/20 disabled:opacity-50 dark:text-fuchsia-100"
                        >
                            {notificationJobsLoading ? 'Reintentando...' : 'Reintentar correos pendientes'}
                        </button>
                        <button
                            type="button"
                            onClick={signOutOperator}
                            className="rounded-xl border border-border bg-background/70 px-4 py-2 text-sm text-foreground transition hover:border-primary/30 hover:text-primary"
                        >
                            Cerrar sesión
                        </button>
                        <a
                            href={`/${locale}`}
                            className="rounded-xl border border-border bg-transparent px-4 py-2 text-sm text-muted-foreground transition hover:border-primary/30 hover:text-foreground"
                        >
                            Volver
                        </a>
                    </div>
                </div>
            </section>

            <section className="mb-4 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_14px_42px_rgba(8,15,30,0.08)] dark:border-white/10 dark:bg-slate-950/55 dark:shadow-[0_14px_42px_rgba(8,15,30,0.28)]">
                <div className="border-b border-border px-4 py-3 sm:px-5 dark:border-white/10">
                    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                        <div>
                            <p className="text-[11px] uppercase tracking-[0.16em] text-cyan-700/75 dark:text-cyan-200/75">Operación</p>
                            <h2 className="mt-0.5 text-base font-semibold text-foreground">Reservas y filtros</h2>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs">
                            <span className="rounded-full border border-cyan-400/15 bg-cyan-500/10 px-3 py-1.5 text-cyan-700 dark:text-cyan-100">
                                {summary.total} visibles
                            </span>
                            <span className="rounded-full border border-violet-300/45 bg-violet-100/70 px-3 py-1.5 text-violet-800 dark:border-violet-400/20 dark:bg-violet-500/10 dark:text-violet-100">
                                Tours {summary.tours}
                            </span>
                            <span className="rounded-full border border-emerald-300/45 bg-emerald-100/70 px-3 py-1.5 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-100">
                                Guías {summary.guides}
                            </span>
                            <span className="rounded-full border border-cyan-300/45 bg-cyan-100/70 px-3 py-1.5 text-cyan-800 dark:border-cyan-400/20 dark:bg-cyan-500/10 dark:text-cyan-100">
                                Shuttles {summary.shuttles}
                            </span>
                        </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                        {[
                            ['Solicitudes abiertas (bruto)', 'Q' + commercial.open.toFixed(2)],
                            ['Viajes próximos sin pago (bruto)', 'Q' + commercial.upcoming.toFixed(2)],
                            ['Solicitudes próximas', String(commercial.count)],
                            ['Pagos registrados', 'Q' + commercial.paid.toFixed(2)],
                        ].map(([label, value]) => (
                            <div key={label} className="rounded-xl border border-border bg-background p-3">
                                <p className="text-xs text-muted-foreground">{label}</p>
                                <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{value}</p>
                            </div>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">Importes de las reservas filtradas, no beneficios. Se excluyen pruebas identificables por nombre o dominio de correo.</p>
                    <label className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                        <input type="checkbox" checked={showTests} onChange={(event) => setShowTests(event.target.checked)} />
                        Mostrar reservas de prueba identificables
                    </label>
                    <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_160px_160px_170px_170px_auto] lg:items-end">
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Buscar</span>
                            <input
                                type="search"
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                placeholder="Cliente, correo, servicio o ID"
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner placeholder:text-muted-foreground"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Estado</span>
                            <select
                                value={statusFilter}
                                onChange={(event) => setStatusFilter(event.target.value as 'all' | RequestStatus)}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            >
                                <option value="all">Todos</option>
                                <option value="pending">Nuevas</option>
                                <option value="processing">En gestión</option>
                                <option value="confirmed">Confirmadas</option>
                                <option value="completed">Completadas</option>
                                <option value="cancelled">Canceladas</option>
                            </select>
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Tipo</span>
                            <select
                                value={kindFilter}
                                onChange={(event) => setKindFilter(event.target.value as 'all' | InternalRequestItem['kind'])}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            >
                                <option value="all">Todos</option>
                                <option value="tour">Tours</option>
                                <option value="guide">Guías</option>
                                <option value="shuttle">Shuttles</option>
                            </select>
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Desde</span>
                            <input
                                type="date"
                                value={dateFrom}
                                onChange={(event) => setDateFrom(event.target.value)}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Hasta</span>
                            <input
                                type="date"
                                value={dateTo}
                                onChange={(event) => setDateTo(event.target.value)}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-inner"
                            />
                        </label>
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                setStatusFilter('all');
                                setKindFilter('all');
                                setDateFrom('');
                                setDateTo('');
                            }}
                            className="rounded-xl border border-border bg-background/70 px-3 py-2 text-sm text-muted-foreground transition hover:border-cyan-400/30 hover:text-cyan-700 dark:hover:text-cyan-100"
                        >
                            Limpiar
                        </button>
                    </div>
                </div>

                <div className="grid gap-2 px-4 py-3 sm:px-5 sm:grid-cols-2 xl:grid-cols-5">
                    <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-amber-700 dark:text-amber-200/80">Nuevas</p>
                            <p className="text-xl font-semibold text-foreground">{queueSummary.pending}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-amber-700/80 dark:text-amber-100/70">Pendientes por iniciar</p>
                    </div>
                    <div className="rounded-xl border border-sky-400/20 bg-sky-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-sky-700 dark:text-sky-200/80">En gestión</p>
                            <p className="text-xl font-semibold text-foreground">{queueSummary.processing}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-sky-700/80 dark:text-sky-100/70">{operations.processingStale} con más de {PROCESSING_STALE_HOURS}h</p>
                    </div>
                    <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-emerald-700 dark:text-emerald-200/80">Confirmadas</p>
                            <p className="text-xl font-semibold text-foreground">{queueSummary.confirmed}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-emerald-700/80 dark:text-emerald-100/70">{operations.pendingToday} nuevas hoy</p>
                    </div>
                    <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-rose-700 dark:text-rose-200/85">Urgentes</p>
                            <p className="text-xl font-semibold text-foreground">{operations.confirmedOverdue}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-rose-700/80 dark:text-rose-100/70">Confirmadas vencidas</p>
                    </div>
                    <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] uppercase tracking-wide text-rose-700 dark:text-rose-200/85">Correos</p>
                            <p className="text-xl font-semibold text-foreground">{summary.emailFailed}</p>
                        </div>
                        <p className="mt-1 text-[11px] text-rose-700/80 dark:text-rose-100/70">Fallidos</p>
                    </div>
                </div>
                <div className="px-4 pb-4 sm:px-5">
                    <div className="rounded-2xl border border-fuchsia-400/12 bg-fuchsia-500/[0.035] p-3.5">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                                <p className="text-[11px] uppercase tracking-[0.16em] text-fuchsia-700/75 dark:text-fuchsia-200/75">Notificaciones</p>
                                <h3 className="mt-0.5 text-sm font-semibold text-foreground">Correos de seguimiento</h3>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Último intento: {summary.lastNotificationProcessedAt ? formatTimestamp(summary.lastNotificationProcessedAt) : 'Sin envíos registrados'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={processNotificationJobs}
                                disabled={!canFetch || notificationJobsLoading || authLoading}
                                className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/15 px-4 py-2 text-sm font-medium text-fuchsia-800 transition hover:border-fuchsia-300/50 hover:bg-fuchsia-500/20 disabled:opacity-50 dark:text-fuchsia-100"
                            >
                                {notificationJobsLoading
                                    ? 'Procesando...'
                                    : summary.notificationJobsFailed > 0
                                        ? 'Reintentar correos fallidos'
                                        : 'Enviar correos pendientes'}
                            </button>
                        </div>

                        <div className="mt-3 grid gap-2 sm:grid-cols-4">
                            <div className="rounded-xl border border-border bg-background/70 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Total</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsTotal}</p>
                            </div>
                            <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-amber-700 dark:text-amber-200/80">Pendientes</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsPending}</p>
                            </div>
                            <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-emerald-700 dark:text-emerald-200/80">Enviadas</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsSent}</p>
                            </div>
                            <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5">
                                <p className="text-[11px] uppercase tracking-wide text-rose-700 dark:text-rose-200/85">Fallidas</p>
                                <p className="mt-1 text-xl font-semibold text-foreground">{summary.notificationJobsFailed}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <div className="space-y-4">
                {filteredItems.map((item) => {
                    const normalizedStatus = normalizeStatus(item.status);
                    const itemKey = `${item.kind}-${item.id}`;
                    const isExpanded = Boolean(expandedCards[itemKey]);
                    const notifications = item.notifications ?? [];
                    const notificationJobs = item.notificationJobs ?? [];
                    const serviceWindowBadge = getServiceWindowBadge(item, normalizedStatus);
                    const priceLabel = formatMoney(item.totalPrice);
                    const timingLabel = getTimingLabel(item);
                    const showTiming = shouldShowTiming(item);
                    const locationSummary = summarizeLocationLabel(item.locationLabel, item.kind);
                    const primaryActions = getActions(normalizedStatus);
                    const manualEmailActions = getEmailActions(item, normalizedStatus);
                    const paymentQuote = getRecurrenteQuote(item.totalPrice);
                    const isLocalExperience = item.kind === 'tour' && Boolean(findLocalExperience(item.serviceSlug ?? undefined));
                    const quoteDraft = quoteDrafts[item.id] ?? { amount: '', reviewed: false };
                    const activePaymentDraft = paymentDraft?.key === itemKey ? paymentDraft : null;
                    const activeReviewLink = reviewLinks[itemKey];
                    const reviewedPaymentUrl = normalizeRecurrentePaymentUrl(activePaymentDraft?.url);
                    const providerNotification = getLatestProviderNotification(item);
                    const providerEmailKey = `${item.kind}-${item.id}-provider_confirmation`;
                    const kindTheme = getKindTheme(item.kind);
                    const statusTheme = getStatusTheme(normalizedStatus);
                    const criticalAlerts = getCriticalAlerts(item, normalizedStatus);
                    const hasCriticalAlerts = criticalAlerts.length > 0;
                    const canSendProviderConfirmation =
                        Boolean(item.provider?.email) &&
                        !isInternalProviderEmail(item.provider?.email) &&
                        item.provider?.isActive !== false &&
                        (normalizedStatus === 'confirmed' || normalizedStatus === 'completed');

                    return (
                        <article key={itemKey} className="overflow-hidden rounded-xl border border-border bg-card">
                            <button type="button" onClick={() => toggleCard(item)} aria-expanded={isExpanded}
                                className="grid w-full gap-3 p-4 text-left transition hover:bg-muted/40 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-foreground">{item.customerName}</p>
                                    <p className="mt-1 text-xs text-muted-foreground">{item.serviceName}</p>
                                    <p className="mt-1 text-xs text-muted-foreground">{formatServiceDate(item.date)} · {getPartySizeLabel(item.kind, item.partySize)}</p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className={`rounded-md border px-2 py-1 text-xs ${getStatusBadgeClasses(normalizedStatus)}`}>{getStatusLabel(normalizedStatus)}</span>
                                    <span className={`rounded-md border px-2 py-1 text-xs ${getPaymentStatusClasses(item.paymentStatus)}`}>{getPaymentStatusLabel(item.paymentStatus)}</span>
                                    {hasCriticalAlerts ? <span className="text-xs font-medium text-rose-600 dark:text-rose-300">Revisar incidencia</span> : null}
                                    {isLikelyTest(item) ? <span className="text-xs text-muted-foreground">Prueba</span> : null}
                                </div>
                                <div className="flex items-center justify-between gap-4 sm:justify-end">
                                    <span className="text-sm font-semibold tabular-nums">{priceLabel ?? 'Sin precio'}</span>
                                    <span className="text-xs text-muted-foreground">{isExpanded ? 'Cerrar' : 'Abrir'} →</span>
                                </div>
                            </button>
                            <div className={isExpanded ? "flex flex-col gap-4 border-t border-border" : "hidden"}>
                                <div className="grid gap-5 p-4 pl-5 sm:p-5 sm:pl-6 xl:grid-cols-[minmax(0,1fr)_390px] xl:items-start">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${kindTheme.badge}`}>
                                                {getKindLabel(item.kind)}
                                            </span>
                                            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${getStatusBadgeClasses(normalizedStatus)}`}>
                                                {getStatusLabel(normalizedStatus)}
                                            </span>
                                            {serviceWindowBadge ? (
                                                <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${serviceWindowBadge.className}`}>
                                                    {serviceWindowBadge.label}
                                                </span>
                                            ) : null}
                                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${getEmailStatusClasses(item.emailStatus)}`}>
                                                {getEmailStatusLabel(item.emailStatus)}
                                            </span>
                                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${getPaymentStatusClasses(item.paymentStatus)}`}>
                                                {getPaymentStatusLabel(item.paymentStatus)}
                                            </span>
                                        </div>

                                        <div className="mt-3">
                                            <h2 className="text-xl font-semibold leading-tight text-foreground">
                                                {item.serviceName}
                                            </h2>
                                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                                <span className="rounded-full border border-border bg-background/70 px-2 py-1">
                                                    ID #{item.id.slice(0, 8)}
                                                </span>
                                                <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                    Viaje: {formatServiceDate(item.date)}
                                                </span>
                                                <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                    Solicitud: {formatTimestamp(item.createdAt)}
                                                </span>
                                                {item.partySize ? (
                                                    <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                        {getPartySizeLabel(item.kind, item.partySize)}
                                                    </span>
                                                ) : null}
                                                {showTiming ? (
                                                    <span className="rounded-full border border-border bg-background/70 px-2.5 py-1">
                                                        {timingLabel}
                                                    </span>
                                                ) : null}
                                                {priceLabel ? (
                                                    <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-200">
                                                        {priceLabel}
                                                    </span>
                                                ) : null}
                                            </div>
                                        </div>

                                        {hasCriticalAlerts ? (
                                            <div className="mt-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-rose-800 dark:text-rose-100">
                                                <p className="text-[11px] font-semibold uppercase tracking-[0.14em]">Atención requerida</p>
                                                <div className="mt-1 flex flex-wrap gap-1.5">
                                                    {criticalAlerts.map((alert) => (
                                                        <span
                                                            key={alert}
                                                            className="rounded-full border border-rose-400/25 bg-background/60 px-2 py-0.5 text-[11px] dark:bg-rose-950/25"
                                                        >
                                                            {alert}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : null}

                                        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                            <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Cliente</p>
                                                <p className="mt-1 text-sm font-medium">{item.customerName}</p>
                                            </div>
                                            <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Contacto</p>
                                                <p className="mt-1 truncate text-sm text-muted-foreground">{item.customerEmail}</p>
                                                {item.customerWhatsapp ? (
                                                    <p className="mt-0.5 text-xs text-cyan-700 dark:text-cyan-200">{item.customerWhatsapp}</p>
                                                ) : null}
                                            </div>
                                            {locationSummary ? (
                                                <div className="rounded-xl border border-border bg-background px-3 py-2.5 sm:col-span-2 dark:border-white/10 dark:bg-background/40">
                                                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                                                        {item.kind === 'shuttle' ? 'Recogida' : 'Encuentro'}
                                                    </p>
                                                    <p className="mt-1 text-sm text-foreground/90">{locationSummary}</p>
                                                </div>
                                            ) : null}
                                        </div>
                                    </div>

                                    <aside className="space-y-3 rounded-xl border border-border bg-background p-3.5">
                                        <div className={`rounded-2xl border px-3 py-2.5 ${statusTheme.focus}`}>
                                            <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]">
                                                <span className={`h-2 w-2 rounded-full ${statusTheme.dot}`} aria-hidden="true" />
                                                Foco operativo
                                            </p>
                                            <p className="mt-1 text-sm font-medium">{statusTheme.label}</p>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {primaryActions.map((action) => {
                                                const actionKey = `${item.kind}-${item.id}-${action.to}`;
                                                return (
                                                    <button
                                                        key={actionKey}
                                                        type="button"
                                                        onClick={() => updateStatus(item, action.to)}
                                                        disabled={Boolean(actionLoadingId) || authLoading || (action.to === 'confirmed' && item.kind === 'shuttle' && item.paymentStatus !== 'paid')}
                                                        title={action.to === 'confirmed' && item.kind === 'shuttle' && item.paymentStatus !== 'paid' ? 'Verifica y registra el pago antes de confirmar.' : undefined}
                                                        className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition disabled:opacity-50 ${getActionButtonClasses(normalizedStatus, action.to)}`}
                                                    >
                                                        {actionLoadingId === actionKey ? 'Procesando...' : action.label}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {item.kind === 'shuttle' && normalizedStatus === 'processing' && item.paymentStatus !== 'paid' ? (
                                            <p className="text-xs text-amber-700 dark:text-amber-200">Verifica y registra el pago antes de confirmar el shuttle.</p>
                                        ) : null}
                                        <button
                                            type="button"
                                            onClick={() => toggleCard(item)}
                                            className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-left text-sm text-muted-foreground transition hover:border-cyan-400/30 hover:text-cyan-700 dark:border-white/10 dark:bg-white/5 dark:hover:text-cyan-100"
                                        >
                                            {isExpanded ? 'Ocultar detalle' : 'Ver detalle'}
                                        </button>

                                        <div className="rounded-2xl border border-border bg-card p-3 dark:border-white/10 dark:bg-white/[0.03]">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Correos al usuario</p>
                                                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${getEmailStatusClasses(item.emailStatus)}`}>
                                                    {getEmailStatusLabel(item.emailStatus)}
                                                </span>
                                            </div>
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {manualEmailActions.map((action) => {
                                                    const emailKey = `${item.kind}-${item.id}-${action.template}`;
                                                    const hasTestEmail = isTestEmail(item.customerEmail);
                                                    return (
                                                        <button
                                                            key={emailKey}
                                                            type="button"
                                                            onClick={() => action.template === 'payment_instructions'
                                                                ? setPaymentDraft({ key: itemKey, url: '', reviewed: false })
                                                                : sendCustomerEmail(item, action.template)}
                                                            disabled={Boolean(emailActionLoadingId) || authLoading || hasTestEmail || (action.template === 'payment_instructions' && !paymentQuote)}
                                                            title={hasTestEmail ? 'Esta reserva usa un correo de prueba. Usa un correo real para enviar.' : undefined}
                                                            className="min-w-[118px] rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-left text-sm leading-snug text-emerald-800 transition hover:border-emerald-400/40 disabled:opacity-50 dark:text-emerald-100"
                                                        >
                                                            {emailActionLoadingId === emailKey ? 'Enviando...' : action.label}
                                                        </button>
                                                    );
                                                })}
                                                {manualEmailActions.length === 0 ? (
                                                    <span className="text-sm text-muted-foreground">No hay correos sugeridos en este paso.</span>
                                                ) : null}
                                                {isTestEmail(item.customerEmail) ? (
                                                    <span className="text-sm text-amber-700 dark:text-amber-200">
                                                        Correo de prueba: usa un correo real para enviar.
                                                    </span>
                                                ) : null}
                                            </div>
                                            {normalizedStatus === 'processing' && canRequestRecurrentePayment(item.paymentStatus) && !paymentQuote ? (
                                                item.kind === 'tour' ? <div className="mt-3 space-y-3 rounded-xl border border-border bg-background p-3">
                                                    <label className="block text-sm font-medium">Total del servicio (GTQ, antes del 12% de tarjeta)
                                                        <input type="number" min="5" step="0.01" inputMode="decimal" value={quoteDraft.amount} onChange={event => setQuoteDrafts(previous => ({ ...previous, [item.id]: { amount: event.target.value, reviewed: false } }))} className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm" />
                                                    </label>
                                                    <label className="flex gap-2 text-sm"><input type="checkbox" checked={quoteDraft.reviewed} onChange={event => setQuoteDrafts(previous => ({ ...previous, [item.id]: { ...quoteDraft, reviewed: event.target.checked } }))} /> Confirmé disponibilidad y tarifa para este grupo.</label>
                                                    <button type="button" onClick={() => void saveTourQuote(item)} disabled={Boolean(quoteSaving) || !quoteDraft.reviewed || !Number.isFinite(Number(quoteDraft.amount)) || Number(quoteDraft.amount) < 5} className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm font-medium disabled:opacity-50">{quoteSaving === item.id ? 'Guardando…' : 'Guardar cotización'}</button>
                                                </div> : <p className="mt-2 text-xs text-amber-700 dark:text-amber-200">Define primero un precio exacto para esta reserva.</p>
                                            ) : null}
                                            {activePaymentDraft && paymentQuote && normalizedStatus === 'processing' && canRequestRecurrentePayment(item.paymentStatus) ? (
                                                <div className="mt-3 space-y-3 rounded-xl border border-emerald-400/25 bg-background p-3">
                                                    <div>
                                                        <p className="text-sm font-semibold text-foreground">Cobro mediante Recurrente</p>
                                                        <p className="mt-1 break-all text-xs text-muted-foreground">Destinatario: {item.customerEmail}</p>
                                                    </div>
                                                    <dl className="space-y-1 text-sm">
                                                        <div className="flex justify-between gap-2"><dt>Servicio</dt><dd>{formatMoney(paymentQuote.base)}</dd></div>
                                                        <div className="flex justify-between gap-2"><dt>Recargo ({RECURRENTE_CARD_FEE_PERCENT}%)</dt><dd>{formatMoney(paymentQuote.fee)}</dd></div>
                                                        <div className="flex justify-between gap-2 border-t border-border pt-2 font-semibold"><dt>Total a cobrar</dt><dd>{formatMoney(paymentQuote.total)} GTQ</dd></div>
                                                    </dl>
                                                    <a href="https://app.recurrente.com" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-cyan-700 underline dark:text-cyan-200">Crear enlace en Recurrente</a>
                                                    <label className="block text-xs text-muted-foreground">
                                                        Enlace de pago de esta reserva
                                                        <input type="url" value={activePaymentDraft.url}
                                                            onChange={(event) => setPaymentDraft({ ...activePaymentDraft, url: event.target.value, reviewed: false })}
                                                            placeholder="https://app.recurrente.com/s/..."
                                                            className="mt-1 w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
                                                            disabled={Boolean(emailActionLoadingId)} />
                                                    </label>
                                                    {activePaymentDraft.url && !reviewedPaymentUrl ? <p className="text-xs text-rose-600 dark:text-rose-200">Usa un enlace real de Nómada Fantasma o GuateRaw Travel, sin parámetros y no de prueba.</p> : null}
                                                    {reviewedPaymentUrl ? <a href={reviewedPaymentUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-cyan-700 underline dark:text-cyan-200">Verificar enlace y monto en Recurrente</a> : null}
                                                    {item.kind === 'shuttle' ? (
                                                        <div className="grid gap-2 sm:grid-cols-2">
                                                            <label className="text-xs text-muted-foreground">Hora de recogida confirmada (opcional)
                                                                <input type="time" value={activePaymentDraft.pickupTime ?? ''} onChange={event => setPaymentDraft({ ...activePaymentDraft, pickupTime: event.target.value, reviewed: false })}
                                                                    className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" />
                                                            </label>
                                                            <label className="text-xs text-muted-foreground">Conexión confirmada (opcional)
                                                                <input value={activePaymentDraft.connection ?? ''} maxLength={160} placeholder="Ej. Antigua · 15:00" onChange={event => setPaymentDraft({ ...activePaymentDraft, connection: event.target.value, reviewed: false })}
                                                                    className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" />
                                                            </label>
                                                            <label className="text-xs text-muted-foreground sm:col-span-2">Destino final (opcional)
                                                                <input value={activePaymentDraft.dropoff ?? ''} maxLength={160} onChange={event => setPaymentDraft({ ...activePaymentDraft, dropoff: event.target.value, reviewed: false })}
                                                                    className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" />
                                                            </label>
                                                        </div>
                                                    ) : null}
                                                    <label className="flex items-start gap-2 text-xs text-foreground">
                                                        <input type="checkbox" className="mt-0.5" checked={activePaymentDraft.reviewed}
                                                            disabled={!reviewedPaymentUrl || Boolean(emailActionLoadingId)}
                                                            onChange={(event) => setPaymentDraft({ ...activePaymentDraft, reviewed: event.target.checked })} />
                                                        Confirmé disponibilidad, destinatario, comercio y que el enlace cobra exactamente {formatMoney(paymentQuote.total)} GTQ una sola vez.
                                                    </label>
                                                    <div className="flex flex-wrap gap-2">
                                                        <button type="button" disabled={!reviewedPaymentUrl || !activePaymentDraft.reviewed || Boolean(emailActionLoadingId) || authLoading || isTestEmail(item.customerEmail)}
                                                            onClick={() => { if (reviewedPaymentUrl) void sendCustomerEmail(item, 'payment_instructions', { ...activePaymentDraft, url: reviewedPaymentUrl, amount: paymentQuote.total }); }}
                                                            className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-800 disabled:opacity-50 dark:text-emerald-100">
                                                            {emailActionLoadingId ? 'Procesando...' : item.kind === 'shuttle' ? 'Enviar revisión por correo' : 'Enviar enlace de pago'}
                                                        </button>
                                                        {item.kind === 'shuttle' ? <button type="button" disabled={!reviewedPaymentUrl || !activePaymentDraft.reviewed || Boolean(emailActionLoadingId) || authLoading || isTestEmail(item.customerEmail)}
                                                            onClick={() => { if (reviewedPaymentUrl) void preparePaymentReview(item, 'issue', { ...activePaymentDraft, url: reviewedPaymentUrl, amount: paymentQuote.total }); }}
                                                            className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm font-medium text-cyan-800 disabled:opacity-50 dark:text-cyan-100">Crear enlace privado sin correo</button> : null}
                                                        <button type="button" onClick={() => setPaymentDraft(null)} disabled={Boolean(emailActionLoadingId)} className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground">Cerrar</button>
                                                    </div>
                                                </div>
                                            ) : null}
                                            {item.kind === 'shuttle' && normalizedStatus === 'processing' && item.paymentStatus === 'payment_requested' ? (
                                                <div className="mt-3 space-y-2 rounded-xl border border-cyan-400/25 bg-cyan-500/5 p-3">
                                                    <p className="text-sm font-semibold">Revisión privada de reserva</p>
                                                    <p className="text-xs text-muted-foreground">Enlace personal con vigencia limitada para compartir por WhatsApp o correo.</p>
                                                    {activeReviewLink ? <div className="space-y-2">
                                                        <input readOnly value={activeReviewLink} onFocus={event => event.target.select()} aria-label="Enlace privado de revisión"
                                                            className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground" />
                                                        <div className="flex flex-wrap gap-2">
                                                            <button type="button" onClick={() => void copyReviewLink(activeReviewLink)} className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm font-semibold">Copiar enlace</button>
                                                            <a href={activeReviewLink} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-border px-3 py-2 text-sm">Abrir revisión</a>
                                                        </div>
                                                    </div> : <button type="button" disabled={Boolean(emailActionLoadingId) || authLoading} onClick={() => void preparePaymentReview(item, 'recover')}
                                                        className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm font-semibold disabled:opacity-50">Recuperar enlace privado</button>}
                                                </div>
                                            ) : null}
                                        </div>

                                        <div className="rounded-2xl border border-emerald-400/10 bg-emerald-500/[0.04] p-3">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Pago</p>
                                                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${getPaymentStatusClasses(item.paymentStatus)}`}>
                                                    {getPaymentStatusLabel(item.paymentStatus)}
                                                </span>
                                            </div>
                                            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                                                <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                    <p className="text-muted-foreground">Monto</p>
                                                    <p className="mt-1 font-medium text-foreground">
                                                        {formatMoney(item.paymentAmount ?? item.totalPrice) ?? 'Por confirmar'}
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                    <p className="text-muted-foreground">Método</p>
                                                    <p className="mt-1 font-medium text-foreground">{getPaymentMethodLabel(item.paymentMethod)}</p>
                                                </div>
                                            </div>
                                            {item.paymentConfirmedAt ? (
                                                <p className="mt-2 text-[11px] text-muted-foreground">
                                                    Confirmado: {formatTimestamp(item.paymentConfirmedAt)}
                                                </p>
                                            ) : null}
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {item.paymentStatus !== 'paid' && item.paymentStatus !== 'proof_received' && (!isLocalExperience || item.paymentStatus === 'payment_requested') ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => updatePaymentStatus(item, 'proof_received')}
                                                        disabled={Boolean(paymentActionLoadingId) || authLoading}
                                                        className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-3 py-2 text-left text-sm leading-snug text-violet-800 transition hover:border-violet-400/40 disabled:opacity-50 dark:text-violet-100"
                                                    >
                                                        {paymentActionLoadingId === `${item.kind}-${item.id}-proof_received` ? 'Guardando...' : 'Comprobante recibido'}
                                                    </button>
                                                ) : null}
                                                {item.paymentStatus !== 'paid' && (!isLocalExperience || ['payment_requested', 'proof_received'].includes(item.paymentStatus)) ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => { if (!isLocalExperience || window.confirm('¿Verificaste en Recurrente el pago de esta reserva por el importe exacto?')) void updatePaymentStatus(item, 'paid', isLocalExperience ? 'card' : undefined); }}
                                                        disabled={Boolean(paymentActionLoadingId) || authLoading}
                                                        className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-left text-sm leading-snug text-emerald-800 transition hover:border-emerald-400/40 disabled:opacity-50 dark:text-emerald-100"
                                                    >
                                                        {paymentActionLoadingId === `${item.kind}-${item.id}-paid` ? 'Guardando...' : 'Marcar pagado'}
                                                    </button>
                                                ) : null}
                                            </div>
                                        </div>

                                        <div className="rounded-2xl border border-cyan-400/10 bg-cyan-500/[0.04] p-3">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Proveedor</p>
                                                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${getProviderStatusClasses(item)}`}>
                                                    {getProviderStatusLabel(item)}
                                                </span>
                                            </div>
                                            <div className="mt-2 min-w-0">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {item.provider?.name || 'Sin proveedor asignado'}
                                                </p>
                                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                                    {item.provider?.email || 'Falta el correo del proveedor'}
                                                </p>
                                                {providerNotification ? (
                                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                                        Último envío: {getNotificationTemplateLabel(providerNotification.template)} · {providerNotification.recipient_email}
                                                    </p>
                                                ) : null}
                                            </div>
                                            {isInternalProviderEmail(item.provider?.email) ? (
                                                <p className="mt-2 text-xs text-amber-700 dark:text-amber-200">Este destinatario es de operaciones internas, no confirma que la agencia externa haya recibido la reserva. Contacta directamente a la agencia.</p>
                                            ) : null}
                                            <button
                                                type="button"
                                                onClick={() => sendProviderEmail(item, 'provider_confirmation')}
                                                disabled={!canSendProviderConfirmation || Boolean(emailActionLoadingId) || authLoading}
                                                className="mt-3 w-full rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-2 text-left text-sm text-cyan-800 transition hover:border-cyan-400/40 disabled:cursor-not-allowed disabled:opacity-50 dark:text-cyan-100"
                                            >
                                                {emailActionLoadingId === providerEmailKey
                                                    ? 'Enviando...'
                                                    : canSendProviderConfirmation
                                                        ? 'Reenviar confirmación al proveedor'
                                                        : isInternalProviderEmail(item.provider?.email)
                                                            ? 'Seguimiento manual con agencia'
                                                            : normalizedStatus === 'confirmed' || normalizedStatus === 'completed'
                                                                ? 'Falta el correo del proveedor'
                                                                : 'Se avisará al proveedor al confirmar'}
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2 text-xs">
                                            <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                <p className="text-muted-foreground">Intentos de correo</p>
                                                <p className="mt-1 font-medium text-foreground">{item.emailAttempts}</p>
                                            </div>
                                            <div className="rounded-xl border border-border bg-background/70 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                                                <p className="text-muted-foreground">Tipo</p>
                                                <p className={`mt-1 inline-flex rounded-full border px-2 py-0.5 font-medium ${kindTheme.chip}`}>
                                                    {getKindLabel(item.kind)}
                                                </p>
                                            </div>
                                        </div>

                                        {item.emailLastError ? (
                                            <p className="text-xs text-rose-400">{item.emailLastError}</p>
                                        ) : null}
                                    </aside>
                                </div>

                                {isExpanded ? (
                                    <div className="space-y-4 border-t border-border p-4 pt-4 sm:p-5 sm:pt-4 dark:border-white/10">
                                        <div className="min-w-0 space-y-4">
                                                <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
                                                    <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Siguiente paso</p>
                                                        <p className="mt-1 text-sm text-muted-foreground">{getChecklist(normalizedStatus)}</p>
                                                    </div>
                                                    <div className="rounded-xl border border-border bg-background px-3 py-2.5 dark:border-white/10 dark:bg-background/40">
                                                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Registro del caso</p>
                                                        <div className="mt-2">{renderQualityBadge(normalizedStatus, item.adminNotes)}</div>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                                                    <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                        Creada: {formatTimestamp(item.createdAt)}
                                                    </span>
                                                    {normalizedStatus === 'confirmed' ? (
                                                        <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                            Confirmado: {item.confirmedAt ? formatTimestamp(item.confirmedAt) : 'Pendiente'}
                                                        </span>
                                                    ) : null}
                                                    {normalizedStatus === 'cancelled' ? (
                                                        <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                            Cancelado: {item.cancelledAt ? formatTimestamp(item.cancelledAt) : 'Pendiente'}
                                                        </span>
                                                    ) : null}
                                                    {normalizedStatus === 'completed' ? (
                                                        <span className="inline-flex items-center rounded-full border border-border bg-background/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                                                            Servicio cerrado: {item.confirmedAt ? formatTimestamp(item.confirmedAt) : 'Sin registro'}
                                                        </span>
                                                    ) : null}
                                                </div>

                                                {(normalizedStatus === 'confirmed' ||
                                                    normalizedStatus === 'cancelled' ||
                                                    normalizedStatus === 'completed') ? (
                                                    <div className="rounded-xl border border-border bg-background p-3 dark:border-white/10 dark:bg-background/40">
                                                        <div className="flex items-center justify-between gap-3">
                                                            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Nota interna</p>
                                                            {item.adminNotes && item.adminNotes.length > 110 ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => toggleNote(item)}
                                                                    className="text-xs text-cyan-700 transition hover:text-cyan-600 dark:text-cyan-300 dark:hover:text-cyan-200"
                                                                >
                                                                    {expandedNotes[itemKey] ? 'Ver menos' : 'Ver mas'}
                                                                </button>
                                                            ) : null}
                                                        </div>
                                                        <p className="mt-2 text-sm text-muted-foreground">
                                                            {item.adminNotes
                                                                ? (expandedNotes[itemKey] ? getReadableAdminNote(item.adminNotes) || 'Sin nota interna registrada.' : getNotePreview(item.adminNotes))
                                                                : 'Sin nota interna relevante.'}
                                                        </p>
                                                    </div>
                                                ) : null}
                                        </div>

                                        <section className="rounded-2xl border border-border bg-background p-3.5 dark:border-white/10 dark:bg-background/40">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Notificaciones</p>
                                                <span className="text-[11px] text-muted-foreground">
                                                    {notifications.length} registro{notifications.length === 1 ? '' : 's'}
                                                </span>
                                            </div>
                                            <div className="mt-3 grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
                                                {notifications.length > 0 ? notifications.slice(0, 6).map((notification) => (
                                                    <div
                                                        key={notification.id}
                                                        className="rounded-xl border border-border bg-card px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
                                                    >
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className={`rounded-full border px-2 py-0.5 ${getNotificationStatusClasses(notification.delivery_status)}`}>
                                                                {notification.delivery_status === 'sent' ? 'Enviado' : 'Falló'}
                                                            </span>
                                                            <span className="rounded-full border border-border bg-background/70 px-2 py-0.5 text-muted-foreground dark:border-white/10 dark:bg-black/10">
                                                                {getNotificationRecipientLabel(notification.recipient_type)}
                                                            </span>
                                                            <span className="text-foreground/90">{getNotificationTemplateLabel(notification.template)}</span>
                                                        </div>
                                                        <p className="mt-1 break-all text-muted-foreground">{notification.recipient_email}</p>
                                                    </div>
                                                )) : (
                                                    <span className="text-sm text-muted-foreground">Aún no hay trazabilidad registrada.</span>
                                                )}
                                            </div>
                                        </section>

                                        <section className="rounded-2xl border border-fuchsia-400/10 bg-fuchsia-500/[0.035] p-3.5">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Correos programados</p>
                                                <span className="text-[11px] text-muted-foreground">
                                                    {notificationJobs.length} correo{notificationJobs.length === 1 ? '' : 's'}
                                                </span>
                                            </div>
                                            <div className="mt-3 grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
                                                {notificationJobs.length > 0 ? notificationJobs.slice(0, 6).map((job) => (
                                                    <div
                                                        key={job.id}
                                                        className="rounded-xl border border-border bg-card px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
                                                    >
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className={`rounded-full border px-2 py-0.5 ${getNotificationJobStatusClasses(job.status)}`}>
                                                                {getNotificationJobStatusLabel(job.status)}
                                                            </span>
                                                            <span className="rounded-full border border-border bg-background/70 px-2 py-0.5 text-muted-foreground dark:border-white/10 dark:bg-black/10">
                                                                {getNotificationRecipientLabel(job.recipient_type)}
                                                            </span>
                                                            <span className="text-foreground/90">{getNotificationTemplateLabel(job.template)}</span>
                                                        </div>
                                                        <p className="mt-1 break-all text-muted-foreground">{job.recipient_email}</p>
                                                        <p className="mt-1 text-[11px] text-muted-foreground">
                                                            Intentos {job.attempts}/{job.max_attempts} · próximo {formatTimestamp(job.scheduled_at)}
                                                        </p>
                                                        {job.last_error ? (
                                                            <p className="mt-1 text-[11px] text-rose-700 dark:text-rose-300">{job.last_error}</p>
                                                        ) : null}
                                                    </div>
                                                )) : (
                                                    <span className="text-sm text-muted-foreground">Aún no hay correos programados registrados.</span>
                                                )}
                                            </div>
                                        </section>
                                    </div>
                                ) : null}
                            </div>
                        </article>
                    );
                })}

                {!loading && filteredItems.length === 0 ? (
                    <div className="rounded-2xl border p-8 text-center text-muted-foreground">
                        Sin reservas para mostrar.
                    </div>
                ) : null}
            </div>

            <TransitionModal
                isOpen={modal.isOpen}
                onClose={() => setModal(prev => ({ ...prev, isOpen: false }))}
                onConfirm={(note) => {
                    if (modal.item && modal.nextStatus) {
                        executeStatusUpdate(modal.item, modal.nextStatus, note);
                    }
                }}
                title={modal.title}
                description={modal.description}
                confirmLabel={modal.confirmLabel}
                status={modal.modalStatus}
                showNoteInput={modal.showNoteInput}
                initialNote={modal.initialNote}
                isLoading={!!actionLoadingId}
                noteRequired={modal.noteRequired}
                noteMinLength={modal.noteMinLength}
                noteHelper={modal.noteHelper}
            />
        </div>
    );
}
