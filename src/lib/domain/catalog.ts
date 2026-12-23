export const CITIES = [
  "bengaluru",
  "mumbai",
  "delhi",
  "hyderabad",
  "chennai",
  "pune",
] as const;

export type City = (typeof CITIES)[number];

export const CITY_LABELS: Record<City, string> = {
  bengaluru: "Bengaluru",
  mumbai: "Mumbai",
  delhi: "Delhi",
  hyderabad: "Hyderabad",
  chennai: "Chennai",
  pune: "Pune",
};

export const DIETARY_TYPES = [
  "jain",
  "veg",
  "eggetarian",
  "non_veg",
] as const;

export type DietaryType = (typeof DIETARY_TYPES)[number];

export const DIETARY_LABELS: Record<DietaryType, string> = {
  jain: "Jain",
  veg: "Vegetarian",
  eggetarian: "Eggetarian",
  non_veg: "Non-veg",
};

export const ALLERGENS = [
  "dairy",
  "gluten",
  "peanuts",
  "tree_nuts",
  "soy",
  "eggs",
  "shellfish",
  "fish",
  "sesame",
  "mustard",
] as const;

export type Allergen = (typeof ALLERGENS)[number];

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  dairy: "Dairy",
  gluten: "Gluten",
  peanuts: "Peanuts",
  tree_nuts: "Tree nuts",
  soy: "Soy",
  eggs: "Eggs",
  shellfish: "Shellfish",
  fish: "Fish",
  sesame: "Sesame",
  mustard: "Mustard",
};

export const ALLERGEN_CONFIDENCE = [
  "verified",
  "declared",
  "unknown",
] as const;

export type AllergenConfidence = (typeof ALLERGEN_CONFIDENCE)[number];

export const DISH_CATEGORIES = [
  "starters",
  "mains",
  "breads",
  "rice",
  "combos",
  "desserts",
  "beverages",
] as const;

export type DishCategory = (typeof DISH_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<DishCategory, string> = {
  starters: "Starters",
  mains: "Mains",
  breads: "Breads",
  rice: "Rice & Biryani",
  combos: "Combos & Thalis",
  desserts: "Desserts",
  beverages: "Beverages",
};

export function inrToPaise(inr: number): number {
  return Math.round(inr * 100);
}

export function paiseToInr(paise: number): number {
  return paise / 100;
}

export function formatInr(paise: number): string {
  const rupees = paise / 100;
  const hasDecimals = paise % 100 !== 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
}
