import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  GroupOrdersClient,
  type GroupDishOption,
} from "@/components/groups/group-orders-client";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { listUserGroupOrders } from "@/server/services/group-order-service";

export const metadata: Metadata = {
  title: "Group Ordering",
};

export const dynamic = "force-dynamic";

export default async function GroupsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/sign-in?returnTo=/groups");
  }

  const [groups, dishRows] = await Promise.all([
    listUserGroupOrders(user.id),
    prisma.dish.findMany({
      where: {
        isAvailable: true,
        restaurant: { isOpen: true },
      },
      orderBy: [{ restaurant: { rating: "desc" } }, { pricePaise: "asc" }],
      take: 60,
      select: {
        id: true,
        name: true,
        restaurantId: true,
        pricePaise: true,
        dietaryType: true,
        allergenConfidence: true,
        restaurant: {
          select: { name: true },
        },
      },
    }),
  ]);

  const dishOptions: GroupDishOption[] = dishRows.map((d) => ({
    id: d.id,
    name: d.name,
    restaurantId: d.restaurantId,
    restaurantName: d.restaurant.name,
    pricePaise: d.pricePaise,
    dietaryType: d.dietaryType,
    allergenConfidence: d.allergenConfidence,
  }));

  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Collective Safety · Authenticated Host Checkout"
        title={
          <>
            Shared <em className="font-normal italic text-accent-saffron">group</em>{" "}
            ordering
          </>
        }
        description="Coordinate a shared meal across teammates with rotating invite links, member item ownership, and union enforcement of everyone's dietary and allergen constraints."
        tone="linen"
      />

      <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-10 lg:py-12">
        <GroupOrdersClient
          currentUserId={user.id}
          initialGroups={groups}
          dishOptions={dishOptions}
        />
      </section>
    </div>
  );
}
