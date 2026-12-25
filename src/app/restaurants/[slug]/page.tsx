import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Info,
  Leaf,
  Star,
} from "lucide-react";
import { EditorialPlaceholder } from "@/components/catalog/editorial-placeholder";
import { DishCompareTray } from "@/components/catalog/dish-compare-tray";
import { IngredientIntelligencePanel } from "@/components/catalog/ingredient-intelligence-panel";
import { IngredientExplodedView } from "@/components/effects/ingredient-exploded-view";
import { LetterPortal } from "@/components/effects/letter-portal";
import { RiftTransition } from "@/components/effects/rift-transition";
import { BlueprintReveal } from "@/components/effects/blueprint-reveal";
import { AddToCartButton } from "@/components/cart/add-to-cart-button";
import {
  AllergenConfidenceBadge,
  DietaryBadge,
} from "@/components/catalog/safety-badges";
import { Card, CardContent } from "@/components/ui/card";
import {
  ALLERGEN_LABELS,
  CATEGORY_LABELS,
  CITY_LABELS,
  formatInr,
  type Allergen,
  type City,
  type DishCategory,
} from "@/lib/domain/catalog";
import { getCurrentUser } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import {
  getRestaurantMenuBySlug,
  type MenuDishItem,
} from "@/server/services/catalog-service";
import { getUserPreferences } from "@/server/services/preferences-service";

export const dynamic = "force-dynamic";

interface RestaurantPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: RestaurantPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const data = await getRestaurantMenuBySlug(slug, {});
    return { title: data.restaurant.name };
  } catch {
    return { title: "Restaurant" };
  }
}

function DishCard({
  dish,
  isRestaurantOpen,
}: {
  dish: MenuDishItem;
  isRestaurantOpen: boolean;
}) {
  return (
    <Card
      id={`dish-${dish.id}`}
      data-cursor="dish"
      className="scroll-mt-24 p-5 transition-colors hover:border-accent-coral/50"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <DietaryBadge type={dish.dietaryType} />
            <AllergenConfidenceBadge confidence={dish.allergenConfidence} />
          </div>
          <h3 className="font-display text-xl font-medium text-ink-primary">
            {dish.name}
          </h3>
          <p className="max-w-xl text-sm leading-relaxed text-ink-secondary">
            {dish.description}
          </p>
          {dish.allergens.length > 0 ? (
            <p className="text-xs text-ink-secondary">
              <strong className="font-medium text-ink-primary">Allergens:</strong>{" "}
              {dish.allergens
                .map(
                  (a) =>
                    `${ALLERGEN_LABELS[a.allergen as Allergen] ?? a.allergen}${
                      a.source ? ` (${a.source})` : ""
                    }`,
                )
                .join(", ")}
            </p>
          ) : (
            <p className="text-xs text-ink-secondary">
              {dish.allergenConfidence === "unknown"
                ? "Allergen data is incomplete — verify before ordering."
                : "No major listed allergens declared."}
            </p>
          )}
          <IngredientIntelligencePanel report={dish.ingredientIntelligence} />
        </div>

        <div className="flex shrink-0 flex-row items-center justify-between gap-2 sm:flex-col sm:items-end">
          <span className="font-mono text-lg font-semibold text-ink-primary">
            {formatInr(dish.pricePaise)}
          </span>
          {dish.prepMinutes ? (
            <span className="inline-flex items-center gap-1 font-mono text-xs text-ink-secondary">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {dish.prepMinutes} min
            </span>
          ) : null}
          <AddToCartButton
            dishId={dish.id}
            dishName={dish.name}
            isRestaurantOpen={isRestaurantOpen}
            isAvailable={true}
            safetyStatus={dish.safety.status}
            safetyReasons={dish.safety.reasons}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-mono text-ink-secondary">
            <span
              title={dish.transparency.disclaimer}
              className="rounded-full border border-border-hairline bg-surface-subtle px-2 py-0.5"
            >
              Transparency {dish.transparency.score}/100
            </span>
            <span className="rounded-full border border-border-hairline bg-surface-subtle px-2 py-0.5">
              Data: {dish.freshness.label}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default async function RestaurantDetailPage({ params }: RestaurantPageProps) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const prefs = user ? await getUserPreferences(user.id) : null;

  let data;
  try {
    data = await getRestaurantMenuBySlug(
      slug,
      {},
      prefs
        ? {
            dietaryPreference: prefs.dietaryPreference,
            excludeAllergens: prefs.allergenExclusions,
          }
        : null,
    );
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const { restaurant, safeDishes, needsVerificationDishes, restrictedCount } = data;

  const groupedSafe = new Map<string, MenuDishItem[]>();
  for (const dish of safeDishes) {
    const existing = groupedSafe.get(dish.category) ?? [];
    existing.push(dish);
    groupedSafe.set(dish.category, existing);
  }

  const featuredDish =
    safeDishes.find((d) => d.isSignature) ?? safeDishes[0] ?? null;

  return (
    <div className="w-full">
      {/* Full-bleed Midnight Aubergine Restaurant Monograph Hero */}
      <div className="blueprint-surface-dark border-b border-[#382138] bg-surface-aubergine text-surface-canvas">
        <section className="mx-auto w-full max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
          <Link
            href="/discover"
            className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-accent-saffron hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-saffron"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to discovery
          </Link>

          <div className="grid gap-8 md:grid-cols-12 md:items-center">
            <div className="md:col-span-5">
              {restaurant.imagePath ? (
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/15 bg-black/20 shadow-xl">
                  <Image
                    src={restaurant.imagePath}
                    alt={`${restaurant.name} in ${restaurant.locality}`}
                    fill
                    priority
                    sizes="(max-width: 768px) 100vw, 42vw"
                    className="object-cover"
                  />
                </div>
              ) : (
                <EditorialPlaceholder
                  name={restaurant.name}
                  subtitle={restaurant.cuisineTags[0]}
                  className="aspect-[16/10] w-full border-white/15 bg-white/10"
                />
              )}
            </div>
            <div className="space-y-3.5 md:col-span-7">
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-inverse-muted">
                <span className="font-mono uppercase tracking-[0.14em] text-accent-saffron">
                  {restaurant.locality} ·{" "}
                  {CITY_LABELS[restaurant.city as City] ?? restaurant.city}
                </span>
                {restaurant.supportsJain ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-accent-saffron/40 bg-accent-saffron/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-accent-saffron">
                    <Leaf className="h-3 w-3" aria-hidden="true" />
                    Jain friendly
                  </span>
                ) : null}
                {!restaurant.isOpen ? (
                  <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-stone-200">
                    Closed
                  </span>
                ) : null}
              </div>

              <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-white sm:text-5xl">
                {restaurant.name}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-ink-inverse-muted sm:text-base">
                {restaurant.description}
              </p>

              <div className="flex flex-wrap items-center gap-5 pt-1 font-mono text-xs text-ink-inverse-muted">
                <span className="inline-flex items-center gap-1 font-semibold text-white">
                  <Star className="h-3.5 w-3.5 fill-accent-saffron text-accent-saffron" aria-hidden="true" />
                  {restaurant.rating.toFixed(1)} ({restaurant.reviewCount})
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  ~{restaurant.avgPrepMinutes} min
                </span>
                <span>Delivery {formatInr(restaurant.deliveryFeePaise)}</span>
              </div>

              <div className="pt-2">
                <LetterPortal
                  restaurantName={restaurant.name}
                  featuredDish={
                    featuredDish
                      ? {
                          id: featuredDish.id,
                          name: featuredDish.name,
                          description: featuredDish.description,
                          pricePaise: featuredDish.pricePaise,
                          dietaryType: featuredDish.dietaryType,
                          imagePath: null,
                        }
                      : null
                  }
                  restaurantImagePath={restaurant.imagePath}
                  locality={restaurant.locality}
                  cityLabel={CITY_LABELS[restaurant.city as City] ?? restaurant.city}
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-12">

      <RiftTransition
        restaurantName={restaurant.name}
        cityLabel={CITY_LABELS[restaurant.city as City] ?? restaurant.city}
        locality={restaurant.locality}
        cuisineTags={restaurant.cuisineTags}
        supportsJain={restaurant.supportsJain}
        avgPrepMinutes={restaurant.avgPrepMinutes}
        imagePath={restaurant.imagePath}
      />

      {restaurant.imagePath ? (
        <BlueprintReveal
          imagePath={restaurant.imagePath}
          imageAlt={`${restaurant.name} verified dining spread`}
          title={`${restaurant.name} · Schematic to Table`}
          subtitle={restaurant.locality}
        />
      ) : null}

      {restaurant.allergenPolicyNote ? (
        <Card className="bg-surface-subtle/60">
          <CardContent className="flex items-start gap-3 p-4 text-sm text-ink-secondary">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-primary" aria-hidden="true" />
            <div>
              <p>
                <strong className="font-medium text-ink-primary">
                  Kitchen allergen note:
                </strong>{" "}
                {restaurant.allergenPolicyNote}
              </p>
              <p className="mt-1 font-mono text-[11px] text-ink-secondary/80">
                Provenance: {restaurant.dataProvenance} · Restaurant data:{" "}
                {restaurant.freshness.label} · Menu data:{" "}
                {restaurant.menuFreshness.label}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="flex items-center justify-between rounded-xl border border-border-hairline bg-surface-card px-4 py-3 text-xs text-ink-secondary">
        <span>
          <strong className="text-ink-primary">{safeDishes.length}</strong> safe
          dish{safeDishes.length === 1 ? "" : "es"} shown
          {restrictedCount > 0
            ? ` · ${restrictedCount} hidden by active dietary/allergen guardrails`
            : ""}
        </span>
        <Link
          href="/cart"
          className="font-mono font-medium text-accent-coral hover:underline"
        >
          View cart →
        </Link>
      </div>

      <DishCompareTray
        dishes={safeDishes.map((d) => ({ id: d.id, name: d.name }))}
      />

      {featuredDish ? (
        <IngredientExplodedView
          dish={{
            name: featuredDish.name,
            dietaryLabel: featuredDish.dietaryType.replaceAll("_", " "),
            keyIngredients: featuredDish.keyIngredients,
            allergenConfidence: featuredDish.allergenConfidence,
            allergenNote: featuredDish.ingredientIntelligence.allergenSummary,
            prepMinutes: featuredDish.prepMinutes,
            transparencyScore: featuredDish.transparency.score,
          }}
        />
      ) : null}

      {/* Safe Categorized Menu */}
      {Array.from(groupedSafe.entries()).map(([category, dishes]) => (
        <div key={category} className="space-y-4">
          <h2 className="border-b border-border-hairline pb-2 font-display text-2xl font-medium text-ink-primary">
            {CATEGORY_LABELS[category as DishCategory] ?? category}
          </h2>
          <div className="grid gap-4">
            {dishes.map((dish) => (
              <DishCard
                key={dish.id}
                dish={dish}
                isRestaurantOpen={restaurant.isOpen}
              />
            ))}
          </div>
        </div>
      ))}

      {/* Needs Verification Section */}
      {needsVerificationDishes.length > 0 ? (
        <div className="space-y-4 pt-4">
          <div className="flex items-center gap-2 border-b border-accent-warm/40 pb-2 text-safety-warn">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            <h2 className="font-display text-2xl font-medium">
              Needs Verification (Unknown Allergens)
            </h2>
          </div>
          <p className="text-sm text-ink-secondary">
            These dishes have incomplete allergen metadata and are excluded from
            Safe Matches while your allergen exclusions are active.
          </p>
          <div className="grid gap-4">
            {needsVerificationDishes.map((dish) => (
              <DishCard
                key={dish.id}
                dish={dish}
                isRestaurantOpen={restaurant.isOpen}
              />
            ))}
          </div>
        </div>
      ) : null}
      </section>
    </div>
  );
}
