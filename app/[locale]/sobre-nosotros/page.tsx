"use client"

import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Rocket, Users, Heart, Calendar, Star, Compass, MapPin, MessageCircle } from 'lucide-react'
import Link from 'next/link'
import { RippleButton } from '@/app/components/ui'
import { useTranslations } from 'next-intl'

const AboutPage = () => {
  const t = useTranslations('About')
  const reduceMotion = useReducedMotion()

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 }
  }

  const features = [
    {
      icon: <Star className="w-6 h-6" />,
      title: t('features.curated.title'),
      description: t('features.curated.desc')
    },
    {
      icon: <Calendar className="w-6 h-6" />,
      title: t('features.booking.title'),
      description: t('features.booking.desc')
    },
    {
      icon: <Users className="w-6 h-6" />,
      title: t('features.guides.title'),
      description: t('features.guides.desc')
    },
    {
      icon: <Rocket className="w-6 h-6" />,
      title: t('features.transport.title'),
      description: t('features.transport.desc')
    }
  ]
  const steps = [
    {
      icon: <Compass className="w-6 h-6" />,
      title: t('steps.explore.title'),
      description: t('steps.explore.desc')
    },
    {
      icon: <MapPin className="w-6 h-6" />,
      title: t('steps.choose.title'),
      description: t('steps.choose.desc')
    },
    {
      icon: <Calendar className="w-6 h-6" />,
      title: t('steps.book.title'),
      description: t('steps.book.desc')
    },
    {
      icon: <MessageCircle className="w-6 h-6" />,
      title: t('steps.support.title'),
      description: t('steps.support.desc')
    }
  ]
  const services = [
    { title: t('services.tours.title'), description: t('services.tours.desc') },
    { title: t('services.shuttles.title'), description: t('services.shuttles.desc') },
    { title: t('services.routes.title'), description: t('services.routes.desc') },
    { title: t('services.stays.title'), description: t('services.stays.desc') },
    { title: t('services.guides.title'), description: t('services.guides.desc') },
    { title: t('services.map.title'), description: t('services.map.desc') },
    { title: t('services.chat.title'), description: t('services.chat.desc') },
    { title: t('services.support.title'), description: t('services.support.desc') }
  ]

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(ellipse_at_75%_15%,hsl(var(--primary)/0.12),transparent_65%)]" />

      {/* Hero Section */}
      <section className="relative nf-page-safe-loose pb-16 md:pb-24">
        <div className="container px-4 mx-auto relative text-center">
          <motion.div
            className="inline-flex items-center px-4 py-2 text-sm font-medium glass-enhanced rounded-full border border-primary/20 mb-8"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span className="relative flex h-2 w-2 mr-2">
              <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </span>
            <span className="text-primary font-semibold tracking-wide uppercase text-xs">{t('badge')}</span>
          </motion.div>

          <motion.h1
            className="text-[clamp(2.5rem,6vw,5rem)] font-semibold leading-[1.06] text-foreground mb-6 tracking-[-0.045em]"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <span className="block">{t('titleTop')}</span>
            <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent motion-safe:animate-gradient bg-[length:200%_auto]">
              {t('titleGradient')}
            </span>
          </motion.h1>

          <motion.p
            className="text-xl text-muted-foreground max-w-3xl mx-auto mb-10 leading-relaxed"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            {t('description')}
          </motion.p>

          <motion.div
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <Link href="/rutas-magicas">
              <RippleButton className="px-8 py-4 text-lg font-bold">
                {t('btnExplore')}
              </RippleButton>
            </Link>
            <Link href="/contacto">
              <button className="px-8 py-4 text-lg font-semibold glass-enhanced rounded-xl border border-white/10 hover:bg-white/5 transition-all">
                {t('btnContact')}
              </button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Philosophy Section */}
      <section className="py-24 relative z-10">
        <div className="container px-4 mx-auto">
          <div className="max-w-4xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
            >
              <h2 className="text-3xl md:text-5xl font-bold mb-8">{t('philosophyTitle')}</h2>
              <p className="text-lg text-muted-foreground leading-relaxed">
                {t('philosophyDesc')}
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* A connected, decorative journey rather than independent cards. */}
      <section className="relative mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="relative isolate overflow-hidden rounded-[28px] border border-border/80 bg-card/70 px-6 py-12 sm:px-12 lg:px-16 lg:py-20">
          <div aria-hidden="true" className="nf-grid pointer-events-none absolute inset-0 opacity-50" />
          <div aria-hidden="true" className="nf-vignette pointer-events-none absolute inset-0" />
          <div className="relative max-w-2xl">
            <h2 className="text-[clamp(2rem,5vw,4rem)] font-semibold leading-tight tracking-[-0.045em]">{t('stepsTitle')}</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{t('stepsDesc')}</p>
          </div>
          <div className="relative mt-12 lg:mt-16">
            <svg aria-hidden="true" viewBox="0 0 1000 380" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 hidden h-full w-full overflow-visible text-primary lg:block">
              <g fill="none" stroke="currentColor" strokeWidth="0.8" opacity=".18">
                {Array.from({length:8},(_,i)=><path key={i} d="M-40 330Q190 10 350 130T720 160T1050 30" transform={`translate(0 ${i*18-80})`} />)}
              </g>
              <path d="M30 36 C180 36 180 210 280 210 S430 36 530 36 S680 210 780 210" fill="none" stroke="currentColor" strokeOpacity=".3" strokeDasharray="3 8" />
              <motion.path d="M30 36 C180 36 180 210 280 210 S430 36 530 36 S680 210 780 210" fill="none" stroke="currentColor" strokeWidth="1.6" initial={reduceMotion ? false : {pathLength:0}} whileInView={{pathLength:1}} viewport={{once:true}} transition={{duration:reduceMotion ? 0 : 2.4,ease:"easeInOut"}} />
            </svg>
            <ol className="relative grid gap-8 border-l border-primary/30 pl-6 lg:min-h-[380px] lg:grid-cols-4 lg:gap-5 lg:border-0 lg:pl-0">
              {steps.map((step,index)=>(
                <li key={index} className={`relative lg:pl-1 ${index%2 ? "lg:pt-[174px]" : ""}`}>
                  <div className="absolute -left-[30px] top-5 h-3 w-3 rounded-full border border-primary bg-background lg:hidden" />
                  <div className="mb-4 flex h-[72px] items-center gap-3">
                    <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-primary/40 bg-background text-primary shadow-[0_0_24px_hsl(var(--primary)/0.16)]">{step.icon}</div>
                    <span aria-hidden="true" className="text-xs tracking-[0.18em] text-muted-foreground">{String(index+1).padStart(2,"0")}</span>
                  </div>
                  <h3 className="text-xl font-semibold tracking-tight">{step.title}</h3>
                  <p className="mt-2 max-w-[15rem] text-sm leading-relaxed text-muted-foreground">{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section className="py-24">
        <div className="container px-4 mx-auto">
          <div className="max-w-4xl mx-auto text-center mb-12">
            <h2 className="text-3xl md:text-5xl font-bold mb-6">{t('servicesTitle')}</h2>
            <p className="text-lg text-muted-foreground">{t('servicesDesc')}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {services.map((service, index) => (
              <motion.div
                key={index}
                className="rounded-[24px] bg-card p-6 border border-border/80"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.04 }}
              >
                <h3 className="text-lg font-semibold mb-2">{service.title}</h3>
                <p className="text-sm text-muted-foreground">{service.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-24">
        <div className="container px-4 mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold">{t('featuresTitle')}</h2>
          </div>
          <motion.div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8"
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            {features.map((feature, index) => (
              <motion.div
                key={index}
                variants={itemVariants}
                className="p-8 glass-enhanced rounded-2xl border border-white/5 hover:border-primary/30 transition-all duration-300 group text-center"
              >
                <div className="w-16 h-16 bg-primary/10 rounded-xl flex items-center justify-center mb-6 text-primary group-hover:scale-110 transition-transform mx-auto">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold mb-4">{feature.title}</h3>
                <p className="text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24">
        <div className="container px-4 mx-auto">
          <motion.div
            className="p-12 md:p-20 glass-enhanced rounded-[3rem] border border-primary/20 relative overflow-hidden text-center"
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 blur-[100px] -mr-32 -mt-32" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-accent/10 blur-[100px] -ml-32 -mb-32" />

            <Heart className="w-16 h-16 text-primary mx-auto mb-8 motion-safe:animate-pulse" />
            <h2 className="text-3xl md:text-6xl font-bold mb-8">{t('ctaTitle')}</h2>
            <p className="text-muted-foreground mb-10 max-w-xl mx-auto">
              {t('ctaDesc')}
            </p>
            <div className="flex justify-center gap-4">
              <Link href="/rutas-magicas">
                <RippleButton className="px-10 py-5 text-xl font-bold min-w-[200px]">
                  {t('ctaAction')}
                </RippleButton>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Gradient animation CSS */}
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
  )
}

export default AboutPage
