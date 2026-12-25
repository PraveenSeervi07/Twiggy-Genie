import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Egg,
  Flame,
  Layers,
  Leaf,
  Lock,
  Scale,
  ShieldCheck,
  Sparkles,
  Sprout,
  Star,
  TerminalSquare,
  Wallet,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Culinary3DShowcase,
  type ShowcaseSlide,
} from "@/components/home/culinary-3d-showcase";
import {
  CityAccordion,
  type CityAccordionItem,
} from "@/components/home/city-accordion";
import { TypewriterHeroPhrase } from "@/components/home/typewriter-hero-phrase";
import { MouseParallaxAccents } from "@/components/home/mouse-parallax-accents";
import { RailCrestStory } from "@/components/home/rail-crest-story";
import { StoneMillStory } from "@/components/effects/stone-mill-story";
import { CoffeeSpiral } from "@/components/effects/coffee-spiral";
import { FlavorSpin } from "@/components/effects/flavor-spin";
import { SpiralGallery } from "@/components/effects/spiral-gallery";
import {
  CITY_LABELS,
  DIETARY_LABELS,
  formatInr,
  type AllergenConfidence,
  type City,
  type DietaryType,
} from "@/lib/domain/catalog";
import { prisma } from "@/server/db";
import { computeFoodTransparencyScore } from "@/server/services/food-transparency";
import { DETERMINISTIC_EVAL_CASES } from "@/server/services/eval-service";

export const dynamic = "force-dynamic";

const MANDATORY_CITIES = [
  { name: "Bengaluru", slug: "bengaluru" },
  { name: "Mumbai", slug: "mumbai" },
  { name: "Delhi", slug: "delhi" },
  { name: "Hyderabad", slug: "hyderabad" },
  { name: "Chennai", slug: "chennai" },
  { name: "Pune", slug: "pune" },
] as const;

const CITY_ACCORDION_FALLBACK: Readonly<
  Record<
    (typeof MANDATORY_CITIES)[number]["slug"],
    {
      restaurantName: string;
      locality: string;
      restaurantCount: number;
      imagePath: string | null;
    }
  >
> = {
  bengaluru: {
    restaurantName: "Sattvic Bistro",
    locality: "Indiranagar",
    restaurantCount: 3,
    imagePath: "/images/restaurants/sattvic-bistro-indiranagar.jpg",
  },
  mumbai: {
    restaurantName: "Bandra Coastal Table",
    locality: "Bandra West",
    restaurantCount: 3,
    imagePath: "/images/restaurants/bandra-coastal-table.jpg",
  },
  delhi: {
    restaurantName: "Dilli Rasoi",
    locality: "Connaught Place",
    restaurantCount: 3,
    imagePath: "/images/restaurants/dilli-rasoi-connaught-place.jpg",
  },
  hyderabad: {
    restaurantName: "Deccan Dastarkhwan",
    locality: "Jubilee Hills",
    restaurantCount: 3,
    imagePath: "/images/restaurants/deccan-dastarkhwan-jubilee.jpg",
  },
  chennai: {
    restaurantName: "Mylapore Annam House",
    locality: "Mylapore",
    restaurantCount: 3,
    imagePath: "/images/restaurants/mylapore-annam-house.jpg",
  },
  pune: {
    restaurantName: "Deccan Wada Kitchen",
    locality: "Deccan Gymkhana",
    restaurantCount: 3,
    imagePath: null,
  },
};

const DIETARY_SEALS = [
  {
    index: "01",
    label: "Jain",
    note: "Strict plant-based kitchen metadata with zero onion or garlic.",
    Icon: Sprout,
    accent: "text-diet-jain",
  },
  {
    index: "02",
    label: "Vegetarian",
    note: "Includes Jain and vegetarian dishes; blocks egg and meat.",
    Icon: Leaf,
    accent: "text-accent-saffron",
  },
  {
    index: "03",
    label: "Eggetarian",
    note: "Allows Jain, vegetarian, and egg dishes; blocks meat and seafood.",
    Icon: Egg,
    accent: "text-diet-egg",
  },
  {
    index: "04",
    label: "Non-veg",
    note: "All dietary categories eligible with explicit allergen visibility.",
    Icon: Flame,
    accent: "text-accent-coral",
  },
] as const;

const CONCIERGE_CAPABILITIES = [
  {
    href: "/concierge",
    icon: Sparkles,
    eyebrow: "Agentic Planning",
    title: "Concierge Studio & DAG Planner",
    body: "Decomposes multi-constraint requests into validated DAG steps, streams live progress, and halts safely before order placement.",
  },
  {
    href: "/compare",
    icon: Scale,
    eyebrow: "Side-by-Side",
    title: "Dish Comparison",
    body: "Compare 2–3 dishes on integer-paise price, prep time, dietary fit, and Smart Meal Match score—where safety always overrides rank.",
  },
  {
    href: "/optimizer",
    icon: Wallet,
    eyebrow: "Exact INR Math",
    title: "Budget Optimizer",
    body: "Assembles complete single-restaurant meal combos strictly inside your INR ceiling with transparent GST and fee breakdowns.",
  },
  {
    href: "/reliability",
    icon: Layers,
    eyebrow: `${DETERMINISTIC_EVAL_CASES.length} Eval Intents`,
    title: "Deterministic Reliability",
    body: "Run reproducible compliance evaluations covering all six cities, dietary hierarchies, allergens, prompt injection, and MCP auth.",
  },
  {
    href: "/cart",
    icon: Lock,
    eyebrow: "Human-Only Gate",
    title: "Single-Use Confirmation",
    body: "Every order binds a short-lived confirmation ID to the cart snapshot. Totals above ₹2,000 require explicit step-up verification.",
  },
  {
    href: "/developers",
    icon: TerminalSquare,
    eyebrow: "Streamable HTTP",
    title: "Remote MCP Server",
    body: "Connect external agents to /api/mcp using hashed Bearer tokens over the same 8 server-enforced domain tools.",
  },
] as const;

export default async function HomePage() {
  const featuredSlugs = [
    "sattvic-bistro-indiranagar",
    "bandra-coastal-table",
    "hauz-khas-green-table",
    "deccan-dastarkhwan-jubilee",
  ] as const;

  const gradients = [
    "from-[#1A131E] via-[#261626] to-[#3D1D1E]",
    "from-[#18121B] via-[#241625] to-[#4A1E19]",
    "from-[#151018] via-[#221628] to-[#3A222E]",
    "from-[#1A121A] via-[#2B1722] to-[#4D2615]",
  ] as const;

  const [featuredRows, allCityRows, dishStats] = await Promise.all([
    prisma.restaurant
      .findMany({
        where: { slug: { in: [...featuredSlugs] }, isOpen: true },
        include: {
          dishes: {
            where: { isAvailable: true },
            orderBy: [{ isSignature: "desc" }, { pricePaise: "asc" }],
            take: 1,
          },
        },
      })
      .catch(() => []),
    prisma.restaurant
      .findMany({
        where: { isOpen: true },
        orderBy: [{ rating: "desc" }],
        select: {
          slug: true,
          city: true,
          name: true,
          locality: true,
          description: true,
          rating: true,
          avgPrepMinutes: true,
          supportsJain: true,
          imagePath: true,
        },
      })
      .catch(() => []),
    prisma.dish
      .groupBy({
        by: ["allergenConfidence"],
        where: { isAvailable: true },
        _count: { _all: true },
      })
      .catch(() => []),
  ]);

  const totalDishes = dishStats.reduce((sum, g) => sum + g._count._all, 0);
  const verifiedDishes =
    dishStats.find((g) => g.allergenConfidence === "verified")?._count._all ?? 0;

  const slides: ShowcaseSlide[] = featuredSlugs
    .map((slug, idx) => {
      const r = featuredRows.find((item) => item.slug === slug);
      const d = r?.dishes[0];
      if (!r || !d) return null;

      let keyIngredients: string[] = [];
      try {
        const parsed: unknown = JSON.parse(d.keyIngredientsJson);
        if (Array.isArray(parsed)) {
          keyIngredients = parsed.filter((v): v is string => typeof v === "string");
        }
      } catch {
        keyIngredients = [];
      }

      const transparency = computeFoodTransparencyScore({
        keyIngredients,
        allergenConfidence: d.allergenConfidence as AllergenConfidence,
        dietaryType: d.dietaryType,
        containsOnionGarlic: d.containsOnionGarlic,
        prepMinutes: d.prepMinutes,
        description: d.description,
      });

      return {
        city: CITY_LABELS[r.city as City] ?? r.city,
        citySlug: r.city,
        restaurantSlug: r.slug,
        dish: d.name,
        kitchen: `${r.name} · ${r.locality}`,
        dietaryLabel: DIETARY_LABELS[d.dietaryType as DietaryType] ?? d.dietaryType,
        priceInr: formatInr(d.pricePaise),
        ratingLabel: `${r.rating.toFixed(1)} ★`,
        transparencyScore: transparency.score,
        allergenNote: `Allergen data: ${d.allergenConfidence}`,
        isLiveVerified: true,
        imagePath: r.imagePath,
        accentGradient: gradients[idx] ?? gradients[0],
      };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);

  const cityAccordionItems: CityAccordionItem[] = MANDATORY_CITIES.map((c) => {
    const matches = allCityRows.filter((r) => r.city === c.slug);
    const preferred = matches.find((r) => r.imagePath) ?? matches[0];
    const fallback = CITY_ACCORDION_FALLBACK[c.slug];
    return {
      citySlug: c.slug,
      cityLabel: c.name,
      restaurantName: preferred?.name ?? fallback.restaurantName,
      locality: preferred?.locality ?? fallback.locality,
      restaurantCount: matches.length > 0 ? matches.length : fallback.restaurantCount,
      sourceLabel: matches.length > 0 ? "Seeded Catalog" : "Static Preview (DB Offline)",
      imagePath: preferred?.imagePath ?? fallback.imagePath,
    };
  });

  const photoKitchens = allCityRows.filter((r) => r.imagePath !== null);
  const spotlightLead =
    photoKitchens.find((r) => r.slug === "mylapore-annam-house") ??
    photoKitchens[0] ??
    null;
  const spotlightSide = photoKitchens
    .filter((r) => r.slug !== spotlightLead?.slug)
    .slice(0, 2);

  return (
    <div className="w-full">
      {/* CHAPTER 01 — Dark Editorial Luxury Hero */}
      <section className="editorial-grid-bg relative overflow-x-clip border-b border-border-hairline bg-surface-canvas">
        <MouseParallaxAccents />
        <div className="relative z-10 mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-14 lg:px-10 lg:py-24">
          <div className="min-w-0 space-y-7 lg:col-span-7">
            <div className="glass-pill inline-flex max-w-full flex-wrap items-center gap-2 rounded-full px-3.5 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-accent-saffron sm:text-[11px]">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-accent-coral ring-2 ring-accent-saffron/40"
              />
              <span>Personal Food Intelligence · India AI Open</span>
            </div>

            <h1 className="animate-letter-portal font-display text-[2.45rem] font-medium leading-[1.03] tracking-[-0.035em] text-ink-primary sm:text-6xl lg:text-[4.65rem]">
              Food discovery with{" "}
              <TypewriterHeroPhrase />{" "}
              &amp; verified safety.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
              Twiggy Genie pairs warm dark editorial exploration across six
              Indian cities with a deterministic AI Concierge Studio—enforcing
              your dietary hierarchy, allergen exclusions, and confirmation
              gates on every single meal.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/discover"
                className={buttonVariants({ variant: "primary", size: "lg" })}
              >
                Discover Food
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/concierge"
                className={buttonVariants({ variant: "warm", size: "lg" })}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Meet AI Concierge
              </Link>
              <Link
                href="/atlas"
                className={buttonVariants({ variant: "secondary", size: "lg" })}
              >
                <Compass className="h-4 w-4 text-accent-saffron" aria-hidden="true" />
                Regional Atlas
              </Link>
            </div>

            {/* Live Grounded Telemetry Strip */}
            <dl className="glass-panel grid max-w-xl grid-cols-2 gap-6 rounded-2xl p-5 sm:grid-cols-4">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-secondary">
                  Cities
                </dt>
                <dd className="mt-1 font-display text-2xl font-medium text-ink-primary">
                  {MANDATORY_CITIES.length}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-secondary">
                  Open Kitchens
                </dt>
                <dd className="mt-1 font-display text-2xl font-medium text-ink-primary">
                  {allCityRows.length > 0 ? allCityRows.length : "—"}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-secondary">
                  Verified Dishes
                </dt>
                <dd className="mt-1 font-display text-2xl font-medium text-ink-primary">
                  {totalDishes > 0 ? (
                    <>
                      {verifiedDishes}
                      <span className="font-mono text-xs text-ink-secondary">
                        /{totalDishes}
                      </span>
                    </>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-secondary">
                  Eval Cases
                </dt>
                <dd className="mt-1 font-display text-2xl font-medium text-accent-saffron">
                  {DETERMINISTIC_EVAL_CASES.length}
                </dd>
              </div>
            </dl>

            {totalDishes === 0 && allCityRows.length === 0 ? (
              <p
                role="status"
                className="rounded-xl border border-safety-warn/30 bg-safety-warn-bg px-3.5 py-2.5 text-xs text-safety-warn"
              >
                Live database storage is offline in this environment — static
                city previews are shown without unverified live scores.
              </p>
            ) : null}
          </div>

          <div className="min-w-0 lg:col-span-5">
            <Culinary3DShowcase slides={slides} />
          </div>
        </div>
      </section>

      {/* RAIL CREST + 4-CHAPTER SCROLL STORY */}
      <RailCrestStory />

      {/* STONE MILL CRAFT STORY — GRIND → POUR → SIP → DISCOVER */}
      <StoneMillStory />

      {/* CULINARY POUR & SPICE SPIRAL */}
      <section className="border-b border-border-hairline bg-surface-canvas">
        <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-10 lg:py-16">
          <CoffeeSpiral />
        </div>
      </section>

      {/* CHAPTER 02 — Six-City Regional Atlas Preview */}
      <section className="border-b border-border-hairline bg-surface-forest">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-accent-saffron">
                01 · Regional Atlas
              </p>
              <h2 className="font-display text-3xl font-medium tracking-[-0.025em] text-ink-primary sm:text-4xl">
                Six Indian cities, one unified safety standard
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/atlas"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-accent-primary hover:text-accent-coral"
              >
                Open interactive Atlas
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/discover"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-ink-secondary hover:text-accent-coral"
              >
                View full directory
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
          <CityAccordion items={cityAccordionItems} />
        </div>
      </section>

      {/* CHAPTER 03 — Flavor Spin + Dietary Seals */}
      <section className="blueprint-surface-dark border-b border-border-hairline bg-surface-aubergine text-ink-primary">
        <div className="mx-auto w-full max-w-7xl space-y-16 px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
          <FlavorSpin />

          <div className="border-t border-border-hairline pt-12">
            <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent-primary">
                  02 · Deterministic Guardrails
                </p>
                <h2 className="mt-1 font-display text-3xl font-medium text-ink-primary sm:text-4xl">
                  Dietary boundaries enforced on every request
                </h2>
              </div>
              <Link
                href="/preferences"
                className={buttonVariants({ variant: "saffron", size: "sm" })}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Configure Safety Profile
              </Link>
            </div>

            <div className="grid gap-px overflow-hidden rounded-3xl border border-border-hairline bg-border-hairline sm:grid-cols-2 lg:grid-cols-4">
              {DIETARY_SEALS.map(({ index, label, note, Icon, accent }) => (
                <div
                  key={label}
                  className="glass-card flex flex-col justify-between gap-6 rounded-none border-0 p-6 sm:p-7"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-accent-mauve">
                      {index}
                    </span>
                    <Icon className={`h-5 w-5 ${accent}`} aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-2xl font-medium text-ink-primary">
                      {label}
                    </h3>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {note}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 04 — Spiral Gallery + Magazine Spotlight */}
      {spotlightLead ? (
        <section className="bg-surface-canvas">
          <div className="mx-auto w-full max-w-7xl space-y-14 px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
            <div>
              <div className="mb-8 flex flex-col gap-3 border-b border-border-hairline pb-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-1.5">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-accent-coral">
                    03 · Curated Spiral Gallery
                  </p>
                  <h2 className="font-display text-3xl font-medium tracking-[-0.025em] text-ink-primary sm:text-4xl">
                    Photographed kitchens across India
                  </h2>
                </div>
                <p className="max-w-sm text-sm text-ink-secondary">
                  Hover or scroll to explore live kitchens with ingredient
                  blueprints and data-freshness indicators.
                </p>
              </div>
              <SpiralGallery items={photoKitchens.slice(0, 8)} />
            </div>

            <div className="grid gap-8 lg:grid-cols-12">
              <Link
                href={`/restaurants/${spotlightLead.slug}`}
                data-cursor="restaurant"
                className="glass-card group flex flex-col overflow-hidden rounded-3xl transition-all duration-300 hover:border-accent-primary/60 hover:shadow-[0_24px_54px_-24px_rgba(0,0,0,0.45)] lg:col-span-7"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-subtle">
                  {spotlightLead.imagePath ? (
                    <Image
                      src={spotlightLead.imagePath}
                      alt={`${spotlightLead.name} in ${spotlightLead.locality}`}
                      fill
                      sizes="(max-width: 1024px) 100vw, 58vw"
                      className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  ) : null}
                  <span className="glass-pill absolute left-4 top-4 inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-accent-saffron">
                    <Compass className="h-3 w-3 text-accent-coral" aria-hidden="true" />
                    {CITY_LABELS[spotlightLead.city as City] ?? spotlightLead.city}
                  </span>
                </div>
                <div className="flex flex-1 flex-col justify-between gap-4 p-6 sm:p-8">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                      <span className="font-mono uppercase tracking-wider">
                        {spotlightLead.locality}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono font-medium text-ink-primary">
                        <Star
                          className="h-3.5 w-3.5 fill-accent-saffron text-accent-saffron"
                          aria-hidden="true"
                        />
                        {spotlightLead.rating.toFixed(1)}
                      </span>
                      {spotlightLead.supportsJain ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-diet-jain/35 bg-diet-jain/12 px-2.5 py-0.5 text-[11px] font-medium text-diet-jain">
                          <Sprout className="h-3 w-3" aria-hidden="true" />
                          Jain friendly
                        </span>
                      ) : null}
                    </div>
                    <h3 className="font-display text-3xl font-medium tracking-[-0.02em] text-ink-primary group-hover:text-accent-saffron">
                      {spotlightLead.name}
                    </h3>
                    <p className="max-w-xl text-sm leading-relaxed text-ink-secondary">
                      {spotlightLead.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-accent-saffron">
                    Inspect menu &amp; exploded dish view
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </div>
              </Link>

              <div className="flex flex-col gap-6 lg:col-span-5">
                {spotlightSide.map((r) => (
                  <Link
                    key={r.slug}
                    href={`/restaurants/${r.slug}`}
                    data-cursor="restaurant"
                    className="glass-card group flex flex-1 flex-col overflow-hidden rounded-3xl transition-all duration-300 hover:border-accent-primary/60 hover:shadow-[0_18px_40px_-22px_rgba(0,0,0,0.45)] sm:flex-row lg:flex-col"
                  >
                    <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-surface-subtle sm:w-48 lg:aspect-[16/9] lg:w-full">
                      {r.imagePath ? (
                        <Image
                          src={r.imagePath}
                          alt={`${r.name} in ${r.locality}`}
                          fill
                          sizes="(max-width: 1024px) 50vw, 38vw"
                          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                        />
                      ) : null}
                    </div>
                    <div className="flex flex-1 flex-col justify-between gap-2 p-5">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-ink-secondary">
                          <span className="uppercase tracking-wider">
                            {CITY_LABELS[r.city as City] ?? r.city} · {r.locality}
                          </span>
                          <span className="inline-flex items-center gap-1 font-medium text-ink-primary">
                            <Star
                              className="h-3 w-3 fill-accent-saffron text-accent-saffron"
                              aria-hidden="true"
                            />
                            {r.rating.toFixed(1)}
                          </span>
                        </div>
                        <h3 className="font-display text-xl font-medium text-ink-primary group-hover:text-accent-saffron">
                          {r.name}
                        </h3>
                        <p className="line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                          {r.description}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-accent-saffron">
                        Open kitchen <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* CHAPTER 05 — Smoked Plum Intelligence Architecture Index */}
      <section className="border-t border-border-hairline bg-surface-sage">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
          <div className="mb-10 max-w-2xl space-y-2">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-accent-saffron">
              04 · Intelligence Architecture
            </p>
            <h2 className="font-display text-3xl font-medium tracking-[-0.025em] text-ink-primary sm:text-4xl">
              One trustworthy engine across UI, Concierge, and MCP
            </h2>
          </div>

          <div className="divide-y divide-border-hairline border-y border-border-hairline">
            {CONCIERGE_CAPABILITIES.map(
              ({ href, icon: Icon, eyebrow, title, body }) => (
                <Link
                  key={title}
                  href={href}
                  className="group grid items-center gap-4 py-6 transition-colors hover:bg-surface-card/65 sm:grid-cols-12 sm:px-4"
                >
                  <div className="flex items-center gap-3 sm:col-span-4">
                    <span className="glass-pill inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-accent-primary transition-colors group-hover:border-accent-primary/60 group-hover:bg-accent-primary group-hover:text-[var(--theme-on-accent)]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent-coral">
                        {eyebrow}
                      </p>
                      <h3 className="font-display text-xl font-medium text-ink-primary">
                        {title}
                      </h3>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-ink-secondary sm:col-span-7">
                    {body}
                  </p>
                  <div className="flex sm:col-span-1 sm:justify-end">
                    <ArrowUpRight
                      className="h-5 w-5 text-ink-secondary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent-saffron"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              ),
            )}
          </div>
        </div>
      </section>

      {/* CHAPTER 06 — Final CTA */}
      <section className="editorial-grid-bg border-t border-border-hairline bg-surface-canvas">
        <div className="mx-auto w-full max-w-5xl px-4 py-16 text-center sm:px-6 lg:py-24">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-accent-saffron">
            Ready to Order Safely
          </p>
          <h2 className="mx-auto mt-3 max-w-2xl font-display text-4xl font-medium leading-[1.08] tracking-[-0.03em] text-ink-primary sm:text-5xl">
            Let your concierge plan the meal—while you hold the final confirmation.
          </h2>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/concierge"
              className={buttonVariants({ variant: "primary", size: "lg" })}
            >
              Launch Concierge Studio
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/discover"
              className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
              Browse kitchens
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
