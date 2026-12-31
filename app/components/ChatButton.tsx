"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Bus, Compass, Info, Mail, Map, MessageCircle, Move, RotateCcw, Ship, X } from "lucide-react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CONTACT_INFO } from "@/app/lib/constants";
import {
  DEFAULT_GHOST_POSITION, GHOST_POSITION_KEY, GHOST_SIZE,
  guideActions, guidePanelPlacement, hasDragged, normalizeGhostPosition, pointFromPosition, positionFromPoint,
  type GuideActionId, type GuideBounds, type GuidePoint, type GuidePosition
} from "@/app/lib/ghost-guide";

type ChatButtonProps = { variant?: "ghost" | "ship"; label?: string };
type Drag = { pointerId: number; startX: number; startY: number; origin: GuidePoint; moved: boolean };
type Layout = { bounds: GuideBounds; viewportHeight: number };

const subscribeHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;
const icons = { shuttles: Bus, schedule: Bus, destinations: Compass, map: Map, howItWorks: Info, contact: MessageCircle, tour: Compass };
const CONSENT_SELECTOR = 'aside[aria-label="Preferencias de medición"],aside[aria-label="Analytics preferences"]';

function readPosition(): GuidePosition {
  try {
    return typeof window === "undefined" ? DEFAULT_GHOST_POSITION : normalizeGhostPosition(JSON.parse(localStorage.getItem(GHOST_POSITION_KEY) ?? 'null'));
  } catch { return DEFAULT_GHOST_POSITION; }
}

function savePosition(position: GuidePosition) {
  try { localStorage.setItem(GHOST_POSITION_KEY, JSON.stringify(position)); } catch { /* privacy mode can disallow storage */ }
}

function currentLayout(probe: HTMLElement | null): Layout {
  const viewport = window.visualViewport;
  const offsetX = viewport?.offsetLeft ?? 0;
  const offsetY = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? window.innerWidth;
  const height = viewport?.height ?? window.innerHeight;
  const safeArea = probe ? getComputedStyle(probe) : null;
  const safe = (value?: string) => Math.max(12, parseFloat(value ?? "0") || 0);
  const nav = document.querySelector("header nav");
  const navBottom = nav?.getBoundingClientRect().bottom ?? offsetY;
  const consent = document.querySelector(CONSENT_SELECTOR)?.getBoundingClientRect();
  const left = offsetX + safe(safeArea?.paddingLeft);
  const top = Math.max(offsetY + safe(safeArea?.paddingTop), navBottom + 12);
  const right = Math.max(left + GHOST_SIZE, offsetX + width - safe(safeArea?.paddingRight));
  const bottomLimit = offsetY + height - safe(safeArea?.paddingBottom);
  // Do not cover the choice about analytics consent, including on narrow phones.
  const consentLimit = consent && consent.height > 0 && consent.top > top + GHOST_SIZE && consent.bottom > offsetY ? consent.top - 12 : bottomLimit;
  return {
    viewportHeight: window.innerHeight,
    bounds: { left, top, right, bottom: Math.max(top + GHOST_SIZE, Math.min(bottomLimit, consentLimit)) },
  };
}

function sameLayout(a: Layout | null, b: Layout) {
  return a?.viewportHeight === b.viewportHeight && a?.bounds.left === b.bounds.left && a?.bounds.right === b.bounds.right && a?.bounds.top === b.bounds.top && a?.bounds.bottom === b.bounds.bottom;
}

export default function ChatButton({ variant = "ghost", label }: ChatButtonProps) {
  const t = useTranslations("Chat");
  const locale = useLocale();
  const pathname = usePathname() ?? '';
  const guide = guideActions(pathname, locale);
  const [openedPath, setOpenedPath] = useState<string | null>(null);
  const [position, setPosition] = useState<GuidePosition>(readPosition);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [dragging, setDragging] = useState(false);
  const mounted = useSyncExternalStore(subscribeHydration, getClientSnapshot, getServerSnapshot);
  const reduce = useReducedMotion();
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const safeRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const previousPosition = useRef(position);
  const open = openedPath === pathname;
  const point = layout ? pointFromPosition(position, layout.bounds) : null;
  const placement = point && layout ? guidePanelPlacement(point, layout.bounds, layout.viewportHeight) : null;

  useEffect(() => {
    if (!mounted) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = currentLayout(safeRef.current);
        setLayout(old => sameLayout(old, next) ? old : next);
      });
    };
    measure();
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("orientationchange", measure, { passive: true });
    window.visualViewport?.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("scroll", measure);
    // Consent UI is mounted asynchronously; measure only when it appears/disappears.
    const observer = new MutationObserver(records => {
      if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node instanceof HTMLElement && (node.matches(CONSENT_SELECTOR) || node.querySelector(CONSENT_SELECTOR))))) measure();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
      window.visualViewport?.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("scroll", measure);
    };
  }, [mounted, pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target || btnRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpenedPath(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (!btnRef.current?.contains(document.activeElement) && !panelRef.current?.contains(document.activeElement)) return;
      event.preventDefault();
      setOpenedPath(null);
      btnRef.current?.focus();
    };
    const frame = requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>("a[href]")?.focus({ preventScroll: true }));
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const whatsappHref = useMemo(() => {
    const message = locale === "en"
      ? "Hi Nomada Fantasma, I need help planning or booking my trip."
      : "Hola Nómada Fantasma, necesito ayuda para planificar o reservar mi viaje.";
    return `${CONTACT_INFO.whatsappLink}?text=${encodeURIComponent(message)}`;
  }, [locale]);

  const emailHref = useMemo(() => {
    const subject = locale === "en" ? "Trip planning help" : "Ayuda para planificar mi viaje";
    return `mailto:${CONTACT_INFO.email}?subject=${encodeURIComponent(subject)}`;
  }, [locale]);

  const applyPosition = (next: GuidePosition, persist = false) => {
    previousPosition.current = next;
    setPosition(next);
    if (persist) savePosition(next);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!event.isPrimary || event.button !== 0 || !layout || !point) return;
    suppressClick.current = false;
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, origin: point, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!layout || !drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && !hasDragged(drag.startX, drag.startY, event.clientX, event.clientY)) return;
    if (!drag.moved) {
      drag.moved = true;
      suppressClick.current = true;
      setDragging(true);
      setOpenedPath(null);
    }
    const next = { left: drag.origin.left + event.clientX - drag.startX, top: drag.origin.top + event.clientY - drag.startY };
    applyPosition(positionFromPoint(next, layout.bounds));
  };

  const finishDrag = (event: ReactPointerEvent<HTMLButtonElement>, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (!drag.moved || !layout) return;
    setDragging(false);
    suppressClick.current = true;
    const next = pointFromPosition(previousPosition.current, layout.bounds);
    applyPosition(positionFromPoint(next, layout.bounds, !cancelled), true);
  };

  const onButtonKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (!layout || !point) return;
    const step = 36;
    const offsets: Record<string, [number, number]> = { ArrowUp: [0, -step], ArrowDown: [0, step], ArrowLeft: [-step, 0], ArrowRight: [step, 0] };
    if (event.key === 'Home') {
      event.preventDefault();
      applyPosition(DEFAULT_GHOST_POSITION, true);
    } else if (offsets[event.key]) {
      event.preventDefault();
      const [x, y] = offsets[event.key];
      applyPosition(positionFromPoint({ left: point.left + x, top: point.top + y }, layout.bounds), true);
    }
  };

  const close = (restoreFocus = true) => {
    setOpenedPath(null);
    if (restoreFocus) btnRef.current?.focus({ preventScroll: true });
  };

  const actionLink = (id: GuideActionId, href: string) => {
    const Icon = icons[id];
    return <Link key={id} href={href} onClick={() => close(false)}
      className="group flex min-h-12 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none">
      <Icon aria-hidden className="h-5 w-5 shrink-0 text-primary" strokeWidth={1.7} />
      <span className="min-w-0 flex-1">{t(`guide.actions.${id}`)}</span>
      <ArrowUpRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
    </Link>;
  };

  if (!mounted) return null;
  return createPortal(
    <>
      <div ref={safeRef} aria-hidden="true" className="pointer-events-none invisible fixed inset-0" style={{ padding: 'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)' }} />
      <span id="ghost-guide-position-help" className="sr-only">{t("guide.positionHelp")}</span>
      <motion.button
        ref={btnRef}
        type="button"
        data-ghost-guide-trigger
        aria-label={label || t("buttonLabel")}
        aria-describedby="ghost-guide-position-help"
        aria-controls={open ? "quick-contact-panel" : undefined}
        aria-expanded={open}
        title={t("guide.triggerTitle")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={event => finishDrag(event)}
        onPointerCancel={event => finishDrag(event, true)}
        onLostPointerCapture={event => finishDrag(event, true)}
        onKeyDown={onButtonKeyDown}
        onClick={event => {
          if (suppressClick.current && event.detail !== 0) { suppressClick.current = false; return; }
          setOpenedPath(open ? null : pathname);
        }}
        className={`fixed z-30 grid h-14 w-14 touch-none select-none place-items-center rounded-full border border-primary/45 bg-card text-primary shadow-[0_10px_24px_-8px_hsl(var(--background)/0.8)] outline-none transition-shadow hover:shadow-[0_12px_26px_-8px_hsl(var(--primary)/0.35)] focus-visible:ring-4 focus-visible:ring-primary/50 motion-reduce:transition-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={point ? { left: point.left, top: point.top } : { right: "max(16px, env(safe-area-inset-right))", bottom: "max(16px, env(safe-area-inset-bottom))" }}
        whileTap={reduce ? {} : { scale: 0.98 }}
      >
        {variant === "ship" ? <Ship aria-hidden="true" className="h-6 w-6" strokeWidth={1.8} /> :
          // Use the existing mark, not a new generic ghost symbol.
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/brand/favicon-source.png" alt="" width={48} height={48} draggable={false} className="pointer-events-none h-12 w-12 object-contain" />}
      </motion.button>
      <AnimatePresence>
        {open && placement && (
          <motion.div
            ref={panelRef}
            id="quick-contact-panel"
            role="region"
            aria-label={t("guide.menuLabel")}
            initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.98 }}
            transition={{ duration: reduce ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            style={{ ...placement, transformOrigin: point && placement.left < point.left ? "right center" : "left center" }}
            className="fixed z-40 flex flex-col overflow-auto overscroll-contain rounded-2xl border border-border bg-card text-card-foreground shadow-[0_18px_48px_-16px_rgba(0,0,0,0.48)]"
          >
            <div className="flex items-start gap-2 border-b border-border/75 px-4 pb-3 pt-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold tracking-tight text-foreground">{t("guide.title")}</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t(`guide.context.${guide.context}`)}</p>
              </div>
              <button type="button" onClick={() => close()} aria-label={t("guide.close")} className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                <X aria-hidden className="h-5 w-5" />
              </button>
            </div>
            <nav aria-label={t("guide.menuLabel")} className="p-2">
              {guide.actions.map(({ id, href }) => actionLink(id, href))}
            </nav>
            <div className="border-t border-border/75 px-3 py-2">
              <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">{t("guide.humanHelp")}</p>
              <div className="grid grid-cols-2 gap-1">
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer" onClick={() => close()} className="flex min-h-12 items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                  <MessageCircle aria-hidden className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" />{t("whatsappAction")}
                </a>
                <a href={emailHref} onClick={() => close()} className="flex min-h-12 items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                  <Mail aria-hidden className="h-5 w-5 shrink-0 text-primary" />{t("emailAction")}
                </a>
              </div>
            </div>
            <div className="flex items-center gap-2 border-t border-border/75 bg-muted/30 pl-3 pr-2">
              <Move aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
              <p className="min-w-0 flex-1 text-[11px] leading-snug text-muted-foreground">{t("guide.dragHint")}</p>
              <button type="button" aria-label={t("guide.reset")} title={t("guide.reset")} onClick={() => applyPosition(DEFAULT_GHOST_POSITION, true)} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                <RotateCcw aria-hidden className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body
  );
}
