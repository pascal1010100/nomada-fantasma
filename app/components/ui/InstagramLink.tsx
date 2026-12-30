import { ArrowUpRight, Instagram } from "lucide-react";
import { cn } from "@/app/lib/utils";

const INSTAGRAM_HANDLE = "@nomadafantasma.gt";
const INSTAGRAM_URL = "https://www.instagram.com/nomadafantasma.gt/";

type InstagramLinkProps = {
  locale: string;
  variant?: "icon" | "label" | "contact";
  className?: string;
  onClick?: () => void;
};

/** One official, accessible profile link used throughout the public site. */
export default function InstagramLink({ locale, variant = "label", className, onClick }: InstagramLinkProps) {
  const es = locale === "es";
  const text = es ? "Síguenos en Instagram" : "Follow us on Instagram";
  const name = variant === "label" ? text : variant === "contact" ? `Instagram ${INSTAGRAM_HANDLE}` : es ? "Nómada Fantasma en Instagram" : "Nómada Fantasma on Instagram";
  const label = `${name} (${es ? "abre en otra pestaña" : "opens in a new tab"})`;
  const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
  const shared = "transition-colors motion-reduce:transition-none";
  const styles = {
    icon: "grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-card/80 text-foreground hover:border-primary/50 hover:text-primary dark:border-white/10 dark:bg-white/5",
    label: "inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium text-foreground/85 hover:border-primary/50 hover:text-primary",
    contact: "flex min-h-20 items-center gap-4 py-4 hover:text-primary",
  };

  return (
    <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} onClick={onClick} className={cn(styles[variant], focus, shared, className)}>
      <Instagram aria-hidden="true" className={variant === "contact" ? "h-5 w-5 shrink-0 text-primary" : "h-[18px] w-[18px] shrink-0"} />
      {variant === "label" && <span>{text}</span>}
      {variant === "contact" && <>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">Instagram</h3>
          <p className="text-sm text-muted-foreground">{INSTAGRAM_HANDLE}</p>
        </div>
        <ArrowUpRight aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
      </>}
    </a>
  );
}
