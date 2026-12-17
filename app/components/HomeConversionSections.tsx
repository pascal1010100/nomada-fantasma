"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Compass, Bus, Map } from "lucide-react";

const modes = [
  { key: "tours", path: "rutas-magicas", icon: Compass, color: "#a6e9dc" },
  { key: "shuttles", path: "shuttles", icon: Bus, color: "#b8c8ff" },
  { key: "map", path: "mapa?town=san-pedro", icon: Map, color: "#e5cda0" },
] as const;

export default function HomeConversionSections({ locale }: { locale: string }) {
  const t = useTranslations("HomeConversion");
  const [active, setActive] = useState(0);
  const reduced = useReducedMotion();
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const mode = modes[active];
  return (
    <section aria-labelledby={id+"-title"} className="mx-auto mb-24 mt-16 max-w-[1440px] px-4 sm:px-6 lg:px-8">
      <div className="relative isolate overflow-hidden rounded-[28px] border border-white/10 bg-[#071319] text-[#edf5f4]">
        <div className="relative z-10 px-6 pt-10 sm:px-12 sm:pt-16">
          <h2 id={id+"-title"} className="max-w-3xl text-[clamp(2rem,4vw,3.6rem)] font-medium leading-tight tracking-[-0.045em]">{t("quick.title")}</h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-[#b5c8cc]">{t("quick.desc")}</p>
          <div role="tablist" aria-label={t("quick.title")} className="mt-8 flex flex-wrap gap-2 border-b border-white/10 pb-4">
            {modes.map(({key,icon:Icon},i)=><button key={key} ref={node=>{tabs.current[i]=node}} id={id+"-tab-"+i} aria-controls={id+"-panel-"+i} role="tab" aria-selected={active===i} tabIndex={active===i?0:-1} type="button" onClick={()=>setActive(i)} onKeyDown={e=>{const next=e.key==="ArrowRight"?(i+1)%3:e.key==="ArrowLeft"?(i+2)%3:e.key==="Home"?0:e.key==="End"?2:-1;if(next>=0){e.preventDefault();setActive(next);tabs.current[next]?.focus()}}} className="relative isolate flex min-h-12 items-center gap-2 rounded-full px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
              {active===i&&<motion.span layoutId={id+"-indicator"} transition={reduced?{duration:0}:{type:"spring",stiffness:200,damping:28}} className="absolute inset-0 -z-10 rounded-full border border-white/25 bg-white/10"/>}<Icon size={16} aria-hidden="true"/>{t(`quick.cards.${key}.title`)}
            </button>)}
          </div>
        </div>
        <div className="grid items-center lg:grid-cols-[.8fr_1.2fr]">
          <div className="relative z-10 px-6 py-8 sm:px-12 lg:py-16">
            {modes.map((m,i)=><article key={m.key} id={id+"-panel-"+i} role="tabpanel" aria-labelledby={id+"-tab-"+i} hidden={active!==i}>
              <motion.div initial={reduced?false:{opacity:0,y:6}} animate={{opacity:1,y:0}} key={active===i?"active":"idle"} transition={{duration:reduced?0:.35}}>
                <h3 className="text-3xl font-medium tracking-tight sm:text-4xl">{t(`quick.cards.${m.key}.title`)}</h3>
                <p className="mt-4 max-w-sm leading-relaxed text-[#b5c8cc]">{t(`quick.cards.${m.key}.desc`)}</p>
                <Link href={`/${locale}/${m.path}`} className="mt-8 inline-flex min-h-12 items-center gap-4 rounded-full bg-[#d6f4ee] px-6 text-sm font-semibold text-[#071319] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{t(`quick.cards.${m.key}.cta`)}<ArrowUpRight size={18} aria-hidden="true"/></Link>
              </motion.div>
            </article>)}
          </div>
          <svg viewBox="0 0 640 440" aria-hidden="true" className="block w-full max-h-[480px]">
            <defs><radialGradient id={id+"-light"}><stop stopColor={mode.color} stopOpacity=".15"/><stop offset="1" stopColor={mode.color} stopOpacity="0"/></radialGradient></defs>
            <circle cx="320" cy="220" r="220" fill={`url(#${id}-light)`}/>
            <g transform="translate(320 220) scale(1 .62)">
              {Array.from({length:19},(_,i)=><motion.path key={i} d={Array.from({length:97},(_,j)=>{const a=j*Math.PI/48;const r=38+i*11+Math.sin(a*3+i*.17)*14+Math.cos(a*5-i*.12)*8;return (j?"L":"M")+(Math.cos(a)*r).toFixed(2)+" "+(Math.sin(a)*r).toFixed(2)}).join(" ")+"Z"} fill="none" stroke={mode.color} strokeWidth={i%4===0?1.5:.7} animate={{opacity:active===2?.48:.22,rotate:active*8}} transition={{duration:reduced?0:.65}}/>)}
            </g>
            <motion.g animate={{opacity:active===0?1:.12}} transition={{duration:reduced?0:.4}} fill="none" stroke={modes[0].color} strokeWidth="2"><path d="M150 305 Q205 170 260 250 T395 145" strokeDasharray="5 6"/><circle cx="395" cy="145" r="9"/><circle cx="150" cy="305" r="5"/></motion.g>
            <motion.g animate={{opacity:active===1?1:.1}} transition={{duration:reduced?0:.4}} fill="none" stroke={modes[1].color} strokeWidth="2"><path d="M105 240 Q320 30 535 240 M105 240 Q320 410 535 240 M320 90V350" strokeDasharray="6 7"/>{[[105,240],[535,240],[320,90],[320,350]].map(([x,y])=><circle key={x+"-"+y} cx={x} cy={y} r="6" fill="#071319"/>)}</motion.g>
            <motion.g animate={{opacity:active===2?1:.1}} transition={{duration:reduced?0:.4}} stroke={modes[2].color} fill="none">{[[245,150],[410,205],[290,290]].map(([x,y])=><g key={x}><circle cx={x} cy={y} r="15"/><circle cx={x} cy={y} r="4" fill={modes[2].color}/></g>)}</motion.g>
          </svg>
        </div>
        <div className="border-t border-white/10 px-6 py-4 text-xs tracking-widest text-[#b5c8cc] sm:px-12">ATITLÁN · GUATEMALA</div>
      </div>
    </section>
  );
}
