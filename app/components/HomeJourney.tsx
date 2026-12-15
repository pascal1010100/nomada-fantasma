"use client";

import { useEffect, useId, useRef, useState } from "react";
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


/** Stylized territory, not a navigation map. Unknown towns never get invented coordinates. */
const TERRITORY_POINTS: Record<string, [number, number]> = {
  "san-pedro": [226, 274],
  "san-juan": [167, 243],
  "san-marcos": [238, 121],
};

function Territory({ towns, selected, chapter, paused, backdrop = false, locale }: {
  towns: JourneyTown[]; selected?: JourneyTown; chapter: number; paused: boolean; backdrop?: boolean; locale: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (name: string) => "nf-territory-" + uid + "-" + name;
  const focus = selected && TERRITORY_POINTS[selected.slug];
  const lake = "M224 139C250 111 288 127 315 111S376 93 401 121C432 123 451 156 439 184S410 213 424 245C432 270 393 295 358 282S318 310 288 301C260 296 238 274 226 259S193 242 193 212C184 183 211 171 224 139Z";
  const transition = paused ? "" : "motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-out";
  return (
    <figure className={backdrop ? "w-full max-w-[920px]" : "relative w-full min-w-0"} data-territory={backdrop ? "backdrop" : "explorer"} data-territory-town={selected?.slug ?? ""} data-territory-chapter={chapter} aria-hidden={backdrop || undefined}>
      <svg viewBox="0 0 600 390" className="block w-full overflow-hidden" aria-hidden="true" focusable="false">
        <defs>
          <pattern id={id("grid")} width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" stroke="#6aa5b5" strokeOpacity=".14" strokeWidth=".65" fill="none" /></pattern>
          <linearGradient id={id("water")} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#0c4250" /><stop offset="1" stopColor="#15223e" /></linearGradient>
          <radialGradient id={id("light")}><stop stopColor="#67e8f9" stopOpacity=".28" /><stop offset="1" stopColor="#67e8f9" stopOpacity="0" /></radialGradient>
          <linearGradient id={id("line")}><stop stopColor="#67e8f9" /><stop offset="1" stopColor="#a78bfa" /></linearGradient>
        </defs>
        <rect x="1" y="1" width="598" height="388" rx="24" fill="#07131f" fillOpacity=".88" stroke="#8ed9ea" strokeOpacity=".17" />
        <rect x="1" y="1" width="598" height="388" rx="24" fill={"url(#" + id("grid") + ")"} />
        <g fill="none" stroke="#709ab6" strokeOpacity=".25" strokeWidth=".8">
          {Array.from({ length: 9 }, (_, i) => <path key={i} d="M-60 170C60 115 36 20 154 20S168 130 89 157 55 238 133 281 88 370-40 380M483-20C412 43 475 66 505 113S479 203 526 236 630 275 652 332" transform={"translate(" + (i * 10 - 30) + " " + (i * 6 - 25) + ")"} />)}
          {Array.from({ length: 5 }, (_, i) => <path key={i} d="M172 397C148 339 199 297 246 327S307 378 347 344 428 310 473 369" transform={"translate(0 " + (i * 9 - 18) + ")"} />)}
        </g>
        {[18, 12, 6].map(offset => <path key={offset} d={lake} transform={"translate(0 " + offset + ")"} fill="#081b2b" stroke="#3c8da1" strokeOpacity=".24" />)}
        <path d={lake} fill={"url(#" + id("water") + ")"} stroke="#78d8df" strokeOpacity=".85" strokeWidth="1.3" />
        <path d="M243 176C274 151 311 166 351 145S403 152 410 178M221 213C252 230 283 209 316 211S380 234 405 212M255 264C293 251 324 278 362 260" fill="none" stroke="#9adddf" strokeOpacity=".2" strokeWidth=".9" />
        <text x="320" y="202" fill="#b3e4e9" fontSize="12" textAnchor="middle" letterSpacing="4" opacity=".68">ATITLÁN</text>
        {focus && <g className={transition} style={{ transform: "translate(" + focus[0] + "px," + focus[1] + "px)" }}>
          <circle r="78" fill={"url(#" + id("light") + ")"} />
          <g fill="none" stroke="#67e8f9">{[21, 39, 60].map((r, i) => <circle key={r} r={r} opacity={.55 - i * .14} strokeDasharray={i === 2 ? "2 7" : undefined} />)}</g>
          {chapter === 1 && <g fill="#c4b5fd" stroke="#a78bfa" strokeWidth=".6">{(selected?.experiences ?? []).slice(0, 2).map((experience, i) => <circle key={experience.slug} cx={i === 0 ? -26 : 26} cy="-30" r="4" />)}</g>}
          {chapter === 2 && <g stroke={"url(#" + id("line") + ")"} fill="none" strokeDasharray="3 6"><path d="M0 0Q35 -35 65 -12" /><path d="M0 0Q-24 -35 -58 -52" /><rect x="61" y="-16" width="8" height="8" rx="2" /><rect x="-62" y="-56" width="8" height="8" rx="2" /></g>}
        </g>}
        {towns.map(town => {
          const point = TERRITORY_POINTS[town.slug];
          if (!point) return null;
          const active = town.slug === selected?.slug;
          return <g key={town.slug} transform={"translate(" + point.join(" ") + ")"} data-territory-point={town.slug} data-active={active}>
            <circle r={active ? 7 : 4} fill={active ? "#67e8f9" : "#91a6b8"} stroke={active ? "#e0faff" : "#07131f"} strokeWidth="1.4" />
            <text x={town.slug === "san-juan" ? -12 : 12} y={town.slug === "san-pedro" ? 18 : -10} textAnchor={town.slug === "san-juan" ? "end" : "start"} fill={active ? "#ecfeff" : "#b9c8d6"} fontSize="12" fontWeight={active ? 600 : 400} paintOrder="stroke" stroke="#07131f" strokeWidth="3" strokeLinejoin="round">{town.title.replace(/\s+La Laguna$/i, "")}</text>
          </g>;
        })}
        <g transform="translate(548 47)" stroke="#9dd8e3" strokeWidth="1" fill="none"><path d="M0 14V-14M-5-8L0-14 5-8M-10 0H10" /><circle r="19" strokeOpacity=".25" /><text x="0" y="-24" textAnchor="middle" fontSize="9" fill="#9dd8e3" stroke="none">N</text></g>
        <path d="M22 43V22H43M557 22H578V43M22 347V368H43M557 368H578V347" stroke="#80d5e1" strokeOpacity=".55" fill="none" />
        <text x="34" y="48" fill="#99c4d5" fontSize="9" letterSpacing="2">NF / 01</text>
        <text x="34" y="349" fill="#a3c5d6" fontSize="10" letterSpacing="1.2">{locale === "es" ? "TERRITORIO" : "TERRITORY"} / 0{chapter + 1}</text>
      </svg>
      {!backdrop && <figcaption className="mt-3 text-center text-[11px] tracking-wide text-[#c0d1dc]">{locale === "es" ? "Ilustración esquemática · Consulta el mapa para navegar" : "Schematic illustration · Open the map for navigation"}</figcaption>}
    </figure>
  );
}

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
        <a href="#nf-journey-chapter-0" className={styles.scrollCue}>{labels.scroll}<ArrowDown aria-hidden="true" size={15} /></a>
      </div>

      <div className={styles.expedition} id="nf-journey-destination" data-selected-town={selected?.slug ?? ""} data-active-chapter={chapter}>
        <div className={styles.scene}>
          <div className="absolute inset-0 opacity-30"><HomeLandscape image={image} chapter={chapter} paused={paused} /></div>
          <div className="absolute inset-0 bg-[#07131f]/50" />
          {chapter !== 0 && <div className="pointer-events-none absolute inset-0 grid place-items-center opacity-25"><Territory towns={towns} selected={selected} chapter={chapter} paused={paused} backdrop locale={locale} /></div>}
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
          <div className="mt-8 grid flex-1 items-center gap-7 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12">
          <div className="order-first lg:order-last"><Territory towns={towns} selected={selected} chapter={0} paused={paused} locale={locale} /></div>
          <div className={styles.placeDetails} style={{ marginTop: 0, paddingTop: 0, paddingBottom: 0 }}>
            <div aria-live="polite" aria-atomic="true">
              <h3 id="nf-selected-place">{selected?.title ?? labels.lakeTitle}</h3>
              <p>{selected?.summary ?? labels.lakeSummary}</p>
            </div>
            <div className={styles.actions}>
              <Link href={destination} className={styles.primary} data-journey-explore>{labels.explore}<ArrowUpRight aria-hidden="true" size={18} /></Link>
              <Link href={mapHref} className={styles.mapLink} data-journey-map><MapPin aria-hidden="true" size={15} />{labels.onMap}</Link>
            </div>
          </div>
          </div>
          <div className={styles.continueCue} aria-hidden="true"><span />02 / {labels.chapters[1]}<ArrowDown size={14} /></div>
        </section>

        <section className={styles.experienceChapter} id="nf-journey-chapter-1" data-chapter="1" aria-labelledby="nf-live-title">
          <div className={styles.experienceIntro}>
            <p className={styles.chapterKicker}><span>02</span>{selected?.title ?? labels.lakeTitle}</p>
            <h3 id="nf-live-title">{labels.experienceTitle}</h3>
            <p>{experiences.length ? labels.experienceCopy : labels.emptyExperiences}</p>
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
