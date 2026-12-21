"use client";

import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Mail,
  MapPin,
  Send,
  Clock,
  Globe,
  User,
  MessageSquare,
  Sparkles,
  ChevronRight,
  Instagram,
  Facebook,
  Twitter,
  Github
} from 'lucide-react';
import { RippleButton, FloatingInput } from '@/app/components/ui';
import { useTranslations } from 'next-intl';
import { CONTACT_INFO } from '@/app/lib/constants';

const ContactoClient = () => {

  const t = useTranslations('Contact');
  const reduceMotion = useReducedMotion();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    // Simulación de envío
    await new Promise(resolve => setTimeout(resolve, 1500));
    setIsSubmitting(false);
    setSubmitted(true);
    setFormData({ name: '', email: '', message: '' });
  };

  const contactCards = [
    {
      icon: <MessageSquare className="h-6 w-6" />,
      title: t('cardChat.title'),
      description: t('cardChat.desc'),
      action: t('cardChat.action'),
      color: "bg-blue-500",
      href: CONTACT_INFO.whatsappLink,
      isExternal: true
    },
    {
      icon: <Mail className="h-6 w-6" />,
      title: t('cardMail.title'),
      description: t('cardMail.desc'),
      action: t('cardMail.action'),
      color: "bg-purple-500",
      href: `mailto:${CONTACT_INFO.email}`,
      isExternal: false
    },
    {
      icon: <MapPin className="h-6 w-6" />,
      title: t('cardVisit.title'),
      description: t('cardVisit.desc'),
      action: t('cardVisit.action'),
      color: "bg-cyan-500",
      href: "",
      isExternal: false
    }
  ];

  return (
    <div className="min-h-screen nf-page-safe-loose pb-20 bg-background overflow-hidden relative isolate">
      {/* Background Decorative Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none -z-10">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-accent/10 rounded-full blur-[120px]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Cartographic contact signal, using the home visual vocabulary. */}
        <section className="hero-halo relative isolate mb-8 overflow-hidden rounded-[28px] border border-border/80 bg-card/70 px-6 py-12 sm:px-12 lg:min-h-[380px] lg:px-16 lg:py-20">
          <div aria-hidden="true" className="nf-grid pointer-events-none absolute inset-0 opacity-60" />
          <div aria-hidden="true" className="nf-vignette pointer-events-none absolute inset-0" />
          <svg aria-hidden="true" viewBox="0 0 1000 420" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full text-primary opacity-35 lg:opacity-70">
            <g fill="none" stroke="currentColor" strokeWidth=".8" opacity=".35">
              {Array.from({length:8},(_,i)=><path key={i} d="M580 -30Q450 110 630 170T850 300T1050 400" transform={`translate(${i*22} ${i*12})`} />)}
            </g>
            <g transform="translate(790 210)" fill="none" stroke="currentColor">
              {[44,82,124,170].map(r=><circle key={r} r={r} strokeOpacity=".35" strokeDasharray={r===124?"3 7":undefined}/>)}
              <path d="M-190 0H190M0-190V190" strokeOpacity=".3" strokeDasharray="3 7"/>
              <circle r="5" fill="currentColor"/>
              <motion.circle r="170" initial={false} whileInView={reduceMotion ? {opacity:.2} : {opacity:[.6,0],scale:[.25,1]}} viewport={{once:true}} transition={{duration:reduceMotion?0:2.8,ease:"easeOut"}} />
            </g>
          </svg>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-r from-background/95 via-background/65 to-transparent" />
          <div className="relative max-w-2xl">
            <span className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-primary"><span className="h-2 w-2 rounded-full bg-primary"/>{t('badge')}</span>
            <h1 className="mt-5 text-[clamp(2.5rem,6vw,5rem)] font-semibold leading-[1.06] tracking-[-0.05em]">
              <span className="block text-foreground">{t('titleTop')}</span>
              <span className="block bg-gradient-to-r from-[#7928a1] via-[#6946be] to-[#087c95] bg-clip-text pb-1 text-transparent dark:from-[#d6a3fa] dark:via-[#b4b3fa] dark:to-[#6ce0ee]">{t('titleGradient')}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-foreground/85 sm:text-lg">{t('description')}</p>
          </div>
          <span className="relative mt-8 block text-[10px] uppercase tracking-[0.18em] text-muted-foreground lg:absolute lg:bottom-6 lg:right-8">Atitlán · Guatemala</span>
        </section>

        {/* Contact Method Cards */}
        <div className="grid grid-cols-1 divide-y divide-border/70 border-y border-border/70 mb-10 md:mb-16 md:grid-cols-3 md:divide-x md:divide-y-0">
          {contactCards.map((card, index) => (
            <motion.div
              key={index}
              className="group relative isolate p-6 sm:p-8 transition-colors hover:bg-primary/5"
              initial={reduceMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + index * 0.1 }}
              
            >
              <div className={"w-12 h-12 rounded-full flex items-center justify-center text-primary mb-6 border border-primary/25 bg-primary/10"}>
                {card.icon}
              </div>
              <h3 className="text-xl font-bold mb-3">{card.title}</h3>
              <p className="text-muted-foreground mb-6 text-sm leading-relaxed">
                {card.description}
              </p>
              {card.href ? (
                <a href={card.href} target={card.isExternal ? "_blank" : "_self"} rel="noopener noreferrer" className="flex items-center text-sm font-bold text-primary group-hover:gap-2 transition-all">
                  {card.action} <ChevronRight className="h-4 w-4" />
                </a>
              ) : (
                <button className="flex items-center text-sm font-bold text-primary group-hover:gap-2 transition-all">
                  {card.action} <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </motion.div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5 lg:gap-8 items-start">
          {/* Contact Form */}
          <motion.div
            className="bg-card rounded-[24px] border border-border/80 p-5 sm:p-8 md:p-10"
            initial={reduceMotion ? false : { opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.6 }}
          >
            <div className="mb-8">
              <span className="text-xs font-bold uppercase tracking-widest text-primary mb-2 block">{t('formBadge')}</span>
              <h2 className="text-3xl font-bold">{t('formTitle')}</h2>
              <p className="text-muted-foreground mt-2">{t('formDesc')}</p>
            </div>

            {submitted ? (
              <motion.div
                className="bg-primary/10 border border-primary/20 p-8 rounded-2xl text-center"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center text-white mx-auto mb-4">
                  <Sparkles className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-bold mb-2">{t('formSuccess')}</h3>
                <button
                  onClick={() => setSubmitted(false)}
                  className="text-primary font-bold hover:underline"
                >
                  {t('btnProtocol')}
                </button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <FloatingInput
                  label={t('formName')}
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  icon={<User className="h-5 w-5" />}
                />
                <FloatingInput
                  label={t('formEmail')}
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  icon={<Mail className="h-5 w-5" />}
                />
                <div className="space-y-2">
                  <label htmlFor="message" className="text-sm font-medium ml-1">{t('formMessage')}</label>
                  <div className="relative group">
                    <textarea
                      id="message"
                      name="message"
                      rows={5}
                      value={formData.message}
                      onChange={handleChange}
                      required
                      className="w-full resize-none rounded-2xl border border-border bg-background p-4 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-primary/50 focus:ring-2 focus:ring-primary/30"
                    ></textarea>
                  </div>
                </div>
                <RippleButton
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-4 text-lg font-bold"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      {t('formSubmit')} <Send className="h-5 w-5" />
                    </span>
                  )}
                </RippleButton>
              </form>
            )}
          </motion.div>

          {/* Social & Info */}
          <motion.div
            className="space-y-8"
            initial={reduceMotion ? false : { opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.7 }}
          >
            <div className="bg-card space-y-6 rounded-[24px] border border-border/80 p-5 sm:p-8">
              <h3 className="text-2xl font-bold mb-6">{t('infoTitle')}</h3>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary flex-shrink-0">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-bold">{t('infoLocation')}</h4>
                  <p className="text-muted-foreground text-sm">{t('infoLocationCity')}</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary flex-shrink-0">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-bold">WhatsApp Directo</h4>
                  <a href={CONTACT_INFO.whatsappLink} target="_blank" rel="noopener noreferrer" className="text-muted-foreground text-sm hover:text-primary transition-colors">+{CONTACT_INFO.whatsapp}</a>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary flex-shrink-0">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-bold">{t('infoEmail')}</h4>
                  <a href={`mailto:${CONTACT_INFO.email}`} className="text-muted-foreground text-sm hover:text-primary transition-colors">{CONTACT_INFO.email}</a>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary flex-shrink-0">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-bold">{t('infoSchedule')}</h4>
                  <p className="text-muted-foreground text-sm">{t('infoScheduleWeek')}</p>
                  <p className="text-muted-foreground text-sm">{t('infoScheduleSat')}</p>
                </div>
              </div>
            </div>

            <div className="bg-card rounded-[24px] border border-border/80 p-5 sm:p-8">
              <h3 className="text-xl font-bold mb-6">{t('infoSocial')}</h3>
              <div className="flex gap-4">
                {[
                  { icon: <Instagram className="h-5 w-5" />, color: "hover:bg-pink-500" },
                  { icon: <Facebook className="h-5 w-5" />, color: "hover:bg-blue-600" },
                  { icon: <Twitter className="h-5 w-5" />, color: "hover:bg-cyan-400" },
                  { icon: <Github className="h-5 w-5" />, color: "hover:bg-slate-800" }
                ].map((social, i) => (
                  <button
                    key={i}
                    className={`flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-background/70 transition-all ${social.color} hover:scale-110 hover:text-white active:scale-95`}
                  >
                    {social.icon}
                  </button>
                ))}
              </div>
            </div>

            {/* Newsletter Minimal */}
            <div className="bg-primary/20 p-8 rounded-3xl border border-primary/20 relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <Globe className="w-24 h-24 rotate-12" />
              </div>
              <h3 className="text-xl font-bold mb-2">Ghost Nomad Syndicate</h3>
              <p className="mb-4 text-sm text-foreground/75">Recibe actualizaciones tácticas y nuevas rutas antes que nadie.</p>
              <div className="flex gap-2">
                <input
                  type="email"
                  placeholder="Tu correo de élite..."
                  className="w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-primary/40"
                />
                <button className="rounded-xl bg-foreground p-2 text-background transition-all hover:scale-105 active:scale-95">
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Aesthetic styling */}
      <style jsx>{`
        @keyframes gradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        .animate-gradient {
          animation: gradient 8s linear infinite;
        }
      `}</style>
    </div>
  );
};

export default ContactoClient;
