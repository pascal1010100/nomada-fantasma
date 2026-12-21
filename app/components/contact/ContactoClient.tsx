"use client";
import Image from "next/image";
import Link from "next/link";
import { useLocale,useTranslations } from "next-intl";
import { motion,useReducedMotion } from "framer-motion";
import { ArrowUpRight,Mail,MessageCircle,MapPin,Compass } from "lucide-react";
import { CONTACT_INFO } from "@/app/lib/constants";
import { useState } from "react";

export default function ContactoClient(){
 const t=useTranslations("Contact"),locale=useLocale(),es=locale==="es",reduced=useReducedMotion();
 const [name,setName]=useState(""),[email,setEmail]=useState(""),[message,setMessage]=useState("");
 return <div className="nf-page-safe-loose mx-auto max-w-[1440px] px-4 pb-20 sm:px-6 lg:px-8">
 <section className="relative isolate grid overflow-hidden rounded-[28px] border border-border/80 bg-card/70 lg:grid-cols-[1fr_1fr]">
 <div className="relative isolate flex min-h-[540px] flex-col justify-end overflow-hidden px-7 py-12 text-[#f0f5f2] sm:px-12 lg:min-h-[740px] lg:px-14">
 <Image src="/images/rutas/santa-cruz.jpg" alt="" fill priority sizes="(min-width:1024px) 50vw,100vw" className="object-cover"/>
 <div className="absolute inset-0 bg-gradient-to-t from-[#07151c] via-[#07151c]/70 to-[#07151c]/15"/>
 <svg aria-hidden="true" viewBox="0 0 500 700" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full text-[#b4e5df]">
 <g transform="translate(340 200)" fill="none" stroke="currentColor">{[35,70,110,155].map(r=><circle key={r} r={r} strokeOpacity=".4" strokeDasharray={r===110?"3 7":undefined}/>)}<path d="M-170 0H170M0-170V170" strokeOpacity=".3"/><circle r="4" fill="currentColor"/><motion.circle r="155" initial={false} animate={reduced?{opacity:.3}:{opacity:[.55,0],scale:[.25,1]}} transition={{duration:4,repeat:reduced?0:2}}/></g>
 </svg>
 <div className="relative"><div className="mb-7 flex items-center gap-3 text-xs uppercase tracking-[.2em] text-[#b4e5df]"><span className="h-px w-8 bg-current"/>{t("badge")} · Atitlán</div>
 <h1 className="text-[clamp(3rem,5.5vw,5.6rem)] font-semibold leading-[.99] tracking-[-.055em]">{es?"Detrás de cada ruta,":"Behind every route,"}<span className="mt-2 block text-[#b4e5df]">{es?"estamos contigo.":"we’re here for you."}</span></h1>
 <p className="mt-6 max-w-lg leading-relaxed text-[#d9e5e3]">{t("description")}</p>
 <a href={CONTACT_INFO.whatsappLink} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex min-h-12 items-center gap-3 rounded-full bg-[#b4e5df] px-6 font-semibold text-[#07151c]"><MessageCircle size={19}/>WhatsApp<ArrowUpRight size={16}/></a>
 <div className="mt-10 flex items-center justify-between border-t border-white/20 pt-5 text-xs uppercase tracking-widest text-[#d9e5e3]"><span>Atitlán · Guatemala</span><Compass size={20}/></div></div>
 </div>
 <div className="relative flex flex-col justify-center px-7 py-12 sm:px-12 lg:px-16">
 <span className="text-xs uppercase tracking-[.2em] text-primary">{t("formBadge")}</span>
 <h2 className="mt-4 text-4xl font-semibold tracking-[-.045em]">{t("formTitle")}</h2>
 <p className="mt-4 text-muted-foreground">{es?"Cuéntanos qué tienes en mente. Abre WhatsApp con tu mensaje preparado o escríbenos por correo.":"Tell us what you have in mind. Open WhatsApp with your message ready, or email us."}</p>
 <form className="mt-8 space-y-6" onSubmit={e=>{e.preventDefault();const url=new URL(CONTACT_INFO.whatsappLink);url.searchParams.set("text",name+"\n"+email+"\n\n"+message);window.location.assign(url.toString());}}>
 <label className="block text-sm font-medium">{t("formName")}<input required value={name} onChange={e=>setName(e.target.value)} autoComplete="name" className="mt-2 block w-full border-b border-border bg-transparent px-1 py-3 text-foreground outline-none focus:border-primary"/></label>
 <label className="block text-sm font-medium">{t("formEmail")}<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" className="mt-2 block w-full border-b border-border bg-transparent px-1 py-3 text-foreground outline-none focus:border-primary"/></label>
 <label className="block text-sm font-medium">{t("formMessage")}<textarea required rows={4} value={message} onChange={e=>setMessage(e.target.value)} className="mt-2 block w-full resize-y rounded-xl border border-border bg-background/60 p-3 text-foreground outline-none focus:border-primary"/></label>
 <button type="submit" className="inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-primary px-6 font-semibold text-primary-foreground">{es?"Continuar en WhatsApp":"Continue in WhatsApp"}<ArrowUpRight size={18}/></button>
 </form>
 <a href={`mailto:${CONTACT_INFO.email}`} className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-primary"><Mail size={17}/>{CONTACT_INFO.email}</a>
 </div>
 </section>
 <section className="grid gap-8 py-16 lg:grid-cols-[1fr_1fr] lg:px-12 lg:py-24"><div><span className="text-xs uppercase tracking-[.2em] text-primary">Nómada Fantasma</span><h2 className="mt-5 text-4xl font-semibold tracking-[-.045em]">{es?"Conecta con el territorio.":"Connect with the territory."}</h2></div><div className="divide-y divide-border border-y border-border"><Link href={`/${locale}/mapa`} className="flex min-h-20 items-center gap-4 py-4"><MapPin className="text-primary"/><div className="flex-1"><h3 className="font-semibold">{t("cardVisit.action")}</h3><p className="text-sm text-muted-foreground">{t("cardVisit.desc")}</p></div><ArrowUpRight size={18}/></Link><a href={`mailto:${CONTACT_INFO.email}`} className="flex min-h-20 items-center gap-4 py-4"><Mail className="text-primary"/><div className="flex-1"><h3 className="font-semibold">{t("cardMail.title")}</h3><p className="text-sm text-muted-foreground">{CONTACT_INFO.email}</p></div><ArrowUpRight size={18}/></a></div></section>
 </div>;
}
