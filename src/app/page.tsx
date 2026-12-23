import Link from "next/link";
import {
  ArrowRight,
  Egg,
  Flame,
  Leaf,
  Lock,
  ShieldCheck,
  Sprout,
  TerminalSquare,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const MANDATORY_CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
] as const;

const DIETARY_SEALS = [
  {
    label: "Jain",
    note: "Strict plant-based, no root vegetables",
    colorClass: "text-diet-jain border-diet-jain/30 bg-diet-jain/5",
    labelClass: "text-diet-jain",
    Icon: Sprout,
  },
  {
    label: "Veg",
    note: "Vegetarian kitchen & ingredient metadata",
    colorClass: "text-diet-veg border-diet-veg/30 bg-diet-veg/5",
    labelClass: "text-diet-veg",
    Icon: Leaf,
  },
  {
    label: "Eggetarian",
    note: "Vegetarian plus egg-containing dishes",
    colorClass: "text-diet-egg border-diet-egg/35 bg-diet-egg/5",
    labelClass: "text-safety-warn",
    Icon: Egg,
  },
  {
    label: "Non-veg",
    note: "Explicitly labeled with allergen clarity",
    colorClass: "text-diet-nonveg border-diet-nonveg/30 bg-diet-nonveg/5",
    labelClass: "text-diet-nonveg",
    Icon: Flame,
  },
] as const;

const SAFETY_PILLARS = [
  {
    icon: ShieldCheck,
    title: "Allergen transparency",
    body: "Declared allergens are filtered deterministically on the server; unknown allergen declarations surface explicit cautions before ordering.",
  },
  {
    icon: Lock,
    title: "Explicit confirmation & >₹2,000 step-up",
    body: "Every order requires a single-use, expiring confirmation ID bound to the cart snapshot. Totals strictly above ₹2,000 require step-up verification.",
  },
  {
    icon: TerminalSquare,
    title: "Authenticated Streamable HTTP MCP",
    body: "The same domain services power the web UI, conversational concierge, and an 8-tool MCP server secured by hashed personal Bearer tokens.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <section className="max-w-3xl space-y-7">
        <p className="inline-flex items-center gap-2 rounded-full border border-border-hairline bg-surface-subtle px-3.5 py-1.5 font-mono text-xs font-medium uppercase tracking-wider text-accent-primary">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-accent-warm"
          />
          Phase 1 Baseline · India AI Open
        </p>

        <h1 className="font-display text-4xl font-medium leading-[1.08] tracking-[-0.03em] text-ink-primary sm:text-5xl lg:text-6xl">
          An editorial culinary concierge built on server-enforced safety.
        </h1>

        <p className="max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
          Twiggy Genie pairs calm, food-first discovery with a grounded,
          tool-calling AI concierge across six Indian cities—so every meal
          order is verified for dietary and allergen rules and confirmed
          explicitly before placement.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href="/auth/sign-up"
            className={buttonVariants({ variant: "primary", size: "lg" })}
          >
            Create account
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/auth/sign-in"
            className={buttonVariants({ variant: "secondary", size: "lg" })}
          >
            Sign in
          </Link>
          <Link
            href="/discover"
            className={buttonVariants({ variant: "ghost", size: "lg" })}
          >
            Explore roadmap preview
          </Link>
        </div>

        <div className="pt-2">
          <p className="mb-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-secondary">
            Planned coverage · Six mandatory cities
          </p>
          <ul className="flex flex-wrap gap-2" aria-label="Supported cities">
            {MANDATORY_CITIES.map((city) => (
              <li
                key={city}
                className="rounded-full border border-border-hairline bg-surface-card px-3 py-1 text-xs font-medium text-ink-primary"
              >
                {city}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        aria-labelledby="safety-architecture-heading"
        className="mt-16 border-t border-border-hairline pt-12"
      >
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-accent-warm">
              Safety & Architecture Strip
            </p>
            <h2
              id="safety-architecture-heading"
              className="mt-1 font-display text-2xl font-medium tracking-[-0.02em] text-ink-primary sm:text-3xl"
            >
              Zero unconfirmed orders. Zero silent violations.
            </h2>
          </div>
          <p className="font-mono text-xs text-ink-secondary">
            Phase 1–8 vertical MVP build
          </p>
        </div>

        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {DIETARY_SEALS.map(({ label, note, colorClass, labelClass, Icon }) => (
            <div
              key={label}
              className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 ${colorClass}`}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <p
                  className={`font-mono text-xs font-semibold uppercase tracking-wider ${labelClass}`}
                >
                  {label}
                </p>
                <p className="text-xs leading-snug text-ink-secondary">{note}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {SAFETY_PILLARS.map(({ icon: Icon, title, body }) => (
            <Card key={title}>
              <CardContent className="space-y-3 p-6">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border-hairline bg-surface-subtle text-accent-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="font-display text-lg font-medium tracking-[-0.015em] text-ink-primary">
                  {title}
                </h3>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  {body}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-12 rounded-2xl border border-border-hairline bg-surface-subtle/60 px-6 py-5 text-sm text-ink-secondary sm:flex sm:items-center sm:justify-between sm:gap-6">
        <p>
          <span className="font-medium text-ink-primary">Honest baseline:</span>{" "}
          Restaurant catalogs, AI orchestration, MCP tools, and editorial
          imagery are intentionally deferred to Phases 2–8. No placeholder
          restaurants or synthetic reviews are shown here.
        </p>
        <Link
          href="/developers"
          className="mt-3 inline-flex min-h-10 shrink-0 items-center gap-1.5 font-medium text-accent-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary sm:mt-0"
        >
          MCP & eval roadmap
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
