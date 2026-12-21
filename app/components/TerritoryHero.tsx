"use client";
import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef, type ReactNode } from "react";

export default function TerritoryHero({ image, badge, title, description, children }: {image:string;badge:string;title:ReactNode;description:string;children?:ReactNode}) {
  const ref=useRef<HTMLElement>(null);
  const reduced=useReducedMotion();
  const {scrollYProgress}=useScroll({target:ref,offset:["start start","end start"]});
  const y=useTransform(scrollYProgress,[0,1],["0%","14%"]);
  return (
    <section ref={ref} className="relative isolate mx-auto min-h-[560px] max-w-[1440px] overflow-hidden rounded-[28px] bg-[#0b1921] text-[#f4f6f3] sm:min-h-[620px] lg:min-h-[680px]">
      <motion.div aria-hidden="true" style={{y:reduced?0:y}} className="absolute inset-0 -bottom-[15%]">
        <Image src={image} alt="" fill sizes="(min-width:1440px) 1440px, 100vw" className="object-cover object-center" priority />
      </motion.div>
      <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,rgba(5,16,22,.94),rgba(5,16,22,.72)_43%,rgba(5,16,22,.12)_100%)]"/>
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#08151c]/90 via-transparent to-[#08151c]/20"/>
      <svg aria-hidden="true" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full text-[#a7e1dd]">
        <g fill="none" stroke="currentColor" strokeWidth=".7" opacity=".26">
          {Array.from({length:9},(_,i)=><path key={i} d="M650 -80C500 80 780 100 710 250S850 420 1050 480" transform={`translate(${i*18} ${i*10})`}/>)}
        </g>
        <path d="M620 530Q700 400 820 420T960 230" fill="none" stroke="currentColor" strokeOpacity=".6" strokeDasharray="2 8"/>
        <circle cx="820" cy="420" r="5" fill="currentColor"/><circle cx="820" cy="420" r="17" fill="none" stroke="currentColor" strokeOpacity=".5"/>
      </svg>
      <div className="relative flex min-h-[560px] flex-col justify-end px-6 pb-24 pt-24 sm:min-h-[620px] sm:px-12 lg:min-h-[680px] lg:px-20 lg:pb-28">
        <div className="max-w-[780px]">
          <div className="mb-6 flex items-center gap-3 text-[11px] font-medium uppercase tracking-[.22em] text-[#b4e5df]"><span className="h-px w-9 bg-current"/>{badge}</div>
          <h1 className="text-[clamp(2.65rem,6.5vw,6rem)] font-semibold leading-[1.02] tracking-[-.055em]">{title}</h1>
          <p className="mt-6 max-w-xl text-base leading-[1.75] text-[#e0e8e5] sm:text-lg">{description}</p>
          {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
        </div>
      </div>
      <div className="absolute inset-x-6 bottom-5 flex items-center justify-between border-t border-white/20 pt-4 text-[10px] uppercase tracking-[.18em] text-[#d3e5e2] sm:inset-x-12 lg:inset-x-20"><span>Atitlán · Guatemala</span><span>14° N · 91° W</span></div>
    </section>
  );
}
