import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Sparkles, Star } from "lucide-react";
import { DiscoverExplorer } from "@/components/catalog/discover-explorer";
import { SpiralGallery } from "@/components/effects/spiral-gallery";
import { LiquidDistortionImage } from "@/components/effects/liquid-distortion-image";
import { FloralScramble } from "@/components/effects/floral-scramble";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
import { buttonVariants } from "@/components/ui/button";
import { CITIES, type City } from "@/lib/domain/catalog";
import { getCurrentUser } from "@/server/auth/session";
import { searchRestaurants } from "@/server/services/catalog-service";
import { getContextualFoodSummary } from "@/server/services/context-suggestions-service";
import { getUserPreferences } from "@/server/services/preferences-service";

export const metadata: Metadata = {
  title: "Discover",
};

export const dynamic = "force-dynamic";

interface DiscoverPageProps {
  searchParams: Promise<{
    city?: string | string[];
    q?: string | string[];
  }>;
}

export default async function DiscoverPage({ searchParams }: DiscoverPageProps) {
  const params = await searchParams;
  const rawCity = Array.isArray(params.city) ? params.city[0] : params.city;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const initialParamCity =
    rawCity && (CITIES as readonly string[]).includes(rawCity)
      ? (rawCity as City)
      : undefined;
  const initialParamQuery = rawQuery?.trim() ? rawQuery.trim() : undefined;

  let dbUnavailable = false;
  let prefs = null;
  let initialData: Awaited<ReturnType<typeof searchRestaurants>> = {
    items: [],
    total: 0,
    limit: 12,
    offset: 0,
    effectivePolicy: {
      dietaryType: "non_veg",
      allowedDietaryTypes: ["jain", "veg", "eggetarian", "non_veg"],
      excludeAllergens: [],
    },
  };

  try {
    const user = await getCurrentUser();
    prefs = user ? await getUserPreferences(user.id) : null;
    initialData = await searchRestaurants(
      {
        city: initialParamCity ?? prefs?.defaultCity ?? undefined,
        q: initialParamQuery,
        maxPriceInr: prefs?.defaultBudgetInr ?? undefined,
        limit: 12,
        offset: 0,
      },
      prefs
        ? {
            dietaryPreference: prefs.dietaryPreference,
            excludeAllergens: prefs.allergenExclusions,
          }
        : null,
    );
  } catch {
    dbUnavailable = true;
  }

  const spotlight = initialData.items.find((r) => Boolean(r.imagePath));
  const resolvedCity = initialParamCity ?? prefs?.defaultCity ?? null;
  const contextSummary = await getContextualFoodSummary({
    city: resolvedCity ?? "bengaluru",
  }).catch(() => null);

  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Six Indian Cities · Server-Enforced Safety"
        title={
          <>
            Curated kitchens &amp;{" "}
            <em className="font-normal italic text-accent-saffron">verified</em>{" "}
            dishes
          </>
        }
        description="Filter across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune with deterministic dietary, allergen, and integer-paise budget guardrails."
        tone="linen"
        rightSlot={
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/atlas"
              className={buttonVariants({ variant: "secondary", size: "md" })}
            >
              Regional Atlas
            </Link>
            <Link
              href="/concierge"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Ask AI Concierge
            </Link>
          </div>
        }
      />

      <section className="mx-auto w-full max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-10 lg:py-12">
        {dbUnavailable ? (
          <div
            role="status"
            className="rounded-2xl border border-safety-warn/35 bg-safety-warn-bg px-5 py-4 text-sm text-safety-warn"
          >
            Database storage is currently unavailable in this environment.
            Connect a configured database to browse curated kitchens and menus.
          </div>
        ) : null}

        {contextSummary ? (
          <div
            aria-label="Time and city food context"
            className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4"
          >
            <div className="space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-accent-primary">
                Context-Aware Pulse · {contextSummary.headline}
              </p>
              <p className="text-xs text-ink-secondary">
                {contextSummary.subheadline}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {contextSummary.suggestedTags.slice(0, 4).map((tag) => (
                <Link
                  key={tag}
                  href={`/discover?q=${encodeURIComponent(tag)}${
                    resolvedCity ? `&city=${encodeURIComponent(resolvedCity)}` : ""
                  }`}
                  className="glass-pill rounded-full px-3 py-1 font-mono text-[11px] text-ink-primary transition-colors hover:border-accent-primary/60 hover:text-accent-primary"
                >
                  {tag}
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <DiscoverExplorer
          initialData={initialData}
          initialCity={resolvedCity}
          initialQuery={initialParamQuery ?? ""}
          initialDietary={prefs ? prefs.dietaryPreference : null}
          initialAllergens={prefs?.allergenExclusions ?? []}
          initialBudgetInr={prefs?.defaultBudgetInr ?? null}
        />

        {spotlight && spotlight.imagePath ? (
          <div className="glass-panel grid grid-cols-1 gap-6 overflow-hidden rounded-3xl p-5 lg:grid-cols-12 lg:items-center lg:p-7">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border-hairline lg:col-span-6">
              <LiquidDistortionImage
                src={spotlight.imagePath}
                alt={`${spotlight.name} editorial hero photograph`}
                sizes="(max-width: 1024px) 100vw, 560px"
                className="h-full w-full"
              />
            </div>
            <div className="min-w-0 space-y-4 lg:col-span-6 lg:pl-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent-primary">
                <FloralScramble text="Editorial Kitchen Spotlight" />
              </p>
              <h2 className="font-display text-3xl font-medium tracking-[-0.02em] text-ink-primary sm:text-4xl">
                {spotlight.name}
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary">
                {spotlight.description}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 font-mono text-xs text-ink-secondary">
                <span className="inline-flex items-center gap-1 text-accent-saffron">
                  <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  {spotlight.rating.toFixed(1)}
                </span>
                <span>{spotlight.locality}</span>
                <span>~{spotlight.avgPrepMinutes} min prep</span>
              </div>
              <div className="pt-1">
                <Link
                  href={`/restaurants/${spotlight.slug}`}
                  className={buttonVariants({ variant: "primary", size: "md" })}
                >
                  Inspect Menu &amp; Ingredients
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        ) : null}

        {initialData.items.some((r) => r.imagePath) ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent-saffron">
                Featured Kitchens · 3D Spiral Gallery
              </p>
            </div>
            <SpiralGallery
              items={initialData.items.slice(0, 6).map((r) => ({
                slug: r.slug,
                name: r.name,
                city: r.city,
                locality: r.locality,
                rating: r.rating,
                imagePath: r.imagePath,
              }))}
            />
          </div>
        ) : null}
      </section>
    </div>
  );
}
