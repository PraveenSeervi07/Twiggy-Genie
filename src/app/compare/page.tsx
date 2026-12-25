import type { Metadata } from "next";
import { CompareClient } from "@/components/catalog/compare-client";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { compareDishes } from "@/server/services/dish-comparison-service";
import { getUserPreferences } from "@/server/services/preferences-service";

export const metadata: Metadata = {
  title: "Compare Dishes",
};

export const dynamic = "force-dynamic";

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawIds = Array.isArray(params.ids) ? params.ids[0] : params.ids;
  const parsedIds = rawIds
    ? Array.from(
        new Set(
          rawIds
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ).slice(0, 3)
    : [];

  let dbUnavailable = false;
  let catalogDishes: Array<{
    id: string;
    name: string;
    pricePaise: number;
    restaurant: { name: string; city: string };
  }> = [];
  let prefs = null;

  try {
    const [user, rows] = await Promise.all([
      getCurrentUser(),
      prisma.dish.findMany({
        where: { isAvailable: true, restaurant: { isOpen: true } },
        take: 30,
        orderBy: [{ isSignature: "desc" }, { pricePaise: "asc" }],
        select: {
          id: true,
          name: true,
          pricePaise: true,
          restaurant: { select: { name: true, city: true } },
        },
      }),
    ]);
    catalogDishes = rows;
    prefs = user ? await getUserPreferences(user.id) : null;
  } catch {
    dbUnavailable = true;
  }
  let initialComparison = null;

  if (parsedIds.length >= 2) {
    try {
      initialComparison = await compareDishes(
        { dishIds: parsedIds },
        prefs
          ? {
              dietaryPreference: prefs.dietaryPreference,
              excludeAllergens: prefs.allergenExclusions,
            }
          : null,
      );
    } catch {
      initialComparison = null;
    }
  }

  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Transparent Smart Meal Match"
        title="Side-by-Side Dish Comparison"
        description="Compare 2–3 dishes on price, dietary fit, allergen safety, preparation time, and grounded Smart Meal Match score. Safety rules always override scores."
        tone="sage"
        maxWidth="max-w-6xl"
      />
      <section className="mx-auto w-full max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        {dbUnavailable ? (
          <div
            role="status"
            className="rounded-2xl border border-safety-warn/35 bg-safety-warn-bg px-5 py-4 text-sm text-safety-warn"
          >
            Database storage is currently unavailable in this environment. Dish
            lists require a configured database connection.
          </div>
        ) : null}
        <CompareClient
          availableDishes={catalogDishes.map((d) => ({
            id: d.id,
            name: d.name,
            restaurantName: d.restaurant.name,
            city: d.restaurant.city,
            pricePaise: d.pricePaise,
          }))}
          initialComparison={initialComparison}
          initialSelectedIds={parsedIds}
        />
      </section>
    </div>
  );
}
