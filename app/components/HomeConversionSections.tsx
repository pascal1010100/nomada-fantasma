import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { getActiveTownsFromDB } from "@/app/lib/supabase/towns";
import { getActiveToursFromDB } from "@/app/lib/supabase/tours";
import { getTourCoverImage } from "@/app/lib/tours";
import HomeJourney, { type JourneyLabels } from "./HomeJourney";

async function ActiveDestinations({ locale, labels }: { locale: string; labels: JourneyLabels }) {
  const configured = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY;
  const [towns, tours] = configured ? await Promise.all([getActiveTownsFromDB(), getActiveToursFromDB()]) : [[], []];
  const [td, tt] = await Promise.all([
    getTranslations({ locale, namespace: "Data.routes" }),
    getTranslations({ locale, namespace: "Data.tours" }),
  ]);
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
      image: town.slug === "san-pedro" ? "/images/rutas/atitlan.jpg" : town.cover_image || "/images/rutas/atitlan.jpg",
      experiences: tours.filter(tour => tour.pueblo_slug === town.slug && tour.is_active && /^[a-z0-9-]+$/i.test(tour.slug ?? ""))
        .sort((a, b) => Number(Boolean(b.slug?.includes("indian-nose"))) - Number(Boolean(a.slug?.includes("indian-nose"))))
        .slice(0, 2).map(tour => ({
          slug: tour.slug!,
          title: tt.has(tour.slug + ".shortTitle") ? tt(tour.slug + ".shortTitle") : tt.has(tour.slug + ".title") ? tt(tour.slug + ".title") : (tt.has(tour.slug + ".name") ? tt(tour.slug + ".name") : (locale === "en" ? tour.title_en || tour.title : tour.title)),
          image: getTourCoverImage(tour),
          duration: tour.duration_hours ? new Intl.NumberFormat(locale).format(tour.duration_hours) + " h" : "",
          price: tour.price_min ?? null,
        })),
    }));
  return <HomeJourney locale={locale} towns={selectedTowns} labels={labels} />;
}

export default async function HomeConversionSections({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "HomeConversion.journey" });
  const labels: JourneyLabels = {
    choose: t("choose"), lakeTitle: t("lakeTitle"), lakeSummary: t("lakeSummary"), explore: t("explore"),
    allDestinations: t("allDestinations"), onMap: t("onMap"), eyebrow: t("eyebrow"), title: t("title"), intro: t("description"),
    scroll: t("scroll"), navigation: t("navigation"), chapters: [t("place"), t("experience"), t("movement")],
    experienceTitle: t("experienceTitle"), experienceCopy: t("experienceCopy"), emptyExperiences: t("emptyExperiences"),
    meetTown: t("meetTown"), from: t("from"), moveTitle: t("moveTitle"), moveCopy: t("moveCopy"),
    transportTitle: t("transportTitle"), transportCopy: t("transportCopy"), mapTitle: t("mapTitle"), mapCopy: t("mapCopy"),
    pause: t("pause"), play: t("play"),
  };
  return (
    <section aria-labelledby="nf-discovery-title" className="relative isolate">
      <Suspense fallback={<HomeJourney locale={locale} towns={[]} labels={labels} pending />}>
        <ActiveDestinations locale={locale} labels={labels} />
      </Suspense>
    </section>
  );
}
