import { Instagram } from "lucide-react";
import { cn } from "@/app/lib/utils";

const INSTAGRAM_PROFILE_URL = "https://www.instagram.com/nomadafantasma.gt/";

type InstagramLinkProps = {
  locale: string;
  className?: string;
  onClick?: () => void;
};

/** A single official profile link for the site and mobile menu footers. */
export default function InstagramLink({ locale, className, onClick }: InstagramLinkProps) {
  const es = locale === "es";
  const text = es ? "Síguenos en Instagram" : "Follow us on Instagram";
  const label = `${text} (${es ? "abre en otra pestaña" : "opens in a new tab"})`;

  return (
    <a href={INSTAGRAM_PROFILE_URL} target="_blank" rel="noopener noreferrer" aria-label={label}
      onClick={onClick} className={cn("inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium text-foreground/85 transition-colors hover:border-primary/50 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none", className)}>
      <Instagram aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-primary" />
      <span>{text}</span>
    </a>
  );
}
