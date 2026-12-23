import Link from "next/link";

const FOOTER_LINKS = [
  { href: "/discover", label: "Discover" },
  { href: "/concierge", label: "Concierge" },
  { href: "/developers", label: "Developers" },
  { href: "/preferences", label: "Preferences" },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-border-hairline bg-surface-subtle/50">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div className="space-y-1.5">
          <p className="inline-flex items-center gap-1.5 font-display text-lg font-medium tracking-[-0.02em] text-ink-primary">
            <span>Twiggy Genie</span>
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-accent-warm"
            />
          </p>
          <p className="max-w-md text-xs leading-relaxed text-ink-secondary">
            Independent AI culinary concierge built for the India AI Open.
            Local-first SQLite architecture with zero mandatory paid
            dependencies and deterministic server-side safety gates.
          </p>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-2">
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-10 items-center rounded-md text-sm font-medium text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
