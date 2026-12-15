"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import styles from "./HomeJourney.module.css";

export type JourneyTown = {
  slug: string;
  title: string;
  summary: string;
  image: string;
};

export type JourneyLabels = {
  choose: string;
  lakeTitle: string;
  lakeSummary: string;
  explore: string;
  allDestinations: string;
  onMap: string;
};

export default function HomeJourney({
  locale,
  towns,
  labels,
  pending = false,
}: {
  locale: string;
  towns: JourneyTown[];
  labels: JourneyLabels;
  pending?: boolean;
}) {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const selected = towns.find(town => town.slug === selectedSlug) ?? towns[0];
  const destination = selected
    ? "/" + locale + "/rutas-magicas/lago-atitlan/" + selected.slug + "#town-exploration"
    : "/" + locale + "/rutas-magicas/lago-atitlan";
  const mapHref = "/" + locale + "/mapa?town=" + (selected?.slug ?? "san-pedro");

  return (
    <div className={styles.journey} data-home-journey aria-busy={pending}>
      <div className={styles.selector}>
        <span className={styles.choose} id="nf-journey-choose">{labels.choose}</span>
        <div className={styles.options} role="group" aria-labelledby="nf-journey-choose">
          {towns.length > 0 ? towns.map((town, index) => (
            <button
              key={town.slug}
              type="button"
              aria-label={town.title}
              aria-pressed={selected?.slug === town.slug}
              aria-controls="nf-journey-destination"
              data-town-choice={town.slug}
              onClick={() => setSelectedSlug(town.slug)}
              className={styles.option}
            >
              <span aria-hidden="true" className={styles.number}>{String(index + 1).padStart(2, "0")}</span>
              <span className={styles.fullName}>{town.title}</span>
              <span className={styles.shortName}>{town.title.replace(/\s+La Laguna$/i, "")}</span>
              <span aria-hidden="true" className={styles.dot} />
            </button>
          )) : <span className={styles.lakeLabel}>{labels.lakeTitle}</span>}
        </div>
      </div>

      <div className={styles.scene} id="nf-journey-destination" data-selected-town={selected?.slug ?? ""}>
        <div className={styles.landscape} aria-hidden="true">
          <Image
            key={selected?.image ?? "lake"}
            src={selected?.image || "/images/rutas/atitlan.jpg"}
            alt=""
            fill
            sizes="(min-width: 1440px) 1376px, (min-width: 640px) calc(100vw - 64px), calc(100vw - 32px)"
            className={styles.photo}
          />
        </div>
        <div className={styles.scrim} aria-hidden="true" />
        <div className={styles.contours} aria-hidden="true">
          <svg viewBox="0 0 480 480" fill="none">
            {[100, 145, 190, 235].map(radius => (
              <circle key={radius} cx="240" cy="240" r={radius} />
            ))}
            <path d="M240 0v480M0 240h480" strokeDasharray="2 12" />
          </svg>
        </div>
        <div className={styles.sceneTop} aria-hidden="true">
          <span><span className={styles.signal} /> Atitlán · Guatemala</span>
          <span>{selected ? String(towns.indexOf(selected) + 1).padStart(2, "0") + " / " + String(towns.length).padStart(2, "0") : "14° N · 91° W"}</span>
        </div>
        <div className={styles.details}>
          <div aria-live="polite" aria-atomic="true">
            <h3>{selected?.title ?? labels.lakeTitle}</h3>
            <p>{selected?.summary ?? labels.lakeSummary}</p>
          </div>
          <div className={styles.actions}>
            <Link href={destination} className={styles.primary} data-journey-explore>
              {labels.explore}<ArrowUpRight aria-hidden="true" size={17} />
            </Link>
            <Link href={mapHref} className={styles.mapLink} data-journey-map>
              <MapPin aria-hidden="true" size={16} />{labels.onMap}
            </Link>
          </div>
        </div>
      </div>
      <Link href={"/" + locale + "/rutas-magicas"} className={styles.allDestinations}>
        {labels.allDestinations}<ArrowUpRight aria-hidden="true" size={16} />
      </Link>
    </div>
  );
}
