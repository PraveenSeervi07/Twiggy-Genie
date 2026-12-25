import Link from "next/link";
import { Sparkles } from "lucide-react";

const EXPLORE_LINKS = [
  { href: "/discover", label: "Discover kitchens" },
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
    <footer className="blueprint-surface-dark border-t border-[#382138] bg-surface-aubergine text-ink-inverse">
      <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-10 lg:py-16">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-accent-coral/40 bg-accent-coral/15 text-accent-coral">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-display text-2xl font-medium tracking-[-0.025em] text-surface-canvas">
                Twiggy Genie
              </span>
            </Link>
            <p className="max-w-sm font-display text-lg font-normal leading-snug text-accent-saffron">
              Expressive food discovery backed by server-enforced culinary safety.
            </p>
            <p className="max-w-md text-xs leading-relaxed text-ink-inverse-muted/80">
              Independent AI culinary concierge built for the India AI Open.
              Local-first SQLite architecture with deterministic dietary &amp;
              allergen guardrails, single-use confirmation gates, and &gt;₹2,000
              human-only step-up verification.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-saffron">
                Explore
              </p>
              <ul className="mt-4 space-y-2.5">
                {EXPLORE_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-ink-inverse-muted transition-colors hover:text-accent-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-saffron">
                Intelligence
              </p>
              <ul className="mt-4 space-y-2.5">
                {INTELLIGENCE_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-ink-inverse-muted transition-colors hover:text-accent-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-saffron">
                Six Cities
              </p>
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-1">
                {CITIES.map((city) => (
                  <li key={city.slug}>
                    <Link
                      href={`/discover?city=${city.slug}`}
                      className="text-sm text-ink-inverse-muted transition-colors hover:text-accent-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron"
                    >
                      {city.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 font-mono text-[11px] text-ink-inverse-muted/75 sm:flex-row sm:items-center sm:justify-between">
          <span>Twiggy Genie · Midnight Aubergine &amp; Burnt Coral Edition</span>
          <span>Zero unconfirmed orders · Zero fabricated nutrition claims</span>
        </div>
      </div>
    </footer>
  );
}
