import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ALLERGENS, ALLERGEN_CONFIDENCE, CITIES, DIETARY_TYPES } from "@/lib/domain/catalog";
import { seedCatalog } from "../../prisma/seed-catalog";

describe("multi-city catalog seed integration", () => {
  let tempDir: string;
  let prisma: PrismaClient;

  beforeAll(() => {
    tempDir = mkdtempSync(path.join(tmpdir(), "twiggy-genie-catalog-seed-"));
    const tempDbPath = path.join(tempDir, "catalog.db");
    const databaseUrl = `file:${tempDbPath}`;

    execFileSync("npx", ["prisma", "migrate", "deploy"], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: "pipe",
    });

    prisma = new PrismaClient({
      datasources: { db: { url: databaseUrl } },
      log: ["error"],
    });
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("seeds idempotently across repeated runs with full 6-city, dietary, allergen, and confidence coverage", async () => {
    await seedCatalog(prisma);
    const firstCounts = {
      restaurants: await prisma.restaurant.count(),
      dishes: await prisma.dish.count(),
      allergens: await prisma.dishAllergen.count(),
    };

    await seedCatalog(prisma);
    const secondCounts = {
      restaurants: await prisma.restaurant.count(),
      dishes: await prisma.dish.count(),
      allergens: await prisma.dishAllergen.count(),
    };

    expect(secondCounts).toEqual(firstCounts);
    expect(firstCounts.restaurants).toBe(18);
    expect(firstCounts.dishes).toBe(108);

    // Every mandatory city has 3 restaurants and 18 dishes
    for (const city of CITIES) {
      const cityRestaurants = await prisma.restaurant.count({ where: { city } });
      const cityDishes = await prisma.dish.count({
        where: { restaurant: { city } },
      });
      expect(cityRestaurants, `city=${city} restaurants`).toBe(3);
      expect(cityDishes, `city=${city} dishes`).toBe(18);
    }

    // Provenance check
    const provenanceRows = await prisma.restaurant.findMany({
      select: { dataProvenance: true },
      distinct: ["dataProvenance"],
    });
    expect(provenanceRows).toEqual([
      { dataProvenance: "curated_competition_seed" },
    ]);

    // All 4 dietary types exist
    const diets = new Set(
      (await prisma.dish.findMany({ select: { dietaryType: true } })).map(
        (d) => d.dietaryType,
      ),
    );
    for (const dt of DIETARY_TYPES) {
      expect(diets.has(dt), `dietaryType=${dt}`).toBe(true);
    }

    // All 10 allergens exist
    const allergens = new Set(
      (await prisma.dishAllergen.findMany({ select: { allergen: true } })).map(
        (a) => a.allergen,
      ),
    );
    for (const al of ALLERGENS) {
      expect(allergens.has(al), `allergen=${al}`).toBe(true);
    }

    // All 3 confidence values exist
    const confidences = new Set(
      (await prisma.dish.findMany({ select: { allergenConfidence: true } })).map(
        (d) => d.allergenConfidence,
      ),
    );
    for (const c of ALLERGEN_CONFIDENCE) {
      expect(confidences.has(c), `confidence=${c}`).toBe(true);
    }

    // Open and closed restaurants both exist
    expect(await prisma.restaurant.count({ where: { isOpen: true } })).toBeGreaterThan(0);
    expect(await prisma.restaurant.count({ where: { isOpen: false } })).toBeGreaterThan(0);

    // High-ticket dish >= ₹1,000 exists for >₹2,000 testing
    expect(
      await prisma.dish.count({ where: { pricePaise: { gte: 100_000 } } }),
    ).toBeGreaterThan(0);
  });
});
