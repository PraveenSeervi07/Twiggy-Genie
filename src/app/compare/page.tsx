import type { Metadata } from "next";
import { CompareClient } from "@/components/catalog/compare-client";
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

  const [user, catalogDishes] = await Promise.all([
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

  const prefs = user ? await getUserPreferences(user.id) : null;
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
    <section className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent-warm">
          Transparent Smart Meal Match
        </p>
        <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-ink-primary sm:text-[2.75rem]">
          Side-by-Side Dish Comparison
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-ink-secondary">
          Compare 2–3 dishes on price, dietary fit, allergen safety, preparation
          time, and grounded Smart Meal Match score. Safety rules always override
          scores.
        </p>
      </div>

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
  );
}
