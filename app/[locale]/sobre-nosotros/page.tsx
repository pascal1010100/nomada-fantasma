"use client";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { ArrowUpRight, Compass, MapPin, Calendar, MessageCircle } from "lucide-react";

export default function AboutPage(){
 const t=useTranslations("About"), locale=useLocale(), es=locale==="es", reduced=useReducedMotion();
 const journey=useRef<HTMLElement>(null);
 const {scrollYProgress}=useScroll({target:journey,offset:["start 80%","end 70%"]});
 const progress=useTransform(scrollYProgress,[0,1],[0,1]);
 const chapters=[
 {key:"explore",image:"/images/rutas/atitlan.jpg",icon:Compass,services:["map","routes"],href:"mapa"},
 {key:"choose",image:"/images/rutas/san-juan.jpg",icon:MapPin,services:["tours","stays"],href:"rutas-magicas"},
 {key:"book",image:"/images/rutas/antigua.jpg",icon:Calendar,services:["shuttles","guides"],href:"shuttles"},
 {key:"support",image:"/images/rutas/santa-cruz.jpg",icon:MessageCircle,services:["chat","support"],href:"contacto"}
 ] as const;
 return <div className="nf-page-safe-loose mx-auto max-w-[1440px] px-4 pb-20 sm:px-6 lg:px-8">
 <section className="relative isolate grid min-h-[620px] overflow-hidden rounded-[28px] border border-border/80 bg-card/70 lg:grid-cols-[1.05fr_1fr]">
 <div aria-hidden="true" className="nf-grid absolute inset-0 opacity-50"/>
 <div className="relative z-10 flex flex-col justify-center px-7 py-14 sm:px-12 lg:px-16">
 <span className="mb-8 flex items-center gap-3 text-xs uppercase tracking-[.22em] text-primary"><span className="h-px w-8 bg-current"/>{t("badge")} · Atitlán</span>
 <h1 className="text-[clamp(3rem,6.2vw,6.5rem)] font-semibold leading-[.98] tracking-[-.06em]">{es?"Viajar empieza":"Travel begins"}<span className="mt-2 block text-primary">{es?"por descubrir.":"with discovery."}</span></h1>
 <p className="mt-7 max-w-lg text-lg leading-relaxed text-muted-foreground">{t("description")}</p>
 <Link href={`/${locale}/rutas-magicas`} className="mt-8 inline-flex min-h-12 w-fit items-center gap-3 rounded-full bg-primary px-6 font-semibold text-primary-foreground">{t("btnExplore")}<ArrowUpRight size={18}/></Link>
 </div>
 <div className="relative min-h-[340px] overflow-hidden lg:min-h-full">
 <Image src="/images/rutas/atitlan.jpg" alt="" fill priority sizes="(min-width:1024px) 50vw,100vw" className="object-cover"/>
 <div className="absolute inset-0 bg-gradient-to-t from-[#08151c]/80 via-transparent to-[#08151c]/10"/>
 <svg aria-hidden="true" viewBox="0 0 500 600" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full text-[#c0f3e9]">
 <g fill="none" stroke="currentColor" strokeWidth=".8" opacity=".5">{Array.from({length:12},(_,i)=><path key={i} d="M-80 440Q140 290 90 160T420 -60" transform={`translate(${i*18} ${i*12})`}/>)}</g>
 <motion.path d="M90 480Q380 390 230 260T390 100" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 7" initial={false} animate={reduced?{}:{strokeDashoffset:[0,-44]}} transition={{duration:8,repeat:reduced?0:3,ease:"linear"}}/>
 {[ [90,480],[230,260],[390,100] ].map(([x,y])=><g key={x}><circle cx={x} cy={y} r="14" fill="none" stroke="currentColor"/><circle cx={x} cy={y} r="4" fill="currentColor"/></g>)}
 </svg>
 <div className="absolute inset-x-6 bottom-6 flex justify-between text-xs uppercase tracking-widest text-white"><span>Atitlán · Guatemala</span><Compass size={22}/></div>
 </div>
 </section>
 <section className="grid gap-8 py-20 lg:grid-cols-[1fr_1fr] lg:items-end lg:px-12 lg:py-28">
 <h2 className="max-w-xl text-[clamp(2.3rem,5vw,4.6rem)] font-semibold leading-[1.05] tracking-[-.05em]">{es?"Conocimiento local. Viajes con sentido.":"Local knowledge. Meaningful journeys."}</h2>
 <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">{t("philosophyDesc")}</p>
 </section>
 <section ref={journey} className="relative grid gap-8 lg:grid-cols-[.7fr_1.3fr] lg:gap-16">
 <div className="lg:sticky lg:top-28 lg:self-start lg:pl-12">
 <span className="text-xs uppercase tracking-[.22em] text-primary">01 — 04</span>
 <h2 className="mt-5 text-4xl font-semibold tracking-[-.045em] lg:text-6xl">{t("stepsTitle")}</h2>
 <p className="mt-5 max-w-sm text-muted-foreground">{t("stepsDesc")}</p>
 <div className="mt-8 h-px w-full max-w-xs bg-border"><motion.div style={{scaleX:reduced?1:progress,transformOrigin:"left"}} className="h-px bg-primary"/></div>
 </div>
 <ol className="relative space-y-12 border-l border-primary/25 pl-5 sm:pl-9">
 {chapters.map((c,i)=><li key={c.key} className="relative">
 <span className="absolute -left-[26px] top-8 h-3 w-3 rounded-full border border-primary bg-background sm:-left-[42px]"/>
 <motion.div initial={reduced?false:{opacity:0,y:24}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.15}} transition={{duration:reduced?0:.65}}>
 <div className="relative aspect-[16/9] overflow-hidden rounded-[24px] bg-card">
 <Image src={c.image} alt="" fill sizes="(min-width:1024px) 60vw,100vw" className="object-cover"/>
 <div className="absolute inset-0 bg-gradient-to-t from-[#07151c]/85 via-transparent to-transparent"/>
 <div className="absolute bottom-5 left-6 flex items-center gap-3 text-white"><c.icon size={22}/><span className="text-3xl font-semibold tracking-tight">{String(i+1).padStart(2,"0")} / {t(`steps.${c.key}.title`)}</span></div>
 </div>
 <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{t(`steps.${c.key}.desc`)}</p>
 <div className="mt-5 divide-y divide-border border-y border-border">{c.services.map(s=><div key={s} className="grid gap-1 py-4 sm:grid-cols-[1fr_1.4fr]"><h3 className="font-semibold">{t(`services.${s}.title`)}</h3><p className="text-sm text-muted-foreground">{t(`services.${s}.desc`)}</p></div>)}</div>
 <Link href={`/${locale}/${c.href}`} className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary">{es?"Explorar":"Explore"}<ArrowUpRight size={16}/></Link>
 </motion.div></li>)}
 </ol>
 </section>
 <section className="relative mt-24 overflow-hidden rounded-[28px] border border-border bg-card px-7 py-16 sm:px-12 lg:px-20">
 <div aria-hidden="true" className="nf-grid absolute inset-0 opacity-40"/>
 <div className="relative flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between"><div><h2 className="text-4xl font-semibold tracking-[-.045em]">{t("ctaTitle")}</h2><p className="mt-4 text-muted-foreground">{t("ctaDesc")}</p></div><Link href={`/${locale}/rutas-magicas`} className="inline-flex min-h-12 w-fit items-center gap-3 rounded-full bg-primary px-7 font-semibold text-primary-foreground">{t("ctaAction")}<ArrowUpRight size={18}/></Link></div>
 </section></div>;
}
