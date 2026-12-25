import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import {
  RegionalAtlasExplorer,
  type AtlasCityEntry,
} from "@/components/atlas/regional-atlas-explorer";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
import { buttonVariants } from "@/components/ui/button";
import type { City } from "@/lib/domain/catalog";
import { prisma } from "@/server/db";

export const metadata: Metadata = {
  title: "Regional Culinary Atlas",
};

export const dynamic = "force-dynamic";

const CITY_METADATA: ReadonlyArray<{
  city: City;
  label: string;
  regionSubtitle: string;
  culinaryHeritage: string;
  signatureFlavors: readonly string[];
  mapX: number;
  mapY: number;
}> = [
  {
    city: "bengaluru",
    label: "Bengaluru",
    regionSubtitle: "Karnataka · Deccan Plateau",
    culinaryHeritage:
      "Celebrated for heritage Darshini tiffin halls, pure-ghee dosas, temple-sattvic Jain kitchens, and slow-dripped filter kaapi across Indiranagar and Malleswaram.",
    signatureFlavors: ["Ghee Roast Dosa", "Filter Kaapi", "Sattvic Thali", "Millet Bisi Bele"],
    mapX: 158,
    mapY: 300,
  },
  {
    city: "mumbai",
    label: "Mumbai",
    regionSubtitle: "Maharashtra · Konkan Coast",
    culinaryHeritage:
      "Where Konkani coastal curries, kokum-infused solkadhi, Irani-inspired small plates, and crisp plant-forward Bandra kitchens meet vibrant street craft.",
    signatureFlavors: ["Malvani Curry", "Kokum Solkadhi", "Sourdough Pav", "Coastal Thali"],
    mapX: 102,
    mapY: 224,
  },
  {
    city: "delhi",
    label: "Delhi",
    regionSubtitle: "NCR · Northern Hearth",
    culinaryHeritage:
      "Slow-simmered overnight dals, clay-oven rotis, spiced chaats, and modern botanical millet bowls stretching from Connaught Place to Hauz Khas.",
    signatureFlavors: ["Overnight Dal", "Tandoor Breads", "Millet Khichdi", "Saffron Phirni"],
    mapX: 168,
    mapY: 98,
  },
  {
    city: "hyderabad",
    label: "Hyderabad",
    regionSubtitle: "Telangana · Royal Deccan",
    culinaryHeritage:
      "Aromatic saffron dum biryanis sealed in brass handis, tart tamarind mirchi gravies, and rich roasted-nut kormas centered around Jubilee Hills and Banjara.",
    signatureFlavors: ["Dum Biryani", "Mirchi ka Salan", "Double ka Meetha", "Irani Chai"],
    mapX: 176,
    mapY: 248,
  },
  {
    city: "chennai",
    label: "Chennai",
    regionSubtitle: "Tamil Nadu · Coromandel Coast",
    culinaryHeritage:
      "Steamed rice-and-lentil classics, pepper-jeera rasam, brass-vessel Mylapore feasts, and fragrant curry-leaf tempering rooted in South Indian tradition.",
    signatureFlavors: ["Ven Pongal", "Mylapore Thali", "Kuzhi Paniyaram", "Madras Filter Coffee"],
    mapX: 196,
    mapY: 318,
  },
  {
    city: "pune",
    label: "Pune",
    regionSubtitle: "Maharashtra · Sahyadri Foothills",
    culinaryHeritage:
      "Balanced Maharashtrian thalis, crisp sabudana and millet wadas, spiced misal, and stone-ground chutneys across Deccan Gymkhana and Koregaon Park.",
    signatureFlavors: ["Sabudana Wada", "Puran Poli", "Kothimbir Vadi", "Spiced Misal"],
    mapX: 122,
    mapY: 238,
  },
];

export default async function AtlasPage() {
  let dbUnavailable = false;
  const rows = await prisma.restaurant
    .findMany({
      orderBy: [{ rating: "desc" }],
      include: {
        dishes: {
          where: { isAvailable: true },
          orderBy: [{ isSignature: "desc" }, { pricePaise: "asc" }],
          take: 1,
          select: {
            name: true,
            pricePaise: true,
            dietaryType: true,
          },
        },
      },
    })
    .catch(() => {
      dbUnavailable = true;
      return [];
    });

  const cities: AtlasCityEntry[] = CITY_METADATA.map((meta) => ({
    ...meta,
    kitchens: rows
      .filter((r) => r.city === meta.city)
      .map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        locality: r.locality,
        rating: r.rating,
        avgPrepMinutes: r.avgPrepMinutes,
        supportsJain: r.supportsJain,
        isOpen: r.isOpen,
        imagePath: r.imagePath,
        signatureDish: r.dishes[0] ?? null,
      })),
  }));

  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Interactive Geography · Regional Indian Cuisines"
        title={
          <>
            Regional{" "}
            <em className="font-normal italic text-accent-saffron">
              Culinary Atlas
            </em>
          </>
        }
        description="Explore regional Indian food traditions across six cities—mapped directly to live seeded kitchens and verified allergen metadata."
        tone="forest"
        rightSlot={
          <Link
            href="/concierge"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Plan by Region
          </Link>
        }
      />

      <section className="mx-auto w-full max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-10 lg:py-12">
        {dbUnavailable ? (
          <div
            role="status"
            className="rounded-2xl border border-safety-warn/35 bg-safety-warn-bg px-5 py-4 text-sm text-safety-warn"
          >
            Database storage is currently unavailable in this environment.
            Regional stories remain browsable while live kitchen listings
            require a connected database.
          </div>
        ) : null}

        <RegionalAtlasExplorer cities={cities} />
      </section>
    </div>
  );
}
