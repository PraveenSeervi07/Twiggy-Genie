import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { recordAuditEvent, type AuditChannel } from "@/server/services/audit-service";
import { addToCart, getCart } from "@/server/services/cart-service";
import {
  getRestaurantMenuBySlug,
  searchRestaurants,
} from "@/server/services/catalog-service";
import {
  cancelOrder,
  getOrderById,
  placeOrder,
  previewOrder,
} from "@/server/services/order-service";
import { getUserPreferences } from "@/server/services/preferences-service";
import { getFoodMemoryState } from "@/server/services/food-memory-service";
import { getContextualFoodSummary } from "@/server/services/context-suggestions-service";
import { recommendDishes } from "@/server/services/recommendation-service";
import { redactForTrace, redactObjectForTrace } from "./prompt-safety";
import {
  isAllowedToolName,
  TOOL_INPUT_SCHEMAS,
  TOOL_METADATA,
  type AllowedToolName,
} from "./tool-contracts";

export interface ToolPrincipal {
  userId: string;
  channel: AuditChannel; // "concierge" for Phase 4 web session; "mcp" for Phase 6 Bearer auth
}

export interface ToolExecutionOutcome {
  toolName: string;
  ok: boolean;
  replayed?: boolean;
  result?: unknown;
  error?: {
    code: string;
    message: string;
  };
  latencyMs: number;
}

/**
 * Executes a single allowlisted tool strictly scoped to `principal.userId`.
 * NEVER accepts `userId` from model-supplied arguments, NEVER allows
 * `confirm_high_value`, and enforces persistent idempotency for mutating
 * tools via `AiIdempotencyRecord` when `idempotencyKey` is provided.
 */
export async function executeAuthorizedTool(params: {
  principal: ToolPrincipal;
  toolName: string;
  rawArgs: unknown;
  idempotencyKey?: string;
}): Promise<ToolExecutionOutcome> {
  const startedAt = Date.now();
  const { principal, toolName, rawArgs, idempotencyKey } = params;

  if (!isAllowedToolName(toolName)) {
    await recordAuditEvent({
      userId: principal.userId,
      channel: principal.channel,
      action: "ai.tool_blocked",
      outcome: "deny",
      meta: { toolName: redactForTrace(toolName), reason: "not_allowlisted" },
    });
    return {
      toolName,
      ok: false,
      error: {
        code: "TOOL_NOT_ALLOWED",
        message: `Tool '${toolName}' is not permitted.`,
      },
      latencyMs: Date.now() - startedAt,
    };
  }

  const schema = TOOL_INPUT_SCHEMAS[toolName];
  const parsed = schema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      toolName,
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: parsed.error.issues
          .map((i) => `${i.path.join(".") || "input"}: ${i.message}`)
          .join("; "),
      },
      latencyMs: Date.now() - startedAt,
    };
  }

  const meta = TOOL_METADATA[toolName];

  // Persistent idempotency lookup for mutating tools
  if (meta.mutating && idempotencyKey) {
    const existing = await prisma.aiIdempotencyRecord.findUnique({
      where: {
        userId_idempotencyKey: {
          userId: principal.userId,
          idempotencyKey,
        },
      },
    });
    if (existing) {
      let cachedResult: unknown;
      try {
        cachedResult = JSON.parse(existing.resultJson);
      } catch {
        cachedResult = null;
      }
      if (existing.status === "completed") {
        return {
          toolName,
          ok: true,
          replayed: true,
          result: cachedResult,
          latencyMs: Date.now() - startedAt,
        };
      }
      const cachedErr = cachedResult as { code?: string; message?: string } | null;
      return {
        toolName,
        ok: false,
        replayed: true,
        error: {
          code: cachedErr?.code ?? "TOOL_EXECUTION_FAILED",
          message: cachedErr?.message ?? "Previous identical tool call failed.",
        },
        latencyMs: Date.now() - startedAt,
      };
    }
  }

  const persistIdempotency = async (
    status: "completed" | "failed",
    payload: unknown,
  ) => {
    if (!meta.mutating || !idempotencyKey) return;
    try {
      await prisma.aiIdempotencyRecord.create({
        data: {
          userId: principal.userId,
          idempotencyKey,
          toolName,
          status,
          resultJson: JSON.stringify(redactObjectForTrace(payload)),
        },
      });
    } catch (err) {
      // Unique violation means a concurrent identical call already wrote it.
      if (
        !(
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === "P2002"
        )
      ) {
        // Never leak persistence errors
      }
    }
  };

  try {
    const prefs = await getUserPreferences(principal.userId);
    const profile = {
      dietaryPreference: prefs.dietaryPreference,
      excludeAllergens: prefs.allergenExclusions,
    };

    const result = await dispatchTool(
      toolName,
      parsed.data,
      principal,
      profile,
    );

    await persistIdempotency("completed", result);
    await recordAuditEvent({
      userId: principal.userId,
      channel: principal.channel,
      action: `ai.tool.${toolName}`,
      outcome: "allow",
    });

    return {
      toolName,
      ok: true,
      result,
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    const appError =
      error instanceof AppError
        ? error
        : new AppError("TOOL_EXECUTION_FAILED", 500, "Tool execution failed.");

    const safeError = {
      code: appError.code,
      message: redactForTrace(appError.message),
    };

    await persistIdempotency("failed", safeError);
    await recordAuditEvent({
      userId: principal.userId,
      channel: principal.channel,
      action: `ai.tool.${toolName}`,
      outcome: "deny",
      meta: { errorCode: appError.code },
    });

    return {
      toolName,
      ok: false,
      error: safeError,
      latencyMs: Date.now() - startedAt,
    };
  }
}

async function dispatchTool(
  toolName: AllowedToolName,
  input: Record<string, unknown>,
  principal: ToolPrincipal,
  profile: { dietaryPreference: "jain" | "veg" | "eggetarian" | "non_veg"; excludeAllergens: Array<"dairy" | "gluten" | "peanuts" | "tree_nuts" | "soy" | "eggs" | "shellfish" | "fish" | "sesame" | "mustard"> },
): Promise<unknown> {
  switch (toolName) {
    case "search_restaurants":
      return searchRestaurants(
        {
          city: input.city as never,
          q: input.query as string | undefined,
          cuisine: input.cuisine as string | undefined,
          locality: input.locality as string | undefined,
          dietaryType: input.dietaryType as never,
          excludeAllergens: input.excludeAllergens as never,
          maxPriceInr: input.maxPriceInr as number | undefined,
          maxPrepMinutes: input.maxPrepMinutes as number | undefined,
          openOnly: input.openOnly as boolean | undefined,
          limit: (input.limit as number | undefined) ?? 8,
          offset: (input.offset as number | undefined) ?? 0,
        },
        profile,
      );

    case "get_menu":
      return getRestaurantMenuBySlug(
        input.restaurantSlug as string,
        {
          dietaryType: input.dietaryType as never,
          excludeAllergens: input.excludeAllergens as never,
          maxPriceInr: input.maxPriceInr as number | undefined,
          category: input.category as never,
        },
        profile,
      );

    case "recommend_dishes": {
      const targetCity = (input.city as never) ?? undefined;
      const [memoryState, contextSummary] = await Promise.all([
        getFoodMemoryState(principal.userId).catch(() => null),
        getContextualFoodSummary({ city: targetCity ?? null }).catch(() => null),
      ]);
      return recommendDishes(
        {
          city: targetCity,
          query: input.query as string | undefined,
          dietaryType: input.dietaryType as never,
          excludeAllergens: input.excludeAllergens as never,
          maxPriceInr: input.maxPriceInr as number | undefined,
          maxPrepMinutes: input.maxPrepMinutes as number | undefined,
          openOnly: (input.openOnly as boolean | undefined) ?? true,
          limit: (input.limit as number | undefined) ?? 5,
          ...(memoryState?.consent
            ? {
                memoryHints: memoryState.items.map((m) => ({
                  category: m.category,
                  value: m.value,
                })),
              }
            : {}),
          ...(contextSummary
            ? {
                contextTags: contextSummary.suggestedTags,
                contextLabel: contextSummary.mealSlotLabel,
              }
            : {}),
        },
        profile,
      );
    }

    case "add_to_cart":
      return addToCart(
        principal.userId,
        {
          dishId: input.dishId as string,
          quantity: (input.quantity as number | undefined) ?? 1,
          notes: input.notes as string | null | undefined,
          replaceCartIfDifferentRestaurant:
            (input.replaceCartIfDifferentRestaurant as boolean | undefined) ??
            false,
          acknowledgeUnknownAllergens:
            (input.acknowledgeUnknownAllergens as boolean | undefined) ?? false,
        },
        principal.channel,
      );

    case "view_cart":
      return getCart(principal.userId);

    case "preview_order":
      return previewOrder(
        principal.userId,
        {
          acknowledgeUnknownAllergens:
            (input.acknowledgeUnknownAllergens as boolean | undefined) ?? false,
        },
        principal.channel,
      );

    case "place_order":
      return placeOrder(
        principal.userId,
        {
          confirmationId: input.confirmationId as string,
          highValueConfirmationToken: input.highValueConfirmationToken as
            | string
            | undefined,
        },
        principal.channel,
      );

    case "track_order":
      return getOrderById(principal.userId, input.orderIdOrNumber as string);

    case "cancel_order":
      return cancelOrder(
        principal.userId,
        input.orderIdOrNumber as string,
        { reason: input.reason as string | undefined },
        principal.channel,
      );
  }
}
