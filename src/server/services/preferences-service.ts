import { INTERACTIVE_TX_OPTIONS, prisma } from "@/server/db";
import { inrToPaise, type Allergen, type City, type DietaryType } from "@/lib/domain/catalog";
import type { UpdatePreferencesInput } from "@/server/validation/preferences";
import { isDietaryType } from "./safety-policy";

export interface UserPreferencesDto {
  defaultCity: City | null;
  dietaryPreference: DietaryType;
  allergenExclusions: Allergen[];
  defaultBudgetPaise: number | null;
  defaultBudgetInr: number | null;
}

export async function getUserPreferences(
  userId: string,
): Promise<UserPreferencesDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      defaultCity: true,
      dietaryPreference: true,
      defaultBudgetPaise: true,
      allergenExclusions: {
        select: { allergen: true },
        orderBy: { allergen: "asc" },
      },
    },
  });

  if (!user) {
    return {
      defaultCity: null,
      dietaryPreference: "non_veg",
      allergenExclusions: [],
      defaultBudgetPaise: null,
      defaultBudgetInr: null,
    };
  }

  const dietaryPreference: DietaryType = isDietaryType(user.dietaryPreference)
    ? user.dietaryPreference
    : "non_veg";

  return {
    defaultCity: (user.defaultCity as City | null) ?? null,
    dietaryPreference,
    allergenExclusions: user.allergenExclusions.map((a) => a.allergen as Allergen),
    defaultBudgetPaise: user.defaultBudgetPaise,
    defaultBudgetInr:
      user.defaultBudgetPaise !== null ? Math.round(user.defaultBudgetPaise / 100) : null,
  };
}

export async function updateUserPreferences(
  userId: string,
  input: UpdatePreferencesInput,
): Promise<UserPreferencesDto> {
  await prisma.$transaction(async (tx) => {
    const userData: {
      defaultCity?: string | null;
      dietaryPreference?: string;
      defaultBudgetPaise?: number | null;
    } = {};

    if (input.defaultCity !== undefined) {
      userData.defaultCity = input.defaultCity;
    }
    if (input.dietaryPreference !== undefined) {
      userData.dietaryPreference = input.dietaryPreference;
    }
    if (input.defaultBudgetInr !== undefined) {
      userData.defaultBudgetPaise =
        input.defaultBudgetInr === null ? null : inrToPaise(input.defaultBudgetInr);
    }

    if (Object.keys(userData).length > 0) {
      await tx.user.update({
        where: { id: userId },
        data: userData,
      });
    }

    if (input.allergenExclusions !== undefined) {
      await tx.userAllergenExclusion.deleteMany({
        where: { userId },
      });
      if (input.allergenExclusions.length > 0) {
        await tx.userAllergenExclusion.createMany({
          data: input.allergenExclusions.map((allergen) => ({
            userId,
            allergen,
          })),
        });
      }
    }
  }, INTERACTIVE_TX_OPTIONS);

  return getUserPreferences(userId);
}
