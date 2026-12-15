"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Bus, Clock3, MapPin, Pause, Play } from "lucide-react";
import HomeLandscape from "./HomeLandscape";
import styles from "./HomeJourney.module.css";

export type JourneyExperience = { slug: string; title: string; image: string; duration: string; price: number | null };
export type JourneyTown = { slug: string; title: string; summary: string; image: string; experiences?: JourneyExperience[] };
export type JourneyLabels = {
  choose: string; lakeTitle: string; lakeSummary: string; explore: string; allDestinations: string; onMap: string;
  eyebrow: string; title: string; intro: string; scroll: string; navigation: string;
  chapters: [string, string, string]; experienceTitle: string; experienceCopy: string;
  emptyExperiences: string; meetTown: string; from: string; moveTitle: string; moveCopy: string;
  transportTitle: string; transportCopy: string; mapTitle: string; mapCopy: string; pause: string; play: string;
};

export default function HomeJourney({ locale, towns, labels, pending = false }: {
  locale: string; towns: JourneyTown[]; labels: JourneyLabels; pending?: boolean;
}) {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [chapter, setChapter] = useState(0);
  const [paused, setPaused] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const selected = towns.find(town => town.slug === selectedSlug) ?? towns[0];
  const experiences = selected?.experiences ?? [];
  const townHref = "/" + locale + "/rutas-magicas/lago-atitlan" + (selected ? "/" + selected.slug : "");
  const destination = townHref + (selected ? "#town-exploration" : "");
  const mapHref = "/" + locale + "/mapa?town=" + (selected?.slug ?? "san-pedro");
  const image = chapter === 1 && experiences[0]?.image ? experiences[0].image : selected?.image || "/images/rutas/atitlan.jpg";

  useEffect(() => {
    const element = root.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) setChapter(Number((entry.target as HTMLElement).dataset.chapter)); });
    }, { rootMargin: "-25% 0px -45% 0px", threshold: 0 });
    element.querySelectorAll("[data-chapter]").forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  function visitChapter(index: number) {
    setChapter(index);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("nf-journey-chapter-" + index)?.scrollIntoView({ behavior: reduce ? "instant" : "smooth", block: "start" });
  }

  return (
    <div ref={root} className={styles.journey} data-home-journey aria-busy={pending}>
      <div className={styles.entrance}>
        <div className={styles.signalLine} aria-hidden="true"><span /></div>
        <p className={styles.eyebrow}>{labels.eyebrow}</p>
        <h2 id="nf-discovery-title">{labels.title}</h2>
        <p className={styles.intro}>{labels.intro}</p>
        <a href="#nf-journey-chapter-0" className={styles.scrollCue}>{labels.scroll}<ArrowDown aria-hidden="true" size={15} /></a>
      </div>

      <div className={styles.expedition} id="nf-journey-destination" data-selected-town={selected?.slug ?? ""} data-active-chapter={chapter}>
        <div className={styles.scene}>
          <HomeLandscape image={image} chapter={chapter} paused={paused} />
          <div className={styles.sceneShade} />
          <div className={styles.sceneCoordinates} aria-hidden="true"><span>14° N / 91° W</span><span>Atitlán · Guatemala</span></div>
        </div>

        <div className={styles.instrument}>
          <div className={styles.instrumentLocation}><span className={styles.signal} />Atitlán</div>
          <nav aria-label={labels.navigation} className={styles.chapterNav}>
            {labels.chapters.map((label, index) => (
              <button key={index} type="button" aria-current={chapter === index ? "step" : undefined} onClick={() => visitChapter(index)}>
                <span className={styles.stepNumber} aria-hidden="true">0{index + 1}</span><span>{label}</span>
              </button>
            ))}
          </nav>
          <button type="button" className={styles.pause} aria-label={paused ? labels.play : labels.pause} onClick={() => setPaused(value => !value)}>
            {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
          </button>
        </div>

        <section className={styles.placeChapter} id="nf-journey-chapter-0" data-chapter="0" aria-labelledby="nf-selected-place">
          <div className={styles.placeHead}>
            <p className={styles.chapterKicker}><span>01</span>{labels.choose}</p>
            <div className={styles.options} role="group" aria-label={labels.choose}>
              {towns.map((town, index) => (
                <button key={town.slug} type="button" aria-label={town.title} aria-pressed={selected?.slug === town.slug}
                  aria-controls="nf-selected-place" data-town-choice={town.slug}
                  onClick={() => setSelectedSlug(town.slug)}>
                  <span aria-hidden="true" className={styles.townNumber}>0{index + 1}</span>
                  <span>{town.title.replace(/\s+La Laguna$/i, "")}</span>
                  <span className={styles.townDot} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
          <div className={styles.placeDetails}>
            <div aria-live="polite" aria-atomic="true">
              <h3 id="nf-selected-place">{selected?.title ?? labels.lakeTitle}</h3>
              <p>{selected?.summary ?? labels.lakeSummary}</p>
            </div>
            <div className={styles.actions}>
              <Link href={destination} className={styles.primary} data-journey-explore>{labels.explore}<ArrowUpRight aria-hidden="true" size={18} /></Link>
              <Link href={mapHref} className={styles.mapLink} data-journey-map><MapPin aria-hidden="true" size={15} />{labels.onMap}</Link>
            </div>
          </div>
          <div className={styles.continueCue} aria-hidden="true"><span />02 / {labels.chapters[1]}<ArrowDown size={14} /></div>
        </section>

        <section className={styles.experienceChapter} id="nf-journey-chapter-1" data-chapter="1" aria-labelledby="nf-live-title">
          <div className={styles.experienceIntro}>
            <p className={styles.chapterKicker}><span>02</span>{selected?.title ?? labels.lakeTitle}</p>
            <h3 id="nf-live-title">{labels.experienceTitle}</h3>
            <p>{labels.experienceCopy}</p>
          </div>
          <div className={styles.encounters}>
            {experiences.length ? experiences.slice(0, 2).map((experience, index) => (
              <Link key={experience.slug} data-home-experience href={townHref + "/tours/" + experience.slug} className={styles.encounter}>
                <div className={styles.encounterImage}><Image src={experience.image} alt="" fill sizes="(min-width: 1024px) 25vw, 46vw" className={styles.photo} /></div>
                <div className={styles.encounterTop}><span>0{index + 1}</span><ArrowUpRight size={20} aria-hidden="true" /></div>
                <div className={styles.encounterDetails}>
                  {experience.duration && <span className={styles.duration}><Clock3 size={12} aria-hidden="true" />{experience.duration}</span>}
                  <h4>{experience.title}</h4>
                  {experience.price !== null && <span className={styles.price}>{labels.from} <strong>Q{experience.price.toLocaleString(locale)}</strong></span>}
                </div>
              </Link>
            )) : (
              <div className={styles.emptyEncounters}>
                <p>{labels.emptyExperiences}</p>
                <Link href={destination} className={styles.primary}>{labels.meetTown}<ArrowUpRight size={17} aria-hidden="true" /></Link>
              </div>
            )}
          </div>
        </section>

        <section className={styles.moveChapter} id="nf-journey-chapter-2" data-chapter="2" aria-labelledby="nf-move-title">
          <div>
            <p className={styles.chapterKicker}><span>03</span>{labels.chapters[2]}</p>
            <h3 id="nf-move-title">{labels.moveTitle}</h3>
            <p className={styles.moveCopy}>{labels.moveCopy}</p>
          </div>
          <nav className={styles.connections} aria-label={labels.navigation} data-home-utilities>
            <Link href={"/" + locale + "/shuttles"}>
              <Bus size={20} aria-hidden="true" /><div><span>{labels.transportTitle}</span><p>{labels.transportCopy}</p></div><ArrowUpRight size={25} aria-hidden="true" />
            </Link>
            <Link href={mapHref}>
              <MapPin size={20} aria-hidden="true" /><div><span>{labels.mapTitle}</span><p>{labels.mapCopy}</p></div><ArrowUpRight size={25} aria-hidden="true" />
            </Link>
          </nav>
          <Link href={"/" + locale + "/rutas-magicas"} className={styles.allDestinations}>{labels.allDestinations}<ArrowUpRight size={16} aria-hidden="true" /></Link>
        </section>
      </div>
    </div>
  );
}
