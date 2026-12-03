"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Ghost, Mail, MessageCircle, Ship } from "lucide-react";
import { createPortal } from "react-dom";
import Tooltip from "./ui/Tooltip";
import { useLocale, useTranslations } from "next-intl";
import { CONTACT_INFO } from "@/app/lib/constants";

type ChatButtonProps = {
  variant?: "ghost" | "ship";
  label?: string;
};

const subscribeHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function ChatButton({
  variant = "ghost",
  label,
}: ChatButtonProps): JSX.Element | null {
  const t = useTranslations("Chat");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const mounted = useSyncExternalStore(subscribeHydration, getClientSnapshot, getServerSnapshot);
  const reduce = useReducedMotion();
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);


  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (btnRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      btnRef.current?.focus();
    };

    const frame = requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>("a[href]")?.focus());
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const Icon = useMemo(() => (variant === "ship" ? Ship : Ghost), [variant]);
  const buttonLabel = label || t("buttonLabel");
  const whatsappHref = useMemo(() => {
    const message = locale === "en"
      ? "Hi Nomada Fantasma, I need help planning or booking my trip."
      : "Hola Nómada Fantasma, necesito ayuda para planificar o reservar mi viaje.";

    return `${CONTACT_INFO.whatsappLink}?text=${encodeURIComponent(message)}`;
  }, [locale]);

  const emailHref = useMemo(() => {
    const subject = locale === "en"
      ? "Trip planning help"
      : "Ayuda para planificar mi viaje";
    const body = locale === "en"
      ? "Hi Nomada Fantasma,\n\nI need help planning or booking my trip.\n\n"
      : "Hola Nómada Fantasma,\n\nNecesito ayuda para planificar o reservar mi viaje.\n\n";

    return `mailto:${CONTACT_INFO.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [locale]);

  const closeAfterAction = () => {
    setOpen(false);
    btnRef.current?.focus();
  };

  if (!mounted) return null;

  return createPortal(
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            id="quick-contact-panel"
            role="region"
            aria-label={t("quickMenuLabel")}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: reduce ? 0 : 0.16 }}
            className="
              fixed z-40 w-[min(calc(100vw-2rem),22rem)]
              rounded-2xl border border-border bg-card/95 p-2 shadow-xl backdrop-blur-md
              right-[max(16px,env(safe-area-inset-right))] bottom-[calc(max(16px,env(safe-area-inset-bottom))+64px)]
            "
          >
            <div className="px-3 pb-2 pt-2">
              <p className="text-sm font-semibold text-foreground">{t("quickTitle")}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t("quickDescription")}</p>
            </div>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={closeAfterAction}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                <MessageCircle className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-foreground">{t("whatsappAction")}</span>
                <span className="block text-xs text-muted-foreground">{t("whatsappHint")}</span>
              </span>
            </a>

            <a
              href={emailHref}
              onClick={closeAfterAction}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300">
                <Mail className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-foreground">{t("emailAction")}</span>
                <span className="block text-xs text-muted-foreground">{CONTACT_INFO.email}</span>
              </span>
            </a>
          </motion.div>
        )}
      </AnimatePresence>

      <Tooltip content={t("tooltip")} position="left">
        <motion.button
          ref={btnRef}
          type="button"
          aria-label={buttonLabel}
          aria-controls={open ? "quick-contact-panel" : undefined}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="
            fixed z-30 h-14 w-14
            rounded-full border border-primary/30 shadow-[0_8px_24px_-12px_hsl(var(--primary)/0.45)]
            flex items-center justify-center
            text-primary bg-card
            outline-none transition-colors hover:border-primary/60 hover:bg-muted
            focus-visible:ring-4 focus-visible:ring-[hsl(var(--primary)/0.35)] motion-reduce:transition-none
          "
          style={{
            position: "fixed",
            inset: `auto max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) auto`,
          }}
          whileTap={reduce ? {} : { scale: 0.98 }}
        >
          <span aria-hidden="true" className="pointer-events-none absolute inset-1 rounded-full border border-primary/15" />
          <Icon aria-hidden="true" className="relative h-6 w-6" strokeWidth={1.8} />
        </motion.button>
      </Tooltip>

    </>,
    document.body
  );
}
