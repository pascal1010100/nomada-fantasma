import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowUpRight, Bus, Compass, Map } from "lucide-react";

export default async function HomeConversionSections({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "HomeConversion" });
  const services = [
    { key: "tours", icon: Compass, href: `/${locale}/rutas-magicas` },
    { key: "shuttles", icon: Bus, href: `/${locale}/shuttles` },
    { key: "map", icon: Map, href: `/${locale}/mapa?town=san-pedro` },
  ];
  return (
    <section aria-labelledby="nf-discovery-title" className="mx-auto mb-24 mt-0 max-w-[1440px] px-4 sm:px-6 lg:px-8">
      <div aria-hidden="true" className="mx-auto h-16 w-px bg-gradient-to-b from-primary/50 to-transparent sm:h-24" />
      <div className="relative isolate overflow-hidden rounded-[28px] bg-[#091221] text-white">
        <Image src="/images/rutas/atitlan.jpg" alt="" fill sizes="(min-width: 1440px) 1376px, 100vw" className="object-cover object-center" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[#091221]/80 via-[#091221]/25 to-[#091221]" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#091221]/85 via-transparent to-transparent" />
        <div className="relative px-6 pb-8 pt-12 sm:px-12 sm:pt-20 lg:px-16 lg:pt-24">
          <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-[0.2em] text-[#b4eef0]">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#b4eef0]" />
            Atitlán · Guatemala
          </div>
          <h2 id="nf-discovery-title" className="mt-6 max-w-3xl text-[clamp(2.4rem,6vw,5.5rem)] font-semibold leading-[1.02] tracking-[-0.055em]">{t("quick.title")}</h2>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-white/90 sm:text-lg">{t("quick.desc")}</p>
          <div className="mt-16 divide-y divide-white/20 border-y border-white/20 sm:mt-32">
            {services.map(({ key, icon: Icon, href }, index) => (
              <Link key={key} href={href} className="group relative grid min-h-[100px] grid-cols-[auto_1fr_auto] items-center gap-4 py-5 text-white transition-colors hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b4eef0] motion-reduce:transition-none sm:gap-8 sm:px-4 lg:grid-cols-[auto_1fr_1fr_auto]">
                <span className="flex items-center gap-3 text-[#b4eef0]">
                  <span className="hidden font-mono text-xs sm:inline">{String(index + 1).padStart(2, "0")}</span>
                  <Icon aria-hidden="true" className="h-6 w-6 shrink-0" />
                </span>
                <span>
                  <span className="block text-xl font-semibold tracking-tight sm:text-3xl">{t(`quick.cards.${key}.title`)}</span>
                  <span className="mt-2 block text-sm leading-relaxed text-white/80 lg:hidden">{t(`quick.cards.${key}.desc`)}</span>
                </span>
                <span className="hidden max-w-sm text-sm leading-relaxed text-white/80 lg:block">{t(`quick.cards.${key}.desc`)}</span>
                <span className="flex items-center gap-3 text-[#b4eef0]">
                  <span className="hidden text-sm font-medium xl:inline">{t(`quick.cards.${key}.cta`)}</span>
                  <ArrowUpRight aria-hidden="true" className="h-6 w-6 transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 motion-reduce:transform-none motion-reduce:transition-none" />
                </span>
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-[#b4eef0] transition-transform duration-500 group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
