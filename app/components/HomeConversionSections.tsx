import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Bus, Map, ArrowUpRight } from "lucide-react";
import { getActiveTownsFromDB } from "@/app/lib/supabase/towns";
import HomeJourney, { type JourneyLabels } from "./HomeJourney";

async function ActiveDestinations({ locale, labels }: { locale: string; labels: JourneyLabels }) {
  // Keep catalog access on the server and never serialize guides or contact data.
  // Local/CI builds without credentials render the useful lake overview.
  const towns = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ? await getActiveTownsFromDB()
    : [];
  const td = await getTranslations({ locale, namespace: "Data.routes" });
  const order = ["san-pedro", "san-juan", "san-marcos"];
  const selectedTowns = towns
    .filter(town => town.is_active && /^[a-z0-9-]+$/.test(town.slug))
    .sort((a, b) => {
      const priority = (slug: string) => order.includes(slug) ? order.indexOf(slug) : order.length;
      return priority(a.slug) - priority(b.slug);
    })
    .slice(0, 3)
    .map(town => ({
      slug: town.slug,
      title: td.has(town.slug + ".title") ? td(town.slug + ".title") : town.title,
      summary: td.has(town.slug + ".summary") ? td(town.slug + ".summary") : (locale === "es" ? town.summary : labels.lakeSummary),
      image: town.cover_image || "/images/rutas/atitlan.jpg",
    }));

  return <HomeJourney locale={locale} towns={selectedTowns} labels={labels} />;
}

export default async function HomeConversionSections({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "HomeConversion" });
  const labels: JourneyLabels = {
    choose: t("journey.choose"),
    lakeTitle: t("journey.lakeTitle"),
    lakeSummary: t("journey.lakeSummary"),
    explore: t("journey.explore"),
    allDestinations: t("journey.allDestinations"),
    onMap: t("journey.onMap"),
  };
  const utilities = [
    { key: "shuttles", icon: Bus, href: "/" + locale + "/shuttles" },
    { key: "map", icon: Map, href: "/" + locale + "/mapa?town=san-pedro" },
  ];

  return (
    <section aria-labelledby="nf-discovery-title" className="relative isolate mx-auto mb-12 max-w-[1440px] px-4 sm:px-6 lg:px-8">
      <div aria-hidden="true" className="pointer-events-none mx-auto flex h-20 w-px flex-col items-center justify-end bg-gradient-to-b from-primary/5 via-primary/40 to-primary/60 sm:h-24">
        <span className="mb-0 h-2 w-2 shrink-0 rounded-full bg-primary ring-4 ring-primary/10" />
      </div>
      <div className="mb-5 mt-8 grid gap-3 lg:grid-cols-[1.2fr_1fr] lg:items-end sm:mt-10">
        <div>
          <p className="mb-3 text-[10px] font-medium uppercase tracking-[0.18em] text-primary">{t("journey.eyebrow")}</p>
          <h2 id="nf-discovery-title" className="max-w-2xl text-[clamp(2rem,4vw,3.5rem)] font-semibold leading-[1.08] tracking-[-0.045em] text-foreground">
            {t("journey.title")}
          </h2>
        </div>
        <p className="max-w-md text-base leading-relaxed text-muted-foreground lg:justify-self-end">{t("journey.description")}</p>
      </div>

      <Suspense fallback={<HomeJourney locale={locale} towns={[]} labels={labels} pending />}>
        <ActiveDestinations locale={locale} labels={labels} />
      </Suspense>

      <div className="relative mt-5 pt-8 sm:mt-8 sm:pt-10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-primary/15 to-transparent" />
        <p className="mb-4 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">{t("journey.next")}</p>
        <nav aria-label={t("journey.tools")} data-home-utilities className="grid gap-3 md:grid-cols-2">
          {utilities.map(({ key, icon: Icon, href }) => (
            <Link key={key} href={href} className="group flex min-w-0 items-center gap-4 rounded-[20px] border border-border/80 bg-card/60 p-5 transition-colors hover:border-primary/50 hover:bg-card hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none sm:p-6">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-primary/20 bg-primary/5 text-primary"><Icon aria-hidden="true" className="h-5 w-5" /></span>
              <div className="min-w-0">
                <h3 className="text-lg font-semibold tracking-[-0.03em] text-foreground">{t("quick.cards." + key + ".title")}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("quick.cards." + key + ".desc")}</p>
              </div>
              <ArrowUpRight aria-hidden="true" className="ml-auto h-5 w-5 shrink-0 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
