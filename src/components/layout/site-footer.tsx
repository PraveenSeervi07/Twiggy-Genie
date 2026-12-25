import Link from "next/link";
import { Sparkles } from "lucide-react";

const EXPLORE_LINKS = [
  { href: "/discover", label: "Discover kitchens" },
  { href: "/atlas", label: "Regional Atlas" },
  { href: "/compare", label: "Dish comparison" },
  { href: "/optimizer", label: "Budget optimizer" },
  { href: "/orders", label: "Order ledger" },
] as const;

const INTELLIGENCE_LINKS = [
  { href: "/concierge", label: "AI Concierge Studio" },
  { href: "/preferences", label: "Safety profile" },
  { href: "/reliability", label: "Reliability & evals" },
  { href: "/developers", label: "Remote MCP" },
  { href: "/imprint", label: "Imprint & provenance" },
] as const;

const CITIES = [
  { slug: "bengaluru", label: "Bengaluru" },
  { slug: "mumbai", label: "Mumbai" },
  { slug: "delhi", label: "Delhi" },
  { slug: "hyderabad", label: "Hyderabad" },
  { slug: "chennai", label: "Chennai" },
  { slug: "pune", label: "Pune" },
] as const;

export function SiteFooter() {
  return (
    <footer className="blueprint-surface-dark border-t border-border-hairline bg-surface-aubergine-deep text-ink-primary">
      <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-10 lg:py-16">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
            >
              <span className="glass-pill inline-flex h-9 w-9 items-center justify-center rounded-full text-accent-coral">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-display text-2xl font-medium tracking-[-0.025em] text-ink-primary">
                Twiggy Genie
              </span>
            </Link>
            <p className="max-w-sm font-display text-lg font-normal leading-snug text-accent-primary">
              Expressive culinary discovery backed by server-enforced food safety.
            </p>
            <p className="max-w-md text-xs leading-relaxed text-ink-secondary">
              Independent AI culinary commerce concierge built for the India AI
              Open. Powered by Neon PostgreSQL, deterministic dietary &amp;
              allergen guardrails, single-use confirmation gates, and &gt;₹2,000
              human-only step-up verification.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-primary">
                Explore
              </p>
              <ul className="mt-4 space-y-2.5">
                {EXPLORE_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-ink-secondary transition-colors hover:text-accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-primary">
                Intelligence
              </p>
              <ul className="mt-4 space-y-2.5">
                {INTELLIGENCE_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-ink-secondary transition-colors hover:text-accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-primary">
                Six Cities
              </p>
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-1">
                {CITIES.map((city) => (
                  <li key={city.slug}>
                    <Link
                      href={`/discover?city=${city.slug}`}
                      className="text-sm text-ink-secondary transition-colors hover:text-accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
                    >
                      {city.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-border-hairline pt-6 font-mono text-[11px] text-ink-secondary sm:flex-row sm:items-center sm:justify-between">
          <span>Twiggy Genie · Dual-Theme Frosted Glass Edition</span>
          <span>Zero unconfirmed orders · Zero fabricated nutrition claims</span>
        </div>
      </div>
    </footer>
  );
}
