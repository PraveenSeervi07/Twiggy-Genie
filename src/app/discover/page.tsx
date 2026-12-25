import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Sparkles, Star } from "lucide-react";
import { DiscoverExplorer } from "@/components/catalog/discover-explorer";
import { SpiralGallery } from "@/components/effects/spiral-gallery";
import { LiquidDistortionImage } from "@/components/effects/liquid-distortion-image";
import { FloralScramble } from "@/components/effects/floral-scramble";
import { GravityCollection } from "@/components/effects/gravity-collection";
import { JellyScroll } from "@/components/effects/jelly-scroll";
import { PhotoTunnel } from "@/components/effects/photo-tunnel";
import { ParticlePortrait } from "@/components/effects/particle-portrait";
import { DitherExplosion } from "@/components/effects/dither-explosion";
import { ParticleScatter } from "@/components/effects/particle-scatter";
import { GravityPage } from "@/components/effects/gravity-page";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/server/auth/session";
import { searchRestaurants } from "@/server/services/catalog-service";
import { getUserPreferences } from "@/server/services/preferences-service";

export const metadata: Metadata = {
  title: "Discover",
};

export const dynamic = "force-dynamic";

export default async function DiscoverPage() {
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
        city: prefs?.defaultCity ?? undefined,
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

  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Six Indian Cities · Server-Enforced Safety"
        title={
          <>
            Curated kitchens &amp;{" "}
            <em className="font-normal italic text-accent-coral">verified</em>{" "}
            dishes
          </>
        }
        description="Filter across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune with deterministic dietary, allergen, and integer-paise budget guardrails."
        tone="linen"
        rightSlot={
          <Link
            href="/concierge"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Ask AI Concierge
          </Link>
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
        {spotlight && spotlight.imagePath ? (
          <div className="grid grid-cols-1 gap-6 overflow-hidden rounded-[1.5rem] border border-border-hairline bg-surface-aubergine p-5 text-ink-inverse shadow-[0_24px_60px_-28px_rgba(33,19,33,0.55)] lg:grid-cols-12 lg:items-center lg:p-7">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/15 lg:col-span-6">
              <LiquidDistortionImage
                src={spotlight.imagePath}
                alt={`${spotlight.name} editorial hero photograph`}
                sizes="(max-width: 1024px) 100vw, 560px"
                className="h-full w-full"
              />
            </div>
            <div className="min-w-0 space-y-4 lg:col-span-6 lg:pl-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent-saffron">
                <FloralScramble text="Liquid Editorial Spotlight" />
              </p>
              <h2 className="font-display text-3xl font-medium tracking-[-0.02em] text-white sm:text-4xl">
                {spotlight.name}
              </h2>
              <p className="text-sm leading-relaxed text-ink-inverse-muted">
                {spotlight.description}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 font-mono text-xs text-ink-inverse-muted">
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
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent-coral px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-terracotta"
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
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent-coral">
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

        {initialData.items.length >= 2 ? (
          <GravityCollection
            items={initialData.items.slice(0, 4).map((r) => ({
              slug: r.slug,
              name: r.name,
              city: r.city,
              locality: r.locality,
              rating: r.rating,
              imagePath: r.imagePath,
            }))}
          />
        ) : null}

        <JellyScroll>
          <PhotoTunnel />
        </JellyScroll>

        <GravityPage />

        <div data-gravity-card className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <ParticlePortrait />
          <DitherExplosion />
          <ParticleScatter />
        </div>

        <DiscoverExplorer
          initialData={initialData}
          initialCity={prefs?.defaultCity ?? null}
          initialDietary={prefs ? prefs.dietaryPreference : null}
          initialAllergens={prefs?.allergenExclusions ?? []}
          initialBudgetInr={prefs?.defaultBudgetInr ?? null}
        />
      </section>
    </div>
  );
}
