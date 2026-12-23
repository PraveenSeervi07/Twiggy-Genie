import { z } from "zod";

export const MAX_ITEM_QUANTITY = 20;
export const MAX_DISTINCT_CART_ITEMS = 25;
export const MAX_NOTES_LENGTH = 200;
export const MAX_CANCEL_REASON_LENGTH = 250;

const optionalNotesSchema = z
  .string()
  .trim()
  .max(MAX_NOTES_LENGTH, `Notes must be at most ${MAX_NOTES_LENGTH} characters.`)
  .transform((val) => (val.length > 0 ? val : null))
  .nullable()
  .optional();

export const addToCartSchema = z
  .object({
    dishId: z.string().trim().min(1).max(128),
    quantity: z
      .number()
      .int("Quantity must be a whole number.")
      .min(1, "Quantity must be at least 1.")
      .max(MAX_ITEM_QUANTITY, `Quantity cannot exceed ${MAX_ITEM_QUANTITY}.`)
      .default(1),
    notes: optionalNotesSchema,
    replaceCartIfDifferentRestaurant: z.boolean().default(false),
    acknowledgeUnknownAllergens: z.boolean().default(false),
  })
  .strict();

export const updateCartItemSchema = z
  .object({
    quantity: z
      .number()
      .int("Quantity must be a whole number.")
      .min(1, "Quantity must be at least 1.")
      .max(MAX_ITEM_QUANTITY, `Quantity cannot exceed ${MAX_ITEM_QUANTITY}.`)
      .optional(),
    notes: optionalNotesSchema,
  })
  .strict()
  .refine(
    (data) => data.quantity !== undefined || data.notes !== undefined,
    { message: "Provide quantity or notes to update." },
  );

export const previewOrderSchema = z
  .object({
    acknowledgeUnknownAllergens: z.boolean().default(false),
  })
  .strict();

export const confirmHighValueSchema = z
  .object({
    confirmationId: z.string().trim().min(10).max(200),
    acknowledgedTotalPaise: z
      .number()
      .int("Acknowledged total must be an integer paise value.")
      .positive(),
    confirmed: z.literal(true, {
      errorMap: () => ({
        message: "Explicit high-value confirmation is required.",
      }),
    }),
  })
  .strict();

export const placeOrderSchema = z
  .object({
    confirmationId: z.string().trim().min(1).max(200),
    highValueConfirmationToken: z.string().trim().min(1).max(200).optional(),
  })
  .strict();

export const cancelOrderSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .max(
        MAX_CANCEL_REASON_LENGTH,
        `Reason must be at most ${MAX_CANCEL_REASON_LENGTH} characters.`,
      )
      .optional(),
  })
  .strict();

export type AddToCartInput = z.infer<typeof addToCartSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
export type PreviewOrderInput = z.infer<typeof previewOrderSchema>;
export type ConfirmHighValueInput = z.infer<typeof confirmHighValueSchema>;
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
