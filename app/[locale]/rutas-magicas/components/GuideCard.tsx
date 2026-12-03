'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { MessageCircle, Globe, Compass, MapPin } from 'lucide-react';
import { Guide } from '../lago-atitlan/data';
import BookingModal from './BookingModal';
import { trackEvent } from '../../../lib/analytics';
import { useTranslations } from 'next-intl';

interface GuideCardProps {
    guide: Guide & { townName?: string };
}

function buildGuideServiceOptions(guide: Guide): Array<{
    id: string;
    title: string;
    priceLabel?: string | null;
    description?: string | null;
}> {
    if (guide.services && guide.services.length > 0) {
        return guide.services;
    }

    return guide.specialties.map((specialty, index) => {
        const match = specialty.match(/^(.*?)\s*\((Q[^)]+)\)\s*$/i);
        if (!match) {
            return {
                id: `legacy-${guide.id}-${index}`,
                title: specialty,
                priceLabel: null,
                description: null,
            };
        }

        return {
            id: `legacy-${guide.id}-${index}`,
            title: match[1].trim(),
            priceLabel: match[2].trim(),
            description: null,
        };
    });
}

const GuideCard: React.FC<GuideCardProps> = ({ guide }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const t = useTranslations('GuideCard');
    const requestBookingLabel = t.has('requestBooking') ? t('requestBooking') : 'Request booking';
    const bookingNoteLabel = t.has('bookingNoteLabel') ? t('bookingNoteLabel') : 'How it works';
    const bookingNote = t.has('bookingNote')
        ? t('bookingNote')
        : 'We review availability with the guide and then confirm payment and final logistics by email.';
    const services = buildGuideServiceOptions(guide);

    const handleOpenBooking = (e: React.MouseEvent) => {
        e.preventDefault();
        trackEvent('open_booking_modal', { guide: guide.name });
        setIsModalOpen(true);
    };

    return (
        <>
            <article className="relative overflow-hidden rounded-[24px] border border-border/80 bg-card text-foreground">
                <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-8">
                    <div>
                        <div className="flex items-start gap-4 sm:gap-5">
                            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-border/80 bg-muted sm:h-28 sm:w-28">
                                {guide.photo && guide.photo !== '/images/guides/default-avatar.svg' ? (
                                    <Image src={guide.photo} alt="" fill sizes="112px" className="object-cover" />
                                ) : (
                                    <div aria-hidden="true" className="grid h-full w-full place-items-center bg-gradient-to-br from-primary/15 to-accent/10 text-3xl font-semibold text-primary">{guide.name.charAt(0)}</div>
                                )}
                            </div>
                            <div className="min-w-0">
                                {guide.townName && <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-primary" />{guide.townName}</p>}
                                <h3 className="break-words text-[clamp(1.5rem,3vw,2.1rem)] font-semibold leading-tight tracking-[-0.04em]">{guide.name}</h3>
                                {guide.languages.length > 0 && <div className="mt-3 flex flex-wrap items-start gap-2 text-xs leading-relaxed text-muted-foreground"><Globe aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span><span className="font-medium text-foreground">{t('languages')}:</span> {guide.languages.join(', ')}</span></div>}
                            </div>
                        </div>
                        {guide.bio && <p className="mt-5 max-w-[60ch] text-sm leading-[1.8] text-muted-foreground sm:text-base">{guide.bio}</p>}
                    </div>
                    <div className="min-w-0 rounded-2xl border border-border/70 bg-background/40 p-4 sm:p-5">
                        <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground"><Compass aria-hidden="true" className="h-4 w-4 text-primary" />{t('specialties')}</h4>
                        <ul className="divide-y divide-border/60">
                            {services.map(service => (
                                <li key={service.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                                    <div className="min-w-0 flex-1 basis-[10rem]">
                                        <p className="text-sm font-medium leading-relaxed text-foreground">{service.title}</p>
                                        {service.description && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{service.description}</p>}
                                    </div>
                                    {service.priceLabel && <span className="shrink-0 text-sm font-medium tabular-nums text-foreground">{service.priceLabel}</span>}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
                <div className="flex flex-col items-start justify-between gap-4 border-t border-border/70 bg-background/30 p-5 sm:p-6 lg:flex-row lg:items-center">
                    <div className="max-w-2xl">
                        <p className="text-sm font-semibold text-foreground">{bookingNoteLabel}</p>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{bookingNote}</p>
                    </div>
                    <button type="button" onClick={handleOpenBooking} className="inline-flex min-h-[48px] w-full shrink-0 items-center justify-center gap-2 rounded-full border border-[#a9eaf0] bg-[#97e5ec] px-6 text-sm font-semibold text-[#080f13] transition-colors hover:bg-[#b4eef0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none sm:w-auto">
                        <MessageCircle aria-hidden="true" className="h-4 w-4 shrink-0" />{requestBookingLabel}
                    </button>
                </div>
            </article>

            <BookingModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                guideId={guide.id}
                guideName={guide.name}
                guidePhone={guide.contact}
                guideTown={guide.townName}
                services={services}
            />
        </>
    );
};

export default GuideCard;
