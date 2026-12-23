import { z } from "zod";
import { PASSPHRASE_MAX_LENGTH, PASSPHRASE_MIN_LENGTH } from "@/server/auth/password";

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(80, "Name must be at most 80 characters."),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Enter a valid email address.")
      .max(254, "Email address is too long."),
    password: z
      .string()
      .min(
        PASSPHRASE_MIN_LENGTH,
        `Passphrase must be at least ${PASSPHRASE_MIN_LENGTH} characters.`,
      )
      .max(
        PASSPHRASE_MAX_LENGTH,
        `Passphrase must be at most ${PASSPHRASE_MAX_LENGTH} characters.`,
      ),
    returnTo: z.string().max(2048).optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Enter a valid email address.")
      .max(254, "Email address is too long."),
    password: z
      .string()
      .min(1, "Enter your passphrase.")
      .max(PASSPHRASE_MAX_LENGTH, "Passphrase is too long."),
    returnTo: z.string().max(2048).optional(),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
