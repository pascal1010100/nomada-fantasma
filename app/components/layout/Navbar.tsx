// app/components/layout/Navbar.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from "react";
import { Menu, X, Map, MessageCircle, Home, ChevronRight, Ghost, Compass, Info, Bus } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { createPortal } from "react-dom";
import ThemeToggle from "../ui/ThemeToggle";
import InstagramLink from "../ui/InstagramLink";
import LanguageSwitcher from "../LanguageSwitcher";
import { useTranslations, useLocale } from "next-intl";
import { buttonClassNames } from "../ui/Button";
import { cn } from "@/app/lib/utils";

type TranslationFn = (key: string) => string;
type LinkItem = { href: string; label: string; icon: ComponentType<{ className?: string }> };

const getLinks = (t: TranslationFn): LinkItem[] => [
  { href: "/", label: t("home"), icon: Home },
  { href: "/mapa", label: t("map"), icon: Map },
  { href: "/rutas-magicas", label: t("routes"), icon: Compass },
  { href: "/shuttles", label: t("shuttles"), icon: Bus },
  { href: "/sobre-nosotros", label: t("about"), icon: Info },
  { href: "/contacto", label: t("contact"), icon: MessageCircle },
];

// Render the drawer above the page shell *and* the contact button, which
// is itself rendered into document.body. Keep the server and initial client
// markup identical while hydrating.
const subscribeHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

export default function Navbar() {
  const t = useTranslations("Navigation");
  const locale = useLocale();
  const pathname = usePathname() || "/";
  const prefersReduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const mounted = useSyncExternalStore(subscribeHydration, getClientSnapshot, getServerSnapshot);
  const [scrolled, setScrolled] = useState(false);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const rafId = useRef<number | null>(null);

  const isHome = pathname === `/${locale}` || pathname === `/${locale}/` || pathname === "/";
  const hasHero = isHome || pathname === `/${locale}/rutas-magicas` || pathname === `/${locale}/rutas-magicas/`;

  const isActive = (href: string) => {
    // Standardize href and pathname to compare without locale prefix
    const cleanPath = pathname === `/${locale}` ? "/" : pathname.replace(`/${locale}`, "") || "/";
    return href === "/" ? cleanPath === "/" : (cleanPath === href || cleanPath.startsWith(href + "/"));
  };

  useEffect(() => {
    const onScroll = () => {
      if (rafId.current !== null) return;
      rafId.current = requestAnimationFrame(() => {
        rafId.current = null;
        setScrolled(window.scrollY > 10);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (rafId.current !== null) cancelAnimationFrame(rafId.current);
      rafId.current = null;
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1280px)");
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => {
      drawerRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key !== "Tab" || !drawerRef.current) return;
      const drawer = drawerRef.current;
      const items = Array.from(drawer.querySelectorAll<HTMLElement>(FOCUSABLE))
        .filter(el => !el.hasAttribute("disabled") && el.getAttribute("aria-hidden") !== "true" && el.getClientRects().length > 0);
      if (!items.length) {
        e.preventDefault();
        drawer.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const focused = document.activeElement;
      if (e.shiftKey && (focused === first || !drawer.contains(focused))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (focused === last || !drawer.contains(focused))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-[90] w-full">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white/90 focus:px-3 focus:py-2 focus:text-slate-900 dark:focus:bg-slate-900/90 dark:focus:text-white"
      >
        {t("skip")}
      </a>

      <div
        suppressHydrationWarning
        className={`fixed left-0 right-0 top-0 z-[90] pt-[env(safe-area-inset-top)] transition-[background-color,border-color,box-shadow] duration-300 motion-reduce:transition-none ${scrolled || !hasHero
          ? "bg-background/90 backdrop-blur-xl border-b border-border/60 shadow-sm"
          : "bg-transparent border-b border-transparent"
          }`}
      >
        <nav aria-label={locale === "es" ? "Principal" : "Main navigation"} className="mx-auto flex min-h-[var(--nf-navbar-height)] max-w-[1440px] items-center justify-between gap-2 py-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:gap-3 sm:px-6 sm:py-2.5 lg:px-8">
          <Link href={`/${locale}`} className="group inline-flex min-h-[44px] min-w-0 items-center gap-1.5 sm:gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center sm:h-9 sm:w-9 justify-center rounded-full border border-primary/20 bg-card/70 transition-colors group-hover:border-primary/50">
              <Ghost aria-hidden="true" className="h-4 w-4 text-primary" />
            </span>
            <span className="min-w-0 text-sm font-semibold leading-tight tracking-[-0.035em] max-[360px]:text-xs">{t("brandName")}</span>
          </Link>

          <ul className="hidden items-center gap-1 xl:flex">
            {getLinks(t).map(({ href, label }) => {
              const active = isActive(href);
              const localizedHref = href === "/" ? `/${locale}` : `/${locale}${href}`;

              return (
                <li key={href} className="relative">
                  <Link
                    href={localizedHref}
                    aria-current={active ? "page" : undefined}
                    className={`relative inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors hover:bg-muted/60 hover:text-foreground motion-reduce:transition-none ${active ? "bg-muted/70 text-foreground after:absolute after:bottom-[5px] after:left-1/2 after:h-[2px] after:w-3 after:-translate-x-1/2 after:rounded-full after:bg-primary" : "text-muted-foreground"}` }
                  >
                    <span className="text-sm">{label}</span>
                  </Link>
                </li>
              );
            })}
            <li className="pl-1"><LanguageSwitcher /></li>
            <li className="pl-1"><ThemeToggle /></li>
          </ul>

          <div className="flex shrink-0 items-center gap-1 max-[360px]:gap-0.5 xl:hidden">
            <LanguageSwitcher compact />
            <ThemeToggle compact />
            <button
              aria-label={open ? t("closeMenu") : t("openMenu")}
              aria-expanded={open}
              aria-controls={open ? "mobile-drawer" : undefined}
              type="button"
              onClick={() => setOpen((v) => !v)}
              className={cn(buttonClassNames("ghost", "sm"), "h-11 w-11 rounded-xl p-0")}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </nav>
      </div>

      {mounted && createPortal(
        <AnimatePresence>
        {open && (
          <>
            <motion.button
              key="overlay"
              aria-label={t("closeMenu")}
              tabIndex={-1}
              onClick={() => setOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReduced ? 0 : 0.18 }}
              className="xl:hidden fixed inset-0 z-[95] bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              key="drawer"
              ref={drawerRef}
              id="mobile-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="mobile-menu-title"
              tabIndex={-1}
              initial={prefersReduced ? false : { x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: prefersReduced ? 0 : "100%" }}
              transition={{ type: "tween", duration: prefersReduced ? 0 : 0.22 }}
              className="fixed right-0 top-0 z-[100] flex h-dvh w-[min(92vw,420px)] flex-col overflow-hidden border-l border-border bg-card text-foreground shadow-2xl xl:hidden"
            >
              {/* A restrained, static exploration motif in the brand header.
                  Avoid a full-screen grid so the navigation remains the focus. */}
              <div className="relative shrink-0 overflow-hidden border-b border-border/80 bg-gradient-to-br from-primary/[0.09] via-card to-card pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-5 pt-[max(0.875rem,env(safe-area-inset-top))]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-28 -top-40 h-96 w-96 rounded-full [mask-image:radial-gradient(circle,black_20%,transparent_72%)]"
                  style={{ backgroundImage: "repeating-radial-gradient(circle, transparent 0px, transparent 29px, hsl(var(--primary) / 0.13) 30px, transparent 31px)" }}
                />
                <div className="relative mb-2 flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">
                    <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    Atitlán · Guatemala
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={t("closeMenu")}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border bg-card/80 text-foreground transition-colors hover:border-primary/60 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
                  >
                    <X aria-hidden="true" className="h-[19px] w-[19px]" strokeWidth={1.7} />
                  </button>
                </div>
                <div className="relative flex items-center gap-3">
                  <Image src="/brand/favicon-source.png" alt="" width={256} height={256}
                    className="h-[58px] w-[58px] shrink-0 sm:h-[68px] sm:w-[68px]" unoptimized />
                  <div className="min-w-0">
                    <h2 id="mobile-menu-title" className="text-[clamp(1.4rem,5.6vw,1.8rem)] font-semibold leading-[1.07] tracking-[-0.05em]">
                      Nómada Fantasma
                    </h2>
                    <p className="mt-1.5 text-sm font-medium leading-tight tracking-tight text-muted-foreground">{t("slogan")}</p>
                  </div>
                </div>
              </div>

              <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
                <nav aria-label={t("menu")} className="pb-5 pt-5">
                  {[
                    { title: t("explore"), links: getLinks(t).slice(0, 3) },
                    { title: t("planTrip"), links: getLinks(t).slice(3) },
                  ].map(({ title, links }, sectionIndex) => (
                    <div key={title} className={sectionIndex > 0 ? "mt-5 border-t border-border/80 pt-5" : ""}>
                      <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{title}</p>
                      <ul className="space-y-1">
                        {links.map(({ href, label, icon: Icon }) => {
                          const active = isActive(href);
                          const localizedHref = href === "/" ? `/${locale}` : `/${locale}${href}`;
                          return (
                            <li key={href}>
                              <Link
                                href={localizedHref}
                                aria-current={active ? "page" : undefined}
                                onClick={() => setOpen(false)}
                                className={cn(
                                  "group relative flex min-h-[50px] items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-[15px] font-medium tracking-tight text-foreground transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none",
                                  active ? "border-primary/20 bg-primary/[0.09] font-semibold" : "hover:bg-muted/70"
                                )}
                              >
                                {active && <span aria-hidden="true" className="absolute left-0 top-3 bottom-3 w-[3px] rounded-full bg-primary" />}
                                <Icon aria-hidden="true" className={cn("h-[19px] w-[19px] shrink-0", active ? "text-primary" : "text-muted-foreground")} />
                                <span className="min-w-0 flex-1">{label}</span>
                                <ChevronRight aria-hidden="true" className={cn("h-4 w-4 shrink-0", active ? "text-primary" : "text-muted-foreground/70 group-hover:text-foreground")} />
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </nav>

                <div className="mt-auto shrink-0 border-t border-border/80 pt-4 pb-[max(1.125rem,env(safe-area-inset-bottom))]" data-mobile-menu-footer>
                  <InstagramLink locale={locale} className="w-full justify-start rounded-xl bg-background/50" onClick={() => setOpen(false)} />
                  <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">© {new Date().getFullYear()} Nómada Fantasma</p>
                </div>
              </div>
            </motion.div>
          </>
        )}
        </AnimatePresence>,
        document.body
      )}
    </header>
  );
}
