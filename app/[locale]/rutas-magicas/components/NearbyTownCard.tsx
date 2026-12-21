'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { ArrowRight, MapPin } from 'lucide-react';

interface NearbyTownCardProps {
  town: {
    id: string;
    title: string;
    slug: string;
    summary: string;
    coverImage: string;
  };
  locale: string;
}

export default function NearbyTownCard({ town, locale }: NearbyTownCardProps) {
  const t = useTranslations('Data.routes');
  const tTown = useTranslations('Town');

  const title = t.has(`${town.slug}.title`) ? t(`${town.slug}.title`) : town.title;
  const summary = t.has(`${town.slug}.summary`) ? t(`${town.slug}.summary`) : town.summary;
  const viewMoreLabel = tTown('viewMore').replace(/\s*→\s*$/, '');

  return (
    <Link
      href={`/${locale}/rutas-magicas/lago-atitlan/${town.slug}`}
      prefetch={false}
      className="group relative flex min-h-[300px] overflow-hidden rounded-[24px] border border-white/10 bg-gray-950 shadow-sm outline-none transition duration-300 motion-safe:hover:-translate-y-0.5 hover:border-cyan-300/40 hover:shadow-md focus-visible:ring-2 focus-visible:ring-cyan-300/70 motion-safe:active:scale-[0.99] motion-reduce:transition-none sm:min-h-[340px]"
    >
      <Image src={town.coverImage?.trim() || "/images/placeholder.svg"} alt="" fill sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw" className="object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-[1.035]" />
      <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/45 to-gray-950/5" aria-hidden="true" />
      <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-gray-950/95 to-transparent" aria-hidden="true" />

      <div className="relative z-10 flex min-h-full w-full flex-col justify-end p-5 sm:p-6">
        <div className="mb-3 inline-flex w-fit items-center rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/85 backdrop-blur-md">
          <MapPin className="mr-1.5 h-3.5 w-3.5 text-cyan-300" />
          {locale === 'es' ? 'Lago de Atitlán' : 'Lake Atitlán'}
        </div>

        <h3 className="max-w-[18rem] text-2xl font-semibold leading-tight text-white drop-shadow-sm">
          {title}
        </h3>

        <p className="mt-3 max-w-[28rem] text-sm leading-6 text-white/80 ">
          {summary}
        </p>

        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
          <span className="text-sm font-semibold text-cyan-200">
            {viewMoreLabel}
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-cyan-100 backdrop-blur-md transition duration-300 motion-safe:group-hover:translate-x-1 group-hover:border-cyan-200/50 group-hover:bg-cyan-300/15">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}
