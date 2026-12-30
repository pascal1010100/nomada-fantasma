import Link from "next/link";
import { ArrowUpRight, Ghost, Mail, MapPin, MessageCircle } from "lucide-react";
import { CONTACT_INFO } from "@/app/lib/constants";
import { getTranslations } from "next-intl/server";
import { AnalyticsPreferencesButton } from "../analytics/AnalyticsConsent";
import InstagramLink from "../ui/InstagramLink";

export default async function Footer({ locale }: { locale: string }) {
  const [t, nav] = await Promise.all([
    getTranslations({ locale, namespace: "Footer" }),
    getTranslations({ locale, namespace: "Navigation" }),
  ]);
  const links = [
    { href: "/rutas-magicas", label: nav("routes") },
    { href: "/shuttles", label: nav("shuttles") },
    { href: "/mapa", label: nav("map") },
    { href: "/sobre-nosotros", label: nav("about") },
    { href: "/contacto", label: t("contact") },
    { href: "/privacidad", label: locale === "es" ? "Privacidad" : "Privacy" },
  ];

  return (
    <footer className="mx-auto mt-16 max-w-[1440px] px-4 pb-24 sm:px-6 lg:px-8">
      <div className="relative isolate overflow-hidden rounded-[24px] border border-border/80 bg-card/70 px-6 py-8 sm:px-10 sm:py-10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_100%_0%,hsl(var(--primary)/0.07),transparent_55%)]" />
        <div className="relative grid gap-8 md:grid-cols-[1fr_auto] md:items-start">
          <div className="min-w-0">
            <Link href={`/${locale}`} className="group inline-flex items-center gap-3 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary/20 bg-background/70 text-primary">
                <Ghost aria-hidden="true" className="h-5 w-5" />
              </span>
              <span className="text-lg font-semibold tracking-[-0.04em] text-foreground">{nav("brandName")}</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">{locale === "es" ? "Explora Atitlán con conocimiento local. Te acompañamos desde la primera consulta hasta la coordinación de tu viaje." : "Explore Atitlán with local knowledge. We help from your first inquiry through coordinating your trip."}</p>
            <div className="mt-4 inline-flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>Atitlán · Guatemala</span>
            </div>
          </div>
          <div className="flex flex-col gap-4"><nav aria-label={locale === "es" ? "Enlaces del pie de página" : "Footer links"}>
            <ul className="grid grid-cols-1 gap-x-8 gap-y-1 min-[380px]:grid-cols-2">
              {links.map(link => (
                <li key={link.href}>
                  <Link href={`/${locale}${link.href}`} className="group inline-flex min-h-[44px] items-center gap-2 rounded-md text-sm text-foreground/85 transition-colors hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none">
                    {link.label}
                    <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav><a href={CONTACT_INFO.whatsappLink} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary/25 px-4 text-sm font-medium text-primary transition-colors hover:bg-primary/10"><MessageCircle aria-hidden="true" className="h-4 w-4"/>{locale === "es" ? "Habla con nosotros" : "Talk to us"}</a></div>
        </div>
        <div className="relative mt-8 flex flex-col gap-3 border-t border-border/70 pt-5 text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <span>{t("rights", { year: new Date().getFullYear() })}</span>
          <InstagramLink locale={locale} />
          {process.env.VERCEL_ENV !== undefined && <AnalyticsPreferencesButton locale={locale} />}
          <a href={`mailto:${CONTACT_INFO.email}`} className="inline-flex min-h-[44px] items-center gap-2 break-all rounded-md text-foreground/85 transition-colors hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none">
            <Mail aria-hidden="true" className="h-4 w-4 shrink-0" />
            {CONTACT_INFO.email}
          </a>
        </div>
      </div>
    </footer>
  );
}
