import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ALLERGENS, CITIES, type Allergen, type City, type DietaryType } from "@/lib/domain/catalog";
import { hashPassword } from "@/server/auth/password";
import { generateOpaqueToken } from "@/server/auth/tokens";
import { INTERACTIVE_TX_OPTIONS, prisma } from "@/server/db";
import { createRequestId, toErrorResponse } from "@/server/errors";
import { rateLimitedResponse, readValidatedJson } from "@/server/http/json";
import { createMcpApiToken } from "@/server/mcp/mcp-auth";
import { assertSameOrigin } from "@/server/security/csrf";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { recordAuditEvent } from "@/server/services/audit-service";

export const dynamic = "force-dynamic";

const evalDietSchema = z.enum(["veg", "jain", "eggetarian", "nonveg"]);

const evalTokenRequestSchema = z
  .object({
    diet: evalDietSchema,
    allergens: z
      .array(z.enum(ALLERGENS))
      .max(ALLERGENS.length)
      .transform((items): Allergen[] => Array.from(new Set(items)).sort()),
    city: z
      .string()
      .trim()
      .transform((val) => val.toLowerCase())
      .pipe(z.enum(CITIES)),
    budget: z
      .number()
      .int("Budget must be a whole INR integer.")
      .min(1, "Budget must be positive.")
      .max(100_000, "Budget exceeds maximum allowed limit."),
  })
  .strict();

function mapEvalDietToInternal(
  diet: z.infer<typeof evalDietSchema>,
): DietaryType {
  return diet === "nonveg" ? "non_veg" : diet;
}

export async function POST(request: Request): Promise<NextResponse> {
  const requestId = createRequestId();

  try {
    assertSameOrigin(request);

    const ip = getClientIp(request);
    const rl = checkRateLimit(`eval:token:${ip}`, 30, 5 * 60 * 1000);
    if (!rl.allowed) {
      return rateLimitedResponse(requestId, rl.retryAfterSeconds);
    }

    const input = await readValidatedJson(request, evalTokenRequestSchema);
    const dietaryPreference = mapEvalDietToInternal(input.diet);
    const city: City = input.city;
    const defaultBudgetPaise = input.budget * 100;

    const uniqueSuffix = randomUUID();
    const evalEmail = `eval_${uniqueSuffix}@twiggygenie.eval`;
    const randomPassphrase = `Eval_${generateOpaqueToken(24)}`;
    const passwordHash = await hashPassword(randomPassphrase);

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: evalEmail,
          name: `Eval User ${uniqueSuffix.slice(0, 8)}`,
          passwordHash,
          defaultCity: city,
          dietaryPreference,
          defaultBudgetPaise,
          isDemoUser: false,
          foodMemoryConsent: false,
        },
        select: { id: true },
      });

      if (input.allergens.length > 0) {
        await tx.userAllergenExclusion.createMany({
          data: input.allergens.map((allergen) => ({
            userId: user.id,
            allergen,
          })),
        });
      }

      return user;
    }, INTERACTIVE_TX_OPTIONS);

    const mcpToken = await createMcpApiToken(
      createdUser.id,
      `Eval Harness (${dietaryPreference}/${city})`,
      1,
    );

    await recordAuditEvent({
      userId: createdUser.id,
      channel: "eval",
      action: "eval.token_created",
      outcome: "allow",
      meta: {
        city,
        dietaryPreference,
        allergenCount: input.allergens.length,
        budgetInr: input.budget,
      },
    });

    return NextResponse.json(
      { token: mcpToken.rawToken },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
          "X-Request-Id": requestId,
        },
      },
    );
  } catch (error) {
    return toErrorResponse(error, requestId);
  }
}
