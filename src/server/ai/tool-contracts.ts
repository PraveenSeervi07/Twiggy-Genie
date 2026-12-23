import { Type, type FunctionDeclaration } from "@google/genai";
import { z } from "zod";
import {
  ALLERGENS,
  CITIES,
  DIETARY_TYPES,
  DISH_CATEGORIES,
} from "@/lib/domain/catalog";
import {
  MAX_CANCEL_REASON_LENGTH,
  MAX_ITEM_QUANTITY,
  MAX_NOTES_LENGTH,
} from "@/server/validation/cart-orders";

export const ALLOWED_TOOL_NAMES = [
  "search_restaurants",
  "get_menu",
  "recommend_dishes",
  "add_to_cart",
  "view_cart",
  "preview_order",
  "place_order",
  "track_order",
  "cancel_order",
] as const;

export type AllowedToolName = (typeof ALLOWED_TOOL_NAMES)[number];

/**
 * Exact 8 tools required by the Phase 6 MCP contract.
 * `recommend_dishes` is available to the AI Concierge; `confirm_high_value`
 * is strictly forbidden from BOTH AI and MCP tool allowlists.
 */
export const MCP_CORE_TOOL_NAMES = [
  "search_restaurants",
  "get_menu",
  "add_to_cart",
  "view_cart",
  "preview_order",
  "place_order",
  "track_order",
  "cancel_order",
] as const;

export interface ToolMetadata {
  name: AllowedToolName;
  description: string;
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
  mutating: boolean;
}

export const TOOL_METADATA: Record<AllowedToolName, ToolMetadata> = {
  search_restaurants: {
    name: "search_restaurants",
    description:
      "Search restaurants across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune with dietary, allergen, rating, prep-time, open status, and max INR per dish filters.",
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    mutating: false,
  },
  get_menu: {
    name: "get_menu",
    description:
      "Fetch a restaurant's categorized menu with dietary tags, allergen flags, allergen confidence, and safety status.",
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    mutating: false,
  },
  recommend_dishes: {
    name: "recommend_dishes",
    description:
      "Compute deterministic Smart Meal Match (0–100) dish recommendations with grounded plain-language reasons respecting dietary, allergen, city, and budget rules.",
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    mutating: false,
  },
  add_to_cart: {
    name: "add_to_cart",
    description:
      "Add a safe dish to the authenticated user's cart (increments existing quantity up to 20). Enforces dietary/allergen safety and single-restaurant guard.",
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    mutating: true,
  },
  view_cart: {
    name: "view_cart",
    description:
      "View the authenticated user's current persisted cart, integer-paise subtotal/fees/total, and safety warnings.",
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    mutating: false,
  },
  preview_order: {
    name: "preview_order",
    description:
      "Generate an itemized order preview with a short-lived, single-use confirmationId (10m TTL) and indicate whether >₹2,000 human-only step-up verification is required.",
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    mutating: true,
  },
  place_order: {
    name: "place_order",
    description:
      "Place an order ONLY when supplied a valid, unexpired, unused confirmationId from preview_order. Orders above ₹2,000 fail unless the user completes human-only high-value step-up confirmation first.",
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    mutating: true,
  },
  track_order: {
    name: "track_order",
    description:
      "Track the authenticated user's order status and journey timeline by orderId or orderNumber.",
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    mutating: false,
  },
  cancel_order: {
    name: "cancel_order",
    description:
      "Cancel an authenticated user's order if it is still in confirmed or preparing status.",
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    mutating: true,
  },
};

export const searchRestaurantsToolInput = z
  .object({
    city: z.enum(CITIES).optional(),
    query: z.string().trim().max(120).optional(),
    cuisine: z.string().trim().max(60).optional(),
    locality: z.string().trim().max(80).optional(),
    dietaryType: z.enum(DIETARY_TYPES).optional(),
    excludeAllergens: z.array(z.enum(ALLERGENS)).max(ALLERGENS.length).optional(),
    maxPriceInr: z.number().positive().max(10_000).optional(),
    maxPrepMinutes: z.number().int().min(5).max(180).optional(),
    openOnly: z.boolean().optional(),
    limit: z.number().int().min(1).max(20).default(8),
    offset: z.number().int().min(0).max(10_000).default(0),
  })
  .strict();

export const getMenuToolInput = z
  .object({
    restaurantSlug: z.string().trim().min(1).max(120),
    dietaryType: z.enum(DIETARY_TYPES).optional(),
    excludeAllergens: z.array(z.enum(ALLERGENS)).max(ALLERGENS.length).optional(),
    maxPriceInr: z.number().positive().max(10_000).optional(),
    category: z.enum(DISH_CATEGORIES).optional(),
  })
  .strict();

export const recommendDishesToolInput = z
  .object({
    city: z.enum(CITIES).optional(),
    query: z.string().trim().max(120).optional(),
    dietaryType: z.enum(DIETARY_TYPES).optional(),
    excludeAllergens: z.array(z.enum(ALLERGENS)).max(ALLERGENS.length).optional(),
    maxPriceInr: z.number().positive().max(10_000).optional(),
    maxPrepMinutes: z.number().int().min(5).max(180).optional(),
    openOnly: z.boolean().default(true),
    limit: z.number().int().min(1).max(12).default(5),
  })
  .strict();

export const addToCartToolInput = z
  .object({
    dishId: z.string().trim().min(1).max(128),
    quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY).default(1),
    notes: z.string().trim().max(MAX_NOTES_LENGTH).nullable().optional(),
    replaceCartIfDifferentRestaurant: z.boolean().default(false),
    acknowledgeUnknownAllergens: z.boolean().default(false),
  })
  .strict();

export const viewCartToolInput = z.object({}).strict();

export const previewOrderToolInput = z
  .object({
    acknowledgeUnknownAllergens: z.boolean().default(false),
  })
  .strict();

export const placeOrderToolInput = z
  .object({
    confirmationId: z.string().trim().min(1).max(200),
    highValueConfirmationToken: z.string().trim().min(1).max(200).optional(),
  })
  .strict();

export const trackOrderToolInput = z
  .object({
    orderIdOrNumber: z.string().trim().min(1).max(128),
  })
  .strict();

export const cancelOrderToolInput = z
  .object({
    orderIdOrNumber: z.string().trim().min(1).max(128),
    reason: z.string().trim().max(MAX_CANCEL_REASON_LENGTH).optional(),
  })
  .strict();

export const TOOL_INPUT_SCHEMAS: Record<AllowedToolName, z.ZodTypeAny> = {
  search_restaurants: searchRestaurantsToolInput,
  get_menu: getMenuToolInput,
  recommend_dishes: recommendDishesToolInput,
  add_to_cart: addToCartToolInput,
  view_cart: viewCartToolInput,
  preview_order: previewOrderToolInput,
  place_order: placeOrderToolInput,
  track_order: trackOrderToolInput,
  cancel_order: cancelOrderToolInput,
};

export function isAllowedToolName(name: string): name is AllowedToolName {
  return (ALLOWED_TOOL_NAMES as readonly string[]).includes(name);
}

/**
 * Gemini `@google/genai` FunctionDeclaration definitions.
 * Intentionally excludes `userId` and excludes `confirm_high_value`.
 */
export const GEMINI_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "search_restaurants",
    description: TOOL_METADATA.search_restaurants.description,
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: { type: Type.STRING, enum: [...CITIES] },
        query: { type: Type.STRING, description: "Keyword for restaurant, dish, or cuisine" },
        cuisine: { type: Type.STRING },
        locality: { type: Type.STRING },
        dietaryType: { type: Type.STRING, enum: [...DIETARY_TYPES] },
        excludeAllergens: {
          type: Type.ARRAY,
          items: { type: Type.STRING, enum: [...ALLERGENS] },
        },
        maxPriceInr: { type: Type.NUMBER, description: "Max price per dish in INR" },
        maxPrepMinutes: { type: Type.INTEGER },
        openOnly: { type: Type.BOOLEAN },
        limit: { type: Type.INTEGER },
      },
    },
  },
  {
    name: "get_menu",
    description: TOOL_METADATA.get_menu.description,
    parameters: {
      type: Type.OBJECT,
      properties: {
        restaurantSlug: { type: Type.STRING },
        dietaryType: { type: Type.STRING, enum: [...DIETARY_TYPES] },
        excludeAllergens: {
          type: Type.ARRAY,
          items: { type: Type.STRING, enum: [...ALLERGENS] },
        },
        maxPriceInr: { type: Type.NUMBER },
        category: { type: Type.STRING, enum: [...DISH_CATEGORIES] },
      },
      required: ["restaurantSlug"],
    },
  },
  {
    name: "recommend_dishes",
    description: TOOL_METADATA.recommend_dishes.description,
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: { type: Type.STRING, enum: [...CITIES] },
        query: { type: Type.STRING },
        dietaryType: { type: Type.STRING, enum: [...DIETARY_TYPES] },
        excludeAllergens: {
          type: Type.ARRAY,
          items: { type: Type.STRING, enum: [...ALLERGENS] },
        },
        maxPriceInr: { type: Type.NUMBER },
        maxPrepMinutes: { type: Type.INTEGER },
        openOnly: { type: Type.BOOLEAN },
        limit: { type: Type.INTEGER },
      },
    },
  },
  {
    name: "add_to_cart",
    description: TOOL_METADATA.add_to_cart.description,
    parameters: {
      type: Type.OBJECT,
      properties: {
        dishId: { type: Type.STRING },
        quantity: { type: Type.INTEGER },
        notes: { type: Type.STRING },
        replaceCartIfDifferentRestaurant: { type: Type.BOOLEAN },
        acknowledgeUnknownAllergens: { type: Type.BOOLEAN },
      },
      required: ["dishId"],
    },
  },
  {
    name: "view_cart",
    description: TOOL_METADATA.view_cart.description,
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "preview_order",
    description: TOOL_METADATA.preview_order.description,
    parameters: {
      type: Type.OBJECT,
      properties: {
        acknowledgeUnknownAllergens: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: "place_order",
    description: TOOL_METADATA.place_order.description,
    parameters: {
      type: Type.OBJECT,
      properties: {
        confirmationId: { type: Type.STRING },
        highValueConfirmationToken: { type: Type.STRING },
      },
      required: ["confirmationId"],
    },
  },
  {
    name: "track_order",
    description: TOOL_METADATA.track_order.description,
    parameters: {
      type: Type.OBJECT,
      properties: {
        orderIdOrNumber: { type: Type.STRING },
      },
      required: ["orderIdOrNumber"],
    },
  },
  {
    name: "cancel_order",
    description: TOOL_METADATA.cancel_order.description,
    parameters: {
      type: Type.OBJECT,
      properties: {
        orderIdOrNumber: { type: Type.STRING },
        reason: { type: Type.STRING },
      },
      required: ["orderIdOrNumber"],
    },
  },
];
