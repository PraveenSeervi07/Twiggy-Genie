import type { Metadata } from "next";
import { DiscoverExplorer } from "@/components/catalog/discover-explorer";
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
    <section className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="space-y-2.5">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent-warm">
          Six Indian Cities · Server-Enforced Safety
        </p>
        <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-ink-primary sm:text-[2.75rem]">
          Discover restaurants &amp; safe dishes
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-ink-secondary">
          Explore curated kitchens across Bengaluru, Mumbai, Delhi, Hyderabad,
          Chennai, and Pune with deterministic dietary, allergen, and INR budget
          filtering.
        </p>
      </div>

      <DiscoverExplorer
        initialData={initialData}
        initialCity={prefs?.defaultCity ?? null}
        initialDietary={prefs ? prefs.dietaryPreference : null}
        initialAllergens={prefs?.allergenExclusions ?? []}
        initialBudgetInr={prefs?.defaultBudgetInr ?? null}
      />
    </section>
  );
}
