import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { DiscoverExplorer } from "@/components/catalog/discover-explorer";
import { SpiralGallery } from "@/components/effects/spiral-gallery";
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
  const user = await getCurrentUser();
  const prefs = user ? await getUserPreferences(user.id) : null;

  const initialData = await searchRestaurants(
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

  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Six Indian Cities · Server-Enforced Safety"
        title={
          <>
            Curated kitchens &amp;{" "}
            <em className="font-normal italic text-surface-forest">verified</em>{" "}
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
        {initialData.items.some((r) => r.imagePath) ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent-coral">
                Featured Kitchens · Visual Strip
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
