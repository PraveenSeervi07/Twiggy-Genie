import { z } from "zod";
import { MAX_USER_MESSAGE_CHARS } from "@/server/ai/prompt-safety";

export const createConversationSchema = z
  .object({
    title: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const sendMessageSchema = z
  .object({
    conversationId: z.string().trim().min(1).max(128).optional(),
    message: z
      .string()
      .trim()
      .min(1, "Please enter a message.")
      .max(
        MAX_USER_MESSAGE_CHARS,
        `Message must be at most ${MAX_USER_MESSAGE_CHARS} characters.`,
      ),
    idempotencyKey: z.string().trim().min(4).max(128).optional(),
  })
  .strict();

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
