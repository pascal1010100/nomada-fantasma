"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, type Variants } from "framer-motion";
import { ArrowUpRight, ChevronDown, Ghost, Mail, MessageCircle, RotateCcw, Ship, X } from "lucide-react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CONTACT_INFO } from "@/app/lib/constants";
import { recordGhostOpen } from "@/app/lib/public-analytics";
import {
  DEFAULT_GHOST_POSITION, GHOST_SIZE,
  currentGuidePage, ghostViewportLayout, guideHelp, guideNudgePlacement, guidePanelPlacement, hasDragged, pointFromPosition, positionFromPoint,
  type GhostViewportLayout, type GuidePoint, type GuidePosition
} from "@/app/lib/ghost-guide";
import { useGhostGuidePage, useGhostSearchIndex } from "./GhostGuideContext";
import { MAP_GHOST_CLEAR_SELECTION_EVENT } from '@/app/[locale]/mapa/lib/mapCategoryState';
import MapQuickFilters from "@/app/[locale]/mapa/components/MapQuickFilters";
import GhostSearch from "./GhostSearch";
import GhostFactText from "./GhostFactText";
import { placeKey, shuttleJourneyIntent, type GhostJourneyIntent } from "@/app/lib/ghost-shuttle-guide";
import type { GhostBookingSelection } from './GhostShuttleGuide';
import ShuttleBookingModal from '@/app/[locale]/shuttles/components/ShuttleBookingModal';
import styles from "./ChatButton.motion.module.css";

type ChatButtonProps = { variant?: "ghost" | "ship"; label?: string };
type Drag = { pointerId: number; startX: number; startY: number; origin: GuidePoint; target: GuidePoint; moved: boolean };
type Layout = GhostViewportLayout;
type DetailAction = { label:string; title:string; contextLabel:string } & (
  { kind:'booking' } | { kind:'link'; href:string }
);

const subscribeHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;
const NUDGE_KEY = "nf-ghost-greeting-seen-v1";
// Spring feedback acts on the 24px mark only. Pointer motion never uses it.
const markFeedback = {
  rest: { scale: 1, y: 0, transition: { type: 'spring', stiffness: 540, damping: 34, mass: 0.62 } },
  pressed: { scale: 0.94, y: 0.25, transition: { type: 'spring', stiffness: 540, damping: 34, mass: 0.62 } },
  approach: { scale: [null, 1.10, 1], y: [null, -1, 0], transition: { duration: 0.44, times: [0, 0.42, 1], ease: [0.22, 1, 0.36, 1] } },
  reduced: { scale: 1, y: 0, transition: { duration: 0 } },
} satisfies Variants;
const CONSENT_SELECTOR = 'aside[aria-label="Preferencias de medición"],aside[aria-label="Analytics preferences"]';

function currentLayout(probe: HTMLElement | null): Layout {
  const viewport = window.visualViewport;
  const offsetX = viewport?.offsetLeft ?? 0;
  const offsetY = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? window.innerWidth;
  const height = viewport?.height ?? window.innerHeight;
  const safeArea = probe ? getComputedStyle(probe) : null;
  // Measure the actual fixed containing block. Mobile visual viewport bounds
  // may shrink without changing the CSS fixed bottom/right containing block.
  const fixedRect=probe?.getBoundingClientRect();
  const safe = (value?: string) => Math.max(16, parseFloat(value ?? "0") || 0);
  const nav = document.querySelector("header nav");
  const navBottom = nav?.getBoundingClientRect().bottom ?? offsetY;
  return ghostViewportLayout(
    {left:fixedRect?.left??0,top:fixedRect?.top??0,right:fixedRect?.right??window.innerWidth,bottom:fixedRect?.bottom??window.innerHeight},
    {left:offsetX,top:offsetY,right:offsetX+width,bottom:offsetY+height},
    {left:safe(safeArea?.paddingLeft),top:safe(safeArea?.paddingTop),right:safe(safeArea?.paddingRight),bottom:safe(safeArea?.paddingBottom)},
    navBottom,
  );
}

function sameLayout(a: Layout | null, b: Layout) {
  return a?.anchor.left === b.anchor.left && a?.anchor.top === b.anchor.top && a?.viewportHeight === b.viewportHeight && a?.bounds.left === b.bounds.left && a?.bounds.right === b.bounds.right && a?.bounds.top === b.bounds.top && a?.bounds.bottom === b.bounds.bottom;
}

export default function ChatButton({ variant = "ghost", label }: ChatButtonProps) {
  const t = useTranslations("Chat");
  const locale = useLocale();
  const pathname = usePathname() ?? '';
  const guide = guideHelp(pathname, locale);
  const currentPage = currentGuidePage(pathname, useGhostGuidePage());
  const mapData=currentPage?.kind==="map"?currentPage:null;
  const pageData = currentPage?.kind === "catalog" || currentPage?.kind==="map" ? null : currentPage;
  const [searchEngaged, setSearchEngaged] = useState(false);
  const [guideSession,setGuideSession]=useState(0);
  const [journey, setJourney] = useState<{ pathname:string; intent:GhostJourneyIntent }|null>(null);
  const intent=journey?.pathname===pathname?journey.intent:null;
  const setIntent=(next:GhostJourneyIntent|null)=>setJourney(next?{pathname,intent:next}:null);
  const index=useGhostSearchIndex();
  const currentRoute=index?.entries.find(entry=>entry.kind==='shuttle'&&entry.href===pathname);
  const [startGuided,setStartGuided]=useState(false);
  const [booking,setBooking]=useState<{pathname:string;selection:GhostBookingSelection}|null>(null);
  const pendingBooking=useRef<{pathname:string;selection:GhostBookingSelection}|null>(null);
  // Reset an abandoned modal even if the visitor later returns to this route.
  const [lastPath,setLastPath]=useState(pathname);
  if(lastPath!==pathname){setLastPath(pathname);setBooking(null);}
  const guideActive=intent?.kind==='shuttle';
  const contextualContact=guide.context!=='contact';
  const title = pageData?.name ?? t(`guide.help.${guide.context}.title`);
  const tip = pageData?.kind === 'route'
    ? pageData.schedule ? t('guide.detail.routeSchedule', { schedule: pageData.schedule }) : pageData.variants > 1 || pageData.departures > 1 ? t('guide.detail.routeMultiple') : t('guide.detail.routeCheck')
    : pageData?.kind === 'town'
      ? pageData.connection ? t('guide.detail.townConnection', { connection: pageData.connection }) : t('guide.detail.townCheck')
      : pageData?.kind === 'tour' ? t('guide.detail.tourTip', {duration: pageData.duration}) : t(`guide.help.${guide.context}.tip`);
  const contextLabel=t('guide.detail.thisPage');
  const pageAction:DetailAction|null = pageData?.kind === 'route'
    ? currentRoute?.services?.length
      ? {kind:'booking',label:pageData.variants>1?t('guide.intent.compareOptions'):t('guide.intent.requestAvailability'),title,contextLabel}
      : {kind:'link',href:pageData.pathname+'#route-options',label:pageData.variants>1?t('guide.intent.compareOptions'):t('guide.detail.footerRoute'),title,contextLabel}
    : pageData?.kind === 'town'
      ? {kind:'link',href:'/'+locale+'/mapa?town='+encodeURIComponent(pageData.townSlug),label:t('guide.detail.footerTown'),title,contextLabel}
      : pageData?.kind === 'tour' ? {kind:'link',href:pageData.pathname+'#tour-reservation',label:t('guide.detail.footerTour'),title,contextLabel} : null;
  const selectedRoute=intent?.kind==='shuttle'&&intent.origin&&intent.destination&&intent.href
    ? {title:intent.origin+' → '+intent.destination,href:intent.href} : null;
  // Never use a different page's action while the visitor is choosing/searching.
  const detailAction:DetailAction|null = intent?null:pageAction;
  const primaryFact = pageData?.facts?.[0]?.kind;
  const dialogueKey = pageData?.kind === "route" ? (primaryFact === "schedule" ? "routeSingle" : primaryFact === "departures" ? "routeChoices" : "route")
    : pageData?.kind === "tour" ? (primaryFact === "requirement" ? "tourRequirement" : primaryFact === "bring" ? "tourBring" : primaryFact === "meeting" ? "tourMeeting" : primaryFact === "duration" ? "tourDuration" : "tour")
    : pageData?.kind === "town" ? (primaryFact === "connection" ? "townConnection" : "town") : "route";
  const contextualMessage = pageData?.kind === 'route' ? t('guide.detail.routeMessage', { name: pageData.name })
    : pageData?.kind === 'town' ? t('guide.detail.townMessage', { name: pageData.name }) : pageData?.kind === 'tour' ? t('guide.detail.tourMessage',{name:pageData.name}) : t(`guide.help.${guide.context}.message`);
  const message = intent ? selectedRoute?t('guide.detail.routeMessage',{name:selectedRoute.title}):t('guide.intent.genericMessage') : contextualMessage;
  const contactTitle=intent?selectedRoute?.title??t('guide.intent.genericTitle'):title;
  const [openedPath, setOpenedPath] = useState<string | null>(null);
  const [panelNaturalHeight,setPanelNaturalHeight]=useState<number|null>(null);
  const [tripFooterHost,setTripFooterHost]=useState<HTMLDivElement|null>(null);
  const [position, setPosition] = useState<GuidePosition>(DEFAULT_GHOST_POSITION);
  const moved = position.x !== 1 || position.y !== 1;
  const [layout, setLayout] = useState<Layout | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [greeting, setGreeting] = useState(false);
  const mounted = useSyncExternalStore(subscribeHydration, getClientSnapshot, getServerSnapshot);
  const reduce = useReducedMotion();
  const liveX = useMotionValue(0);
  const liveY = useMotionValue(0);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const safeRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const previousPosition = useRef(position);
  const greeted = useRef(false);
  const greetingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const greetingHideRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const open = openedPath === pathname;
  const point = layout ? pointFromPosition(position, layout.bounds) : null;
  const anchor=layout?.anchor;
  const pointLeft=point?.left,pointTop=point?.top;
  const panelMode = pageData ? "detail" : guide.context==="home" ? "discovery" : guide.context==="map" ? (searchEngaged?"mapSearch":"map") : searchEngaged?"search":"help";
  const placement = point && layout ? guidePanelPlacement(point, layout.bounds, layout.viewportHeight, panelMode) : null;
  const greetingPlacement = point && layout ? guideNudgePlacement(point, layout.bounds) : null;
  const panelMounted=open&&placement!==null;

  const dismissGreeting = () => {
    greeted.current = true;
    setGreeting(false);
    if (greetingTimerRef.current) clearTimeout(greetingTimerRef.current);
    if (greetingHideRef.current) clearTimeout(greetingHideRef.current);
    try { sessionStorage.setItem(NUDGE_KEY, "1"); } catch { /* session preference only */ }
  };

  // The translation is relative to the measured CSS fixed anchor, not the
  // visual viewport default. During a resize/capture keep the intended pointer
  // target and clamp it immediately instead of jumping on release.
  useLayoutEffect(()=>{
    if(!layout||pointLeft===undefined||pointTop===undefined)return;
    const drag=dragRef.current;
    const target=drag?.moved?pointFromPosition(positionFromPoint(drag.target,layout.bounds),layout.bounds):{left:pointLeft,top:pointTop};
    if(drag?.moved)previousPosition.current=positionFromPoint(target,layout.bounds);
    liveX.set(target.left-layout.anchor.left);
    liveY.set(target.top-layout.anchor.top);
  },[layout,pointLeft,pointTop,dragging,liveX,liveY]);

  // Keep one stable outer height while inner steps change. ResizeObserver
  // measures natural content (not the scroll viewport) so it can also shrink.
  // No polling, scale distortion, or animation of the draggable launcher.
  useLayoutEffect(()=>{
    if(!panelMounted)return;
    const panel=panelRef.current;
    const header=panel?.querySelector<HTMLElement>('[data-ghost-panel-header]');
    const body=panel?.querySelector<HTMLElement>('[data-ghost-panel-body]');
    const inner=body?.querySelector<HTMLElement>('[data-ghost-panel-inner]');
    const footer=panel?.querySelector<HTMLElement>('[data-ghost-action-footer]');
    if(!panel||!header||!body||!inner||!footer)return;
    const measure=()=>{
      const bs=getComputedStyle(body),ps=getComputedStyle(panel);
      const px=(value:string)=>parseFloat(value)||0;
      const natural=Math.ceil(header.offsetHeight+inner.offsetHeight+footer.offsetHeight+px(bs.paddingTop)+px(bs.paddingBottom)+px(ps.borderTopWidth)+px(ps.borderBottomWidth));
      setPanelNaturalHeight(old=>old===natural?old:natural);
    };
    const observer=new ResizeObserver(measure);
    observer.observe(header);observer.observe(inner);observer.observe(footer);
    const frame=requestAnimationFrame(measure);
    return()=>{observer.disconnect();cancelAnimationFrame(frame);};
  },[panelMounted]);

  useLayoutEffect(() => {
    if (!mounted) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const next = currentLayout(safeRef.current);
      // Keep the position aligned in this animation frame; panel layout may
      // commit with React later. The CSS anchor remains bottom/right.
      const drag = dragRef.current;
      const target = drag?.moved
        ? pointFromPosition(positionFromPoint(drag.target, next.bounds), next.bounds)
        : pointFromPosition(previousPosition.current, next.bounds);
      if (drag?.moved) previousPosition.current = positionFromPoint(target, next.bounds);
      liveX.set(target.left - next.anchor.left);
      liveY.set(target.top - next.anchor.top);
      setLayout(old => sameLayout(old, next) ? old : next);
    };
    const measure = () => { if (!frame) frame = requestAnimationFrame(update); };
    measure();
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("orientationchange", measure, { passive: true });
    // Chrome's collapsing toolbar can report scroll before visualViewport
    // resize; observe the real fixed containing block too.
    window.addEventListener("scroll", measure, { passive: true });
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", measure);
    viewport?.addEventListener("scroll", measure);
    const observer = new ResizeObserver(measure);
    if (safeRef.current) observer.observe(safeRef.current);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
      window.removeEventListener("scroll", measure);
      viewport?.removeEventListener("resize", measure);
      viewport?.removeEventListener("scroll", measure);
    };
  }, [mounted, pathname, liveX, liveY]);

  // Decorative effects stop during scrolling and when the tab is hidden. No
  // per-frame JavaScript, layout animation, hitbox changes or pointer updates.
  useEffect(() => {
    if (!mounted || reduce) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let scrolling = false;
    const sync = () => {
      if (btnRef.current) btnRef.current.dataset.ghostPaused = String(scrolling || document.visibilityState !== 'visible');
    };
    const onScroll = () => {
      if (!scrolling) { scrolling = true; sync(); }
      clearTimeout(timer);
      timer = setTimeout(() => { scrolling = false; sync(); }, 450);
    };
    sync();
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [mounted, reduce]);

  useEffect(() => {
    if (!mounted || reduce || greeted.current || pathname.endsWith('/mapa')) return;
    try { if (sessionStorage.getItem(NUDGE_KEY) === "1") return; } catch { /* private browsing */ }
    const hide = () => {
      greeted.current = true;
      setGreeting(false);
      if (greetingTimerRef.current) clearTimeout(greetingTimerRef.current);
      if (greetingHideRef.current) clearTimeout(greetingHideRef.current);
      try { sessionStorage.setItem(NUDGE_KEY, "1"); } catch { /* session preference only */ }
    };
    const schedule = () => {
      if (greeted.current || document.querySelector(CONSENT_SELECTOR)) return;
      if (greetingTimerRef.current) clearTimeout(greetingTimerRef.current);
      greetingTimerRef.current = setTimeout(() => {
        const focused = document.activeElement;
        if (document.querySelector(CONSENT_SELECTOR)) return;
        if (document.querySelector('[aria-modal="true"]') || focused?.matches('input,textarea,select,[contenteditable="true"]')) {
          hide();
          return;
        }
        greeted.current = true;
        try { sessionStorage.setItem(NUDGE_KEY, "1"); } catch { /* session preference only */ }
        setGreeting(true);
        greetingHideRef.current = setTimeout(() => setGreeting(false), 4200);
      }, 2200);
    };
    const dismissOnInteraction = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(CONSENT_SELECTOR)) return;
      hide();
    };
    schedule();
    const observer = new MutationObserver(records => {
      if (records.some(record => [...record.removedNodes].some(node => node instanceof HTMLElement && (node.matches(CONSENT_SELECTOR) || node.querySelector(CONSENT_SELECTOR))))) schedule();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", hide, { passive: true, once: true });
    document.addEventListener("pointerdown", dismissOnInteraction, { passive: true });
    document.addEventListener("focusin", dismissOnInteraction);
    return () => {
      observer.disconnect();
      if (greetingTimerRef.current) clearTimeout(greetingTimerRef.current);
      if (greetingHideRef.current) clearTimeout(greetingHideRef.current);
      window.removeEventListener("scroll", hide);
      document.removeEventListener("pointerdown", dismissOnInteraction);
      document.removeEventListener("focusin", dismissOnInteraction);
    };
  }, [mounted, reduce, pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target || btnRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpenedPath(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      setOpenedPath(null);
      btnRef.current?.focus();
    };
    const frame = requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>("[data-ghost-panel-heading]")?.focus({ preventScroll: true }));
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const whatsappHref = `${CONTACT_INFO.whatsappLink}?text=${encodeURIComponent(message)}`;
  const emailHref = `mailto:${CONTACT_INFO.email}?subject=${encodeURIComponent(contactTitle)}&body=${encodeURIComponent(message)}`;

  const applyPosition = (next: GuidePosition) => {
    previousPosition.current = next;
    setPosition(next);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!event.isPrimary || event.button !== 0 || !layout || !anchor) return;
    suppressClick.current = false;
    setPressed(true);
    liveX.stop();
    liveY.stop();
    const rect=event.currentTarget.getBoundingClientRect();
    const origin={left:rect.left,top:rect.top};
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, origin, target:origin, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!layout || !anchor || !drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && !hasDragged(drag.startX, drag.startY, event.clientX, event.clientY)) return;
    if (!drag.moved) {
      drag.moved = true;
      suppressClick.current = true;
      setPressed(false);
      setDragging(true);
      setOpenedPath(null);
    }
    const next = { left: drag.origin.left + event.clientX - drag.startX, top: drag.origin.top + event.clientY - drag.startY };
    drag.target=next;
    const nextPosition = positionFromPoint(next, layout.bounds);
    previousPosition.current = nextPosition;
    const clamped = pointFromPosition(nextPosition, layout.bounds);
    liveX.set(clamped.left - anchor.left);
    liveY.set(clamped.top - anchor.top);
  };

  const finishDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setPressed(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (!drag.moved || !layout) return;
    setDragging(false);
    suppressClick.current = true;
    const next = pointFromPosition(previousPosition.current, layout.bounds);
    applyPosition(positionFromPoint(next, layout.bounds));
  };

  const onButtonKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (!layout || !point) return;
    const step = 36;
    const offsets: Record<string, [number, number]> = { ArrowUp: [0, -step], ArrowDown: [0, step], ArrowLeft: [-step, 0], ArrowRight: [step, 0] };
    if (event.key === 'Home') {
      event.preventDefault();
      applyPosition(DEFAULT_GHOST_POSITION);
    } else if (offsets[event.key]) {
      event.preventDefault();
      const [x, y] = offsets[event.key];
      applyPosition(positionFromPoint({ left: point.left + x, top: point.top + y }, layout.bounds));
    }
  };

  const startCurrentRoute=()=>{
    if(!currentRoute?.origin||!currentRoute.destination||!currentRoute.services?.length)return false;
    setStartGuided(true);setSearchEngaged(true);setIntent(shuttleJourneyIntent(index?.entries??[],placeKey(currentRoute.origin),placeKey(currentRoute.destination),locale));
    return true;
  };
  const close = (restoreFocus = true) => {
    setOpenedPath(null);
    setIntent(null);
    if (restoreFocus) btnRef.current?.focus({ preventScroll: true });
  };

  const primaryAction=detailAction && (detailAction.kind==='booking'?
                  <button type="button" onClick={()=>{if(startCurrentRoute())setGuideSession(session=>session+1);}} data-ghost-primary-action data-ghost-action-kind="booking" aria-label={(pageData?.kind==='tour'?t('guide.landing.consultTour'):detailAction.label)+': '+detailAction.title} className={"group flex min-h-11 min-w-0 w-full items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary "+(pageData?.kind==="town"?"border border-border bg-background/60 text-foreground hover:border-primary/50":"bg-primary text-primary-foreground hover:opacity-90")}>
                    <span className="min-w-0"><span className="block text-[10px] font-medium leading-tight">{detailAction.contextLabel}</span><span className="block text-xs font-bold leading-tight">{pageData?.kind==='tour'?t('guide.landing.consultTour'):detailAction.label}</span></span><ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0"/>
                  </button>:
                  <Link href={detailAction.href} onClick={()=>{close(false);if(detailAction.href===pathname+'#route-options')requestAnimationFrame(()=>document.getElementById('route-options')?.focus({preventScroll:true}));}} data-ghost-primary-action data-ghost-action-kind="link" aria-label={(pageData?.kind==='tour'?t('guide.landing.consultTour'):detailAction.label)+': '+detailAction.title} className={"group flex min-h-11 min-w-0 w-full items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary "+(pageData?.kind==="town"?"border border-border bg-background/60 text-foreground hover:border-primary/50":"bg-primary text-primary-foreground hover:opacity-90")}>
                    <span className="min-w-0"><span className="block text-[10px] font-medium leading-tight">{detailAction.contextLabel}</span><span className="block text-xs font-bold leading-tight">{pageData?.kind==='tour'?t('guide.landing.consultTour'):detailAction.label}</span></span><ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0"/>
                  </Link>);
  if (!mounted) return null;
  return createPortal(
    <>
      <div ref={safeRef} aria-hidden="true" className="pointer-events-none invisible fixed inset-0" style={{ padding: 'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)' }} />
      <span id="ghost-guide-position-help" className="sr-only">{t("guide.positionHelp")}</span>
      <motion.button
        ref={btnRef}
        type="button"
        data-ghost-guide-trigger
        data-ghost-surface={variant === "ghost" ? (open ? "open" : "closed") : undefined}
        data-ghost-idle={!reduce && !pressed && !dragging && !open && !pathname.endsWith("/mapa")}
        aria-label={label || t("buttonLabel")}
        aria-describedby="ghost-guide-position-help"
        aria-controls={open ? "quick-contact-panel" : undefined}
        aria-expanded={open}
        title={t("tooltip")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={event => finishDrag(event)}
        onPointerCancel={finishDrag}
        onLostPointerCapture={finishDrag}
        onKeyDown={onButtonKeyDown}
        onClick={event => {
          if (suppressClick.current && event.detail !== 0) { suppressClick.current = false; return; }
          dismissGreeting();
          if (!open) { recordGhostOpen(pageData?.kind ?? guide.context); setSearchEngaged(false); setPanelNaturalHeight(null); setIntent(null); setStartGuided(false); setGuideSession(session=>session+1); pendingBooking.current=null; startCurrentRoute(); }
          setOpenedPath(open ? null : pathname);
        }}
        className={`
            fixed z-30 h-14 w-14
            rounded-full border border-primary/30 shadow-[0_8px_24px_-12px_hsl(var(--primary)/0.45)]
            flex items-center justify-center
            text-primary bg-card
            outline-none transition-colors hover:border-primary/60 hover:bg-muted
            focus-visible:ring-4 focus-visible:ring-[hsl(var(--primary)/0.35)] motion-reduce:transition-none
            ${styles.launcher} touch-none select-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}
          `}
        style={{
            position: "fixed",
            inset: `auto max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) auto`,
            x: liveX,
            y: liveY,
          }}
      >
        <span aria-hidden="true" data-ghost-inner-ring className="pointer-events-none absolute inset-1 rounded-full border border-primary/15" />
        <span aria-hidden="true" className={styles.haze} data-ghost-haze />
        <span aria-hidden="true" className={styles.response} data-ghost-response />
        <motion.span aria-hidden="true" data-ghost-mark-feedback initial={false}
          className="pointer-events-none relative grid h-6 w-6 shrink-0 place-items-center"
          variants={markFeedback} animate={reduce ? 'reduced' : pressed && !dragging ? 'pressed' : open ? 'approach' : 'rest'}>
          {variant === "ship" ? <Ship aria-hidden="true" className={`relative h-6 w-6 ${styles.mark}`} strokeWidth={1.8} /> : <Ghost aria-hidden="true" className={`relative h-6 w-6 ${styles.mark}`} strokeWidth={1.8} />}
        </motion.span>
      </motion.button>
      <AnimatePresence>
        {greeting && !open && !dragging && !reduce && greetingPlacement && (
          <motion.div
            data-ghost-guide-greeting
            aria-hidden="true"
            style={greetingPlacement}
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 3 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="pointer-events-none fixed z-30 rounded-xl border border-primary/35 bg-card px-3 py-2 text-sm font-medium leading-tight text-foreground shadow-[0_8px_20px_-8px_rgba(0,0,0,0.34)]"
          >
            {t("guide.greeting")}
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence onExitComplete={()=>{
        const pending=pendingBooking.current;
        pendingBooking.current=null;
        if(pending?.pathname===pathname&&!document.querySelector('[aria-modal="true"]'))setBooking(pending);
      }}>
        {open && placement && (
          <motion.div
            ref={panelRef}
            id="quick-contact-panel"
            data-ghost-panel-mode={panelMode}
            role="region"
            aria-label={t("guide.menuLabel")}
            initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.98 }}
            transition={{ duration: reduce ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            style={{ ...placement, height:panelNaturalHeight===null?undefined:Math.min(panelNaturalHeight,placement.maxHeight), transformOrigin: point && placement.left < point.left ? "right center" : "left center" }}
            className={`fixed z-40 flex flex-col overflow-hidden overscroll-contain rounded-2xl border border-border bg-card text-card-foreground shadow-[0_18px_48px_-16px_rgba(0,0,0,0.48)] ${styles.panel}`}
          >
            <div data-ghost-panel-header className="flex shrink-0 items-center gap-2 px-3.5 pt-2.5">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-primary" />
              <h2 data-ghost-panel-heading tabIndex={-1} className="min-w-0 flex-1 text-sm font-semibold outline-none tracking-tight text-foreground">{t("guide.title")}</h2>
              {moved && <button type="button" aria-label={t("guide.reset")} title={t("guide.reset")} onClick={() => applyPosition(DEFAULT_GHOST_POSITION)} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><RotateCcw aria-hidden className="h-4 w-4" /></button>}
              <button type="button" onClick={() => close()} aria-label={t("guide.close")} className="-mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><X aria-hidden className="h-4 w-4" /></button>
            </div>
            <div data-ghost-panel-body className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pb-2">
              <div data-ghost-panel-inner><GhostSearch key={pathname+':'+guideSession} onNavigate={() => close(false)} onEngagementChange={setSearchEngaged} onIntentChange={setIntent} startGuided={startGuided} onBook={selection=>{pendingBooking.current={pathname,selection};close();}} reduced={reduce} pathname={pathname} context={guide.context} pageData={pageData} primaryAction={primaryAction} tripFooterHost={tripFooterHost}>
              {pageData && <div data-ghost-context-tip className="px-0.5 pb-1">
                <p className="text-xs font-medium leading-snug text-primary">{t("guide.dialogue."+dialogueKey,{name:title})}</p>
                {pageData.kind!=="town"&&<p className="mt-0.5 text-sm font-semibold leading-snug text-foreground">{title}</p>}
                {pageData.facts?.length?<div className="mt-0.5 space-y-0.5 text-xs leading-snug text-muted-foreground">{pageData.facts.map((fact,i)=><GhostFactText key={fact.kind+i} fact={fact} conversational className="block"/>)}</div>:<p className="mt-0.5 text-xs leading-snug text-muted-foreground">{tip}</p>}
              </div>}
              {guide.action.kind === "mapFilters" ? <>
                <div data-ghost-map-context className="px-0.5 pb-1">
                  <p className="text-sm font-semibold text-foreground">{t("guide.dialogue."+(mapData?.focus==="banks"?"mapBanks":mapData?.focus==="docks"?"mapDocks":mapData?.focus==="both"?"mapBoth":"map"))}</p>
                  <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{mapData?t("guide.dialogue.mapPlace",{name:mapData.name,count:mapData.visiblePlaces}):t("guide.adaptive.mapFallback")}{mapData&&" "+t("guide.adaptive.mapFocus."+mapData.focus)}</p>
                </div>
                {(mapData?.selectedName||mapData?.nearbyCount)&&<div className="rounded-lg border border-border bg-background/60 p-2"><p data-ghost-map-selection className="text-xs font-medium">{mapData.selectedName?t('guide.landing.selectedPlace',{name:mapData.selectedName}):t('guide.landing.selectedNearby',{count:mapData.nearbyCount??0})}</p><button type="button" data-ghost-map-clear onClick={()=>{window.dispatchEvent(new Event(MAP_GHOST_CLEAR_SELECTION_EVENT));document.querySelector<HTMLElement>('[data-ghost-panel-heading]')?.focus({preventScroll:true});}} className="min-h-11 text-xs font-semibold text-primary underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{t('guide.landing.clearSelection')}</button></div>}
                <MapQuickFilters surface="ghost" />
              </> : !pageData&&guide.context==="contact" ? (
                <details className="group mt-1 rounded-lg border-b border-border/75">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-1 text-sm font-medium text-foreground hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                    {t("guide.help.contact.action")}<ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                  </summary>
                  <p className="px-1 pb-3 text-xs leading-relaxed text-muted-foreground">{t("guide.help.contact.answer")}</p>
                </details>
              ) : !pageData&&guide.context==="tour" ? <p className="px-1 text-xs text-muted-foreground">{t("guide.adaptive.tourFallback")}</p> : null}
              </GhostSearch></div>
            </div>
              <div data-ghost-action-footer className="flex shrink-0 items-center gap-2 border-t border-border/50 bg-card px-3.5 pb-3 pt-2">
                <div ref={setTripFooterHost} data-ghost-trip-footer-slot className="min-w-0 flex-1 empty:hidden" />
                <a data-ghost-contact-action href={whatsappHref} target="_blank" rel="noopener noreferrer" onClick={() => close()} aria-label={t("guide.chatTeam")} title={t("guide.chatTeam")} className={detailAction||guideActive||contextualContact?"flex h-11 w-[52px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border border-primary/40 text-primary hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary":"flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-2 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"}>
                  <MessageCircle aria-hidden className="h-4 w-4 shrink-0" />{detailAction||guideActive||contextualContact?<span className="text-[9px] font-medium leading-none">WhatsApp</span>:t("guide.chatTeam")}
                </a>
                <a href={emailHref} onClick={() => close()} aria-label={t("emailAction")} title={t("emailAction")} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-border text-primary hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><Mail aria-hidden className="h-4 w-4" /></a>
              </div>
          </motion.div>
        )}
      </AnimatePresence>
      {booking?.pathname===pathname&&<ShuttleBookingModal key={booking.selection.route.id} isOpen shuttle={booking.selection.route} initialTrip={booking.selection.trip} analyticsOrigin="ghost" onClose={()=>setBooking(null)}/>}
    </>,
    document.body
  );
}
