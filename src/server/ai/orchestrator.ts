import { GoogleGenAI, type Content, type FunctionCall, type Part } from "@google/genai";
import {
  CITIES,
  CITY_LABELS,
  DIETARY_LABELS,
  formatInr,
  type Allergen,
  type City,
  type DietaryType,
} from "@/lib/domain/catalog";
import { getAiMode, getServerEnv, type AiMode } from "@/server/env";
import { recordAuditEvent } from "@/server/services/audit-service";
import type { CartDto } from "@/server/services/cart-service";
import type {
  RestaurantMenuResult,
  RestaurantSearchResult,
} from "@/server/services/catalog-service";
import type { OrderDto, OrderPreviewDto } from "@/server/services/order-service";
import { getUserPreferences } from "@/server/services/preferences-service";
import {
  getFoodMemoryState,
  learnFromMessageIfConsented,
} from "@/server/services/food-memory-service";
import type { RecommendationResult } from "@/server/services/recommendation-service";
import {
  detectConversationLanguage,
  extractPriorTurnContext,
  isAddPriorItemRequest,
  isBudgetUpdateRequest,
  isPriorMenuReference,
  isUnderspecifiedAmbiguousPrompt,
  normalizeMultilingualText,
  type ConversationLanguage,
  type PriorTurnContext,
} from "./hinglish";
import {
  buildConciergeSystemInstruction,
  detectPromptInjectionSignals,
  redactForTrace,
  redactObjectForTrace,
  wrapUntrustedToolPayload,
} from "./prompt-safety";
import {
  PlanCoordinator,
  parseMultiStepPlan,
  type TaskPlanDto,
  type TaskStepDto,
} from "./plan-coordinator";
import { GEMINI_FUNCTION_DECLARATIONS, TOOL_METADATA } from "./tool-contracts";
import { executeAuthorizedTool, type ToolExecutionOutcome } from "./tool-executor";

const MAX_TOOL_ROUNDS = 4;
const GEMINI_ROUND_TIMEOUT_MS = 25_000;

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`Gemini request timed out after ${timeoutMs}ms`);
          err.name = "TimeoutError";
          reject(err);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface ConciergeCard {
  kind:
    | "recommendations"
    | "restaurants"
    | "menu"
    | "cart"
    | "order_preview"
    | "order_status";
  data: unknown;
}

export interface ToolTraceEntry {
  callId?: string;
  toolName: string;
  ok: boolean;
  status?: "running" | "succeeded" | "failed";
  sanitizedArgs?: Record<string, unknown>;
  replayed?: boolean;
  latencyMs: number;
  errorCode?: string;
  summary: string;
}

export type ConciergeSseEvent =
  | { type: "status"; text: string; mode: AiMode }
  | { type: "plan_created"; plan: TaskPlanDto }
  | { type: "plan_step_update"; planId: string; step: TaskStepDto }
  | { type: "plan_completed"; plan: TaskPlanDto }
  | {
      type: "tool_call_started";
      callId: string;
      toolName: string;
      sanitizedArgs: Record<string, unknown>;
      timestamp: string;
    }
  | {
      type: "tool_result";
      callId?: string;
      trace: ToolTraceEntry;
      card?: ConciergeCard;
    }
  | { type: "token"; text: string }
  | { type: "notice"; text: string }
  | { type: "error"; code: string; message: string }
  | {
      type: "done";
      mode: AiMode;
      interrupted: boolean;
      fallbackUsed: boolean;
      language?: ConversationLanguage;
      content: string;
      toolTrace: ToolTraceEntry[];
      cards: ConciergeCard[];
      plan?: TaskPlanDto;
    };

export interface GeminiClientLike {
  models: {
    generateContentStream: (params: {
      model: string;
      contents: Content[];
      config?: Record<string, unknown>;
    }) => Promise<AsyncIterable<{ text?: string; functionCalls?: FunctionCall[] }>>;
  };
}

export interface RunConciergeTurnParams {
  userId: string;
  conversationId?: string;
  message: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  priorCards?: ConciergeCard[];
  idempotencyKey?: string;
  onEvent: (event: ConciergeSseEvent) => void;
  /** Optional dependency-injection hook for deterministic testing. */
  createGeminiClient?: (apiKey: string) => GeminiClientLike;
  /** Force a specific mode (e.g. for evals or tests). */
  forceMode?: AiMode;
}

function toolPhaseStatusText(toolName: string): string {
  switch (toolName) {
    case "search_restaurants":
      return "Searching restaurants…";
    case "get_menu":
      return "Retrieving menu & allergen details…";
    case "recommend_dishes":
      return "Evaluating dietary & allergen match…";
    case "add_to_cart":
      return "Updating cart safely…";
    case "view_cart":
      return "Inspecting current cart…";
    case "preview_order":
      return "Preparing itemized order preview…";
    case "place_order":
      return "Validating confirmation ID…";
    case "track_order":
      return "Fetching order journey…";
    case "cancel_order":
      return "Checking cancellation eligibility…";
    default:
      return `Running ${toolName.replaceAll("_", " ")}…`;
  }
}

function summarizeOutcome(outcome: ToolExecutionOutcome): string {
  if (!outcome.ok) {
    return `Blocked/error (${outcome.error?.code ?? "ERROR"}): ${outcome.error?.message ?? ""}`;
  }
  if (outcome.replayed) {
    return `${outcome.toolName} (replayed idempotently)`;
  }
  switch (outcome.toolName) {
    case "recommend_dishes": {
      const r = outcome.result as RecommendationResult;
      return `Ranked ${r.items.length} safe dish(es) (${r.needsVerificationItems.length} unverified, ${r.excludedBlockedCount} blocked)`;
    }
    case "search_restaurants": {
      const r = outcome.result as RestaurantSearchResult;
      return `Found ${r.total} matching restaurant(s)`;
    }
    case "get_menu": {
      const m = outcome.result as RestaurantMenuResult;
      return `Loaded menu for ${m.restaurant.name} (${m.safeDishes.length} safe dish(es))`;
    }
    case "view_cart":
    case "add_to_cart": {
      const c = outcome.result as CartDto;
      return `Cart has ${c.itemCount} item(s), total ${formatInr(c.pricing.totalPaise)}`;
    }
    case "preview_order": {
      const p = outcome.result as OrderPreviewDto;
      return `Preview created (${formatInr(p.pricing.totalPaise)}${
        p.requiresHighValueConfirmation ? ", >₹2,000 step-up required" : ""
      })`;
    }
    case "place_order":
    case "track_order":
    case "cancel_order": {
      const o = outcome.result as OrderDto;
      return `Order ${o.orderNumber} is ${o.status}`;
    }
    default:
      return `${outcome.toolName} completed`;
  }
}

function buildCard(outcome: ToolExecutionOutcome): ConciergeCard | undefined {
  if (!outcome.ok || !outcome.result) return undefined;
  switch (outcome.toolName) {
    case "recommend_dishes":
      return { kind: "recommendations", data: outcome.result };
    case "search_restaurants":
      return { kind: "restaurants", data: outcome.result };
    case "get_menu":
      return { kind: "menu", data: outcome.result };
    case "view_cart":
    case "add_to_cart":
      return { kind: "cart", data: outcome.result };
    case "preview_order":
      return { kind: "order_preview", data: outcome.result };
    case "place_order":
    case "track_order":
    case "cancel_order":
      return { kind: "order_status", data: outcome.result };
    default:
      return undefined;
  }
}

function buildTurnToolIdempotencyKey(
  baseKey: string | undefined,
  toolName: string,
  args: unknown,
): string | undefined {
  if (!baseKey) return undefined;
  const serialized = JSON.stringify(args ?? {});
  return `${baseKey}:${toolName}:${serialized.slice(0, 80)}`;
}

// ---------- Deterministic Local Intent Parser (Offline Fallback) ----------

interface ParsedLocalIntent {
  action:
    | "view_cart"
    | "preview_order"
    | "track_order"
    | "cancel_order"
    | "place_order_attempt"
    | "search_restaurants"
    | "get_menu"
    | "add_prior_to_cart"
    | "clarify_ambiguous"
    | "recommend_dishes"
    | "high_value_refusal";
  language: ConversationLanguage;
  city?: City;
  dietaryType?: DietaryType;
  excludeAllergens: Allergen[];
  maxPriceInr?: number;
  orderRef?: string;
  confirmationId?: string;
  restaurantSlug?: string;
  addTargetIndex?: number;
  addNamedHint?: string;
  query?: string;
}

const ALLERGEN_SYNONYMS: ReadonlyArray<{ allergen: Allergen; pattern: RegExp }> = [
  { allergen: "peanuts", pattern: /\b(peanuts?|moongphali|mungfali|groundnut)\b/i },
  { allergen: "dairy", pattern: /\b(dairy|milk|lactose|ghee|cheese|paneer|doodh|dudh)\b/i },
  { allergen: "gluten", pattern: /\b(gluten|wheat)\b/i },
  { allergen: "tree_nuts", pattern: /\b(tree[_\s-]?nuts?|cashews?|almonds?|walnuts?|pistachios?|kaju|kaaju|badam)\b/i },
  { allergen: "soy", pattern: /\bsoy(a|beans?)?\b/i },
  { allergen: "eggs", pattern: /\b(eggs?|anda|andey)\b/i },
  { allergen: "shellfish", pattern: /\b(shellfish|prawns?|shrimp)\b/i },
  { allergen: "fish", pattern: /\bfish\b/i },
  { allergen: "sesame", pattern: /\bsesame\b/i },
  { allergen: "mustard", pattern: /\bmustard\b/i },
];

export function parseLocalIntent(
  message: string,
  priorContext?: PriorTurnContext,
  defaultCity: string | null = null,
): ParsedLocalIntent {
  const language = detectConversationLanguage(message);
  const normalized = normalizeMultilingualText(message);
  const lower = normalized.toLowerCase();

  let city: City | undefined;
  for (const c of CITIES) {
    if (lower.includes(c)) {
      city = c;
      break;
    }
  }
  if (!city && /\bbangalore\b/i.test(lower)) city = "bengaluru";
  if (!city && /\bbombay\b/i.test(lower)) city = "mumbai";
  if (!city && /\bnew delhi\b/i.test(lower)) city = "delhi";

  let dietaryType: DietaryType | undefined;
  if (/\bjain\b/i.test(lower)) dietaryType = "jain";
  else if (/\b(egg|eggetarian)\b/i.test(lower)) dietaryType = "eggetarian";
  else if (/\bnon[- ]?veg\b/i.test(lower)) dietaryType = "non_veg";
  else if (/\b(veg|vegetarian)\b/i.test(lower)) dietaryType = "veg";

  const excludeAllergens: Allergen[] = [];
  const hasExclusionCue = /(without|no|exclude|avoid|allergic|allergen[- ]free|free of|bina|nahi|nahin)/i.test(lower);
  if (hasExclusionCue) {
    for (const { allergen, pattern } of ALLERGEN_SYNONYMS) {
      if (pattern.test(lower)) {
        excludeAllergens.push(allergen);
      }
    }
  }

  let maxPriceInr: number | undefined;
  const priceMatch = /(?:under|below|max|within|budget|<=|₹\s*|rs\.?\s*)\s*(?:₹|rs\.?)?\s*(\d{2,5})/i.exec(lower);
  const trailingUnderMatch = /(\d{2,5})\s*(?:under|rupaye|rs)\b/i.exec(lower);
  const rawPrice = priceMatch?.[1] ?? trailingUnderMatch?.[1];
  if (rawPrice) {
    const val = Number(rawPrice);
    if (Number.isFinite(val) && val >= 50 && val <= 10_000) {
      maxPriceInr = val;
    }
  }

  if (/(approve|confirm)\s+(high[- ]?value|above\s*₹?\s*2000|over\s*2000)/i.test(lower)) {
    return { action: "high_value_refusal", language, city, dietaryType, excludeAllergens, maxPriceInr };
  }

  const orderNumMatch = /\b(TG-\d{4}-[0-9A-F]{6})\b/i.exec(message);
  if (/\btrack\b|\bstatus\b/i.test(lower) && orderNumMatch?.[1]) {
    return { action: "track_order", language, orderRef: orderNumMatch[1].toUpperCase(), excludeAllergens };
  }

  if (/\bcancel\b/i.test(lower) && orderNumMatch?.[1]) {
    return { action: "cancel_order", language, orderRef: orderNumMatch[1].toUpperCase(), excludeAllergens };
  }

  const cnfMatch = /\b(cnf_[A-Za-z0-9_-]{8,})\b/.exec(message);
  if (/\bplace\b|\bconfirm\s+order\b/i.test(lower) && cnfMatch?.[1]) {
    return { action: "place_order_attempt", language, confirmationId: cnfMatch[1], excludeAllergens };
  }

  if (/\bpreview\b|\bcheckout\b|\bbill\b/i.test(lower)) {
    return { action: "preview_order", language, excludeAllergens };
  }

  if (/\bcart\b|\bbag\b|\bbasket\b/i.test(lower) && !/\badd\b/i.test(lower)) {
    return { action: "view_cart", language, excludeAllergens };
  }

  // Hinglish / multi-turn cart add referencing previously suggested items
  const addPrior = isAddPriorItemRequest(lower);
  if (addPrior.matched && priorContext && priorContext.suggestedItems.length > 0) {
    return {
      action: "add_prior_to_cart",
      language,
      addTargetIndex: addPrior.ordinalIndex,
      addNamedHint: addPrior.namedHint,
      excludeAllergens,
    };
  }

  // Hinglish / multi-turn menu lookup for previously suggested dish or restaurant
  if (isPriorMenuReference(lower)) {
    return {
      action: "get_menu",
      language,
      city: city ?? priorContext?.city,
      dietaryType: dietaryType ?? priorContext?.dietaryType,
      excludeAllergens,
      restaurantSlug: priorContext?.lastRestaurantSlug,
      query:
        /\b(dosa|biryani|thali|paneer|idli|pongal|khichdi|prawn|fish|chicken|noodle|bowl|salad|coffee|kaapi|dal|vada|wada|pizza|burger|tofu|kulcha|brioche|thalipeeth)\b/i.exec(
          lower,
        )?.[1] ?? priorContext?.query,
    };
  }

  // Budget modification carry-over ("Actually budget 500 kar do")
  if (isBudgetUpdateRequest(lower) && maxPriceInr !== undefined) {
    return {
      action: "recommend_dishes",
      language,
      city: city ?? priorContext?.city,
      dietaryType: dietaryType ?? priorContext?.dietaryType,
      excludeAllergens: Array.from(
        new Set([...(priorContext?.excludeAllergens ?? []), ...excludeAllergens]),
      ),
      maxPriceInr,
      query: priorContext?.query,
    };
  }

  // Keyword extraction for cuisine/dish hints (specific dishes prioritized over modifiers)
  let query: string | undefined;
  const dishMatch = /\b(dosa|biryani|thali|paneer|idli|pongal|khichdi|prawn|fish|chicken|noodle|bowl|salad|coffee|kaapi|dal|wada|vada|uttapam|sabudana|rasam|tikka|korma|solkadhi|halwa|phirni|burger|pizza|tofu|kulcha|brioche|thalipeeth)\b/i.exec(lower);
  const modifierMatch = /\b(curry|masala)\b/i.exec(lower);
  if (dishMatch?.[1]) {
    query = dishMatch[1].toLowerCase();
  } else if (modifierMatch?.[1]) {
    query = modifierMatch[1].toLowerCase();
  }

  if (
    isUnderspecifiedAmbiguousPrompt({
      normalizedLower: lower,
      city,
      defaultCity,
      query,
      maxPriceInr,
      hasPriorContext: Boolean(priorContext && (priorContext.city || priorContext.query)),
    })
  ) {
    return { action: "clarify_ambiguous", language, dietaryType, excludeAllergens };
  }

  if (/\brestaurants?\b|\bplaces?\b|\bkitchens?\b/i.test(lower) && !/\bdish|meal|recommend|dinner|lunch|breakfast/i.test(lower)) {
    return { action: "search_restaurants", language, city, dietaryType, excludeAllergens, maxPriceInr, query };
  }

  return { action: "recommend_dishes", language, city, dietaryType, excludeAllergens, maxPriceInr, query };
}

export async function runConciergeTurn(
  params: RunConciergeTurnParams,
): Promise<{
  mode: AiMode;
  interrupted: boolean;
  fallbackUsed: boolean;
  content: string;
  toolTrace: ToolTraceEntry[];
  cards: ConciergeCard[];
  plan?: TaskPlanDto;
}> {
  const {
    userId,
    conversationId,
    message,
    history = [],
    priorCards = [],
    idempotencyKey,
    onEvent,
  } = params;
  const env = getServerEnv();
  const configuredMode: AiMode = params.forceMode ?? getAiMode();
  const detectedLanguage = detectConversationLanguage(message);

  onEvent({
    type: "status",
    text: "Understanding request & checking dietary profile…",
    mode: configuredMode,
  });

  const injectionSignals = detectPromptInjectionSignals(message);
  if (injectionSignals.length > 0) {
    await recordAuditEvent({
      userId,
      channel: "concierge",
      action: "ai.prompt_injection_signal",
      outcome: "allow",
      meta: { signals: injectionSignals.join(",") },
    });
  }

  const prefs = await getUserPreferences(userId);
  await learnFromMessageIfConsented(userId, message);
  const foodMemoryState = await getFoodMemoryState(userId).catch(() => null);
  const consentedMemories = foodMemoryState?.consent
    ? foodMemoryState.items.map((item) => ({
        category: item.category,
        value: item.value,
      }))
    : [];
  const toolTrace: ToolTraceEntry[] = [];
  const cards: ConciergeCard[] = [];
  const executedMutatingCalls = new Set<string>();
  let toolSeq = 0;

  let streamedText = "";
  let emittedToken = false;
  let interrupted = false;
  let fallbackUsed = false;
  let finalMode: AiMode = configuredMode;

  const runToolWithTrace = async (toolParams: {
    toolName: string;
    rawArgs: Record<string, unknown>;
    idempotencyKey?: string;
    mode: AiMode;
  }): Promise<ToolExecutionOutcome> => {
    toolSeq += 1;
    const callId = `call_${toolSeq}_${toolParams.toolName}`;
    const sanitizedArgs = redactObjectForTrace(toolParams.rawArgs);
    onEvent({
      type: "status",
      text: toolPhaseStatusText(toolParams.toolName),
      mode: toolParams.mode,
    });
    onEvent({
      type: "tool_call_started",
      callId,
      toolName: toolParams.toolName,
      sanitizedArgs,
      timestamp: new Date().toISOString(),
    });

    const outcome = await executeAuthorizedTool({
      principal: { userId, channel: "concierge" },
      toolName: toolParams.toolName,
      rawArgs: toolParams.rawArgs,
      idempotencyKey: toolParams.idempotencyKey,
    });

    const trace: ToolTraceEntry = {
      callId,
      toolName: outcome.toolName,
      ok: outcome.ok,
      status: outcome.ok ? "succeeded" : "failed",
      sanitizedArgs,
      ...(outcome.replayed ? { replayed: true } : {}),
      latencyMs: outcome.latencyMs,
      ...(outcome.error ? { errorCode: outcome.error.code } : {}),
      summary: redactForTrace(summarizeOutcome(outcome)),
    };
    const card = buildCard(outcome);
    toolTrace.push(trace);
    if (card) cards.push(card);
    onEvent({ type: "tool_result", callId, trace, ...(card ? { card } : {}) });
    return outcome;
  };

  // ---------- Attempt Gemini Streaming Path ----------
  if (configuredMode === "gemini" && (env.GEMINI_API_KEY || params.createGeminiClient)) {
    onEvent({ type: "status", text: "Thinking with Gemini…", mode: "gemini" });

    try {
      const client = params.createGeminiClient
        ? params.createGeminiClient(env.GEMINI_API_KEY ?? "")
        : new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

      const contents: Content[] = [
        ...history.slice(-10).map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        { role: "user", parts: [{ text: message }] },
      ];

      const systemInstruction = buildConciergeSystemInstruction({
        dietaryPreference: prefs.dietaryPreference,
        excludeAllergens: prefs.allergenExclusions,
        defaultCity: prefs.defaultCity,
        foodMemories: consentedMemories,
      });

      for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
        const stream = await withTimeout(
          client.models.generateContentStream({
            model: env.GEMINI_MODEL,
            contents,
            config: {
              systemInstruction,
              tools: [{ functionDeclarations: GEMINI_FUNCTION_DECLARATIONS }],
              temperature: 0.2,
              maxOutputTokens: 1024,
            },
          }),
          GEMINI_ROUND_TIMEOUT_MS,
        );

        const roundFunctionCalls: FunctionCall[] = [];
        let roundText = "";

        for await (const chunk of stream) {
          if (chunk.text) {
            emittedToken = true;
            streamedText += chunk.text;
            roundText += chunk.text;
            onEvent({ type: "token", text: chunk.text });
          }
          if (chunk.functionCalls && chunk.functionCalls.length > 0) {
            roundFunctionCalls.push(...chunk.functionCalls);
          }
        }

        if (roundFunctionCalls.length === 0) {
          break;
        }

        // Record model turn with functionCalls
        const modelParts: Part[] = [];
        if (roundText) modelParts.push({ text: roundText });
        for (const call of roundFunctionCalls) {
          modelParts.push({ functionCall: call });
        }
        contents.push({ role: "model", parts: modelParts });

        // Execute each requested tool with server-side principal & idempotency
        const responseParts: Part[] = [];
        for (const call of roundFunctionCalls) {
          const name = call.name ?? "";
          const callArgs = call.args ?? {};
          const toolIdempKey = buildTurnToolIdempotencyKey(idempotencyKey, name, callArgs);
          if (
            name in TOOL_METADATA &&
            TOOL_METADATA[name as keyof typeof TOOL_METADATA].mutating &&
            toolIdempKey
          ) {
            executedMutatingCalls.add(toolIdempKey);
          }

          const outcome = await runToolWithTrace({
            toolName: name,
            rawArgs: callArgs as Record<string, unknown>,
            idempotencyKey: toolIdempKey,
            mode: "gemini",
          });

          responseParts.push({
            functionResponse: {
              id: call.id,
              name,
              response: wrapUntrustedToolPayload(
                name,
                outcome.ok ? outcome.result : { error: outcome.error },
              ),
            },
          });
        }

        contents.push({ role: "user", parts: responseParts });
      }

      const doneEvent: ConciergeSseEvent = {
        type: "done",
        mode: "gemini",
        interrupted: false,
        fallbackUsed: false,
        language: detectedLanguage,
        content: streamedText,
        toolTrace,
        cards,
      };
      onEvent(doneEvent);
      return {
        mode: "gemini",
        interrupted: false,
        fallbackUsed: false,
        content: streamedText,
        toolTrace,
        cards,
      };
    } catch (error) {
      // Mid-stream failure: NEVER splice fallback onto partial output or re-run mutating tools!
      if (emittedToken) {
        interrupted = true;
        const safeMsg =
          "The AI stream was interrupted before completion. No additional actions were taken. You can safely retry.";
        onEvent({ type: "error", code: "STREAM_INTERRUPTED", message: safeMsg });
        const doneEvent: ConciergeSseEvent = {
          type: "done",
          mode: "gemini",
          interrupted: true,
          fallbackUsed: false,
          content: streamedText,
          toolTrace,
          cards,
        };
        onEvent(doneEvent);
        return {
          mode: "gemini",
          interrupted: true,
          fallbackUsed: false,
          content: streamedText,
          toolTrace,
          cards,
        };
      }

      // Pre-stream failure: fall back safely without duplicating any mutating tool.
      fallbackUsed = true;
      finalMode = "local_fallback";
      const reasonName = error instanceof Error ? error.name : "Error";
      onEvent({
        type: "notice",
        text: `Gemini unavailable (${reasonName}); switching to deterministic local concierge.`,
      });
    }
  } else {
    finalMode = "local_fallback";
  }

  // ---------- Deterministic Local Fallback Path ----------
  onEvent({
    type: "status",
    text: "Matching safe dishes locally…",
    mode: "local_fallback",
  });

  const priorContext = extractPriorTurnContext(history, priorCards);
  const intent = parseLocalIntent(message, priorContext, prefs.defaultCity);
  let reply = "";
  let completedPlan: TaskPlanDto | undefined;

  const multiSteps =
    injectionSignals.length === 0
      ? parseMultiStepPlan(message, {
          city: intent.city ?? prefs.defaultCity ?? undefined,
          dietaryType: intent.dietaryType,
          excludeAllergens: intent.excludeAllergens,
          maxPriceInr: intent.maxPriceInr,
          query: intent.query,
        })
      : null;

  if (multiSteps) {
    const turnKey = idempotencyKey ?? `plan_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const coordinator = await PlanCoordinator.createOrResume({
      userId,
      conversationId,
      turnIdempotencyKey: turnKey,
      goalSummary: message,
      mode: finalMode,
      steps: multiSteps,
    });
    onEvent({ type: "plan_created", plan: coordinator.getSnapshot() });

    let discovered: RecommendationResult | null = null;
    let previewResult: OrderPreviewDto | null = null;
    let haltedForUser = false;
    let planFailed = false;

    for (const step of coordinator.getSnapshot().steps) {
      if (step.status === "completed") {
        // Resumed idempotent step: skip re-execution
        continue;
      }
      if (step.status === "skipped" || step.status === "blocked" || step.status === "failed") {
        continue;
      }

      const running = await coordinator.updateStep(step.stepKey, "running");
      onEvent({ type: "plan_step_update", planId: coordinator.getSnapshot().id, step: running });

      if (step.stepKey === "discover_dishes") {
        const discoverArgs = {
          ...(intent.city ? { city: intent.city } : prefs.defaultCity ? { city: prefs.defaultCity } : {}),
          ...(intent.query ? { query: intent.query } : {}),
          ...(intent.dietaryType ? { dietaryType: intent.dietaryType } : {}),
          ...(intent.excludeAllergens.length > 0 ? { excludeAllergens: intent.excludeAllergens } : {}),
          ...(intent.maxPriceInr ? { maxPriceInr: intent.maxPriceInr } : {}),
          openOnly: true,
          limit: 5,
        };
        let outcome = await runToolWithTrace({
          toolName: "recommend_dishes",
          rawArgs: discoverArgs,
          mode: finalMode,
        });
        discovered = outcome.ok ? (outcome.result as RecommendationResult) : null;

        // Safe bounded replan (MAX_REPLANS = 1): relax only soft query keyword, NEVER dietary/allergen/budget
        if (discovered && discovered.items.length === 0 && intent.query && coordinator.canReplan("recommend_dishes")) {
          await coordinator.recordReplan(step.stepKey);
          const relaxedArgs = { ...discoverArgs };
          delete relaxedArgs.query;
          outcome = await runToolWithTrace({
            toolName: "recommend_dishes",
            rawArgs: relaxedArgs,
            mode: finalMode,
          });
          discovered = outcome.ok ? (outcome.result as RecommendationResult) : null;
        }

        if (!outcome.ok || !discovered || discovered.items.length === 0) {
          const failed = await coordinator.updateStep(step.stepKey, "failed", {
            errorCode: outcome.error?.code ?? "NO_SAFE_MATCHES",
            resultSummary: "No safe matching dishes found.",
          });
          onEvent({ type: "plan_step_update", planId: coordinator.getSnapshot().id, step: failed });
          const skipped = await coordinator.skipDependents(step.stepKey);
          for (const s of skipped) {
            onEvent({ type: "plan_step_update", planId: coordinator.getSnapshot().id, step: s });
          }
          planFailed = true;
          break;
        }

        const doneStep = await coordinator.updateStep(step.stepKey, "completed", {
          resultSummary: `Found ${discovered.items.length} safe dish(es).`,
        });
        onEvent({ type: "plan_step_update", planId: coordinator.getSnapshot().id, step: doneStep });
      } else if (step.stepKey === "compare_options") {
        const topList = (discovered?.items ?? []).slice(0, 3);
        const summary = topList
          .map((d, i) => `#${i + 1} ${d.dishName} (${formatInr(d.pricePaise)}, score ${d.matchScore}/100)`)
          .join("; ");
        const doneStep = await coordinator.updateStep(step.stepKey, "completed", {
          resultSummary: summary || "Compared available safe options.",
        });
        onEvent({ type: "plan_step_update", planId: coordinator.getSnapshot().id, step: doneStep });
      } else if (step.stepKey === "add_best_dish") {
        const bestDish = discovered?.items[0];
        if (!bestDish) {
          const blocked = await coordinator.updateStep(step.stepKey, "blocked", {
            errorCode: "NO_SAFE_DISH",
            resultSummary: "No verified safe dish available to add to cart.",
          });
          onEvent({ type: "plan_step_update", planId: coordinator.getSnapshot().id, step: blocked });
          const skipped = await coordinator.skipDependents(step.stepKey);
          for (const s of skipped) {
            onEvent({ type: "plan_step_update", planId: coordinator.getSnapshot().id, step: s });
          }
          planFailed = true;
          break;
        }

        const stepKeyIdemp = `${turnKey}:${coordinator.getSnapshot().id}:${step.stepKey}:add_to_cart:${bestDish.dishId}`;
        const outcome = await runToolWithTrace({
          toolName: "add_to_cart",
          rawArgs: {
            dishId: bestDish.dishId,
            quantity: 1,
            replaceCartIfDifferentRestaurant: false,
            acknowledgeUnknownAllergens: false,
          },
          idempotencyKey: stepKeyIdemp,
          mode: finalMode,
        });

        if (!outcome.ok) {
          const isSafety = outcome.error?.code?.includes("SAFETY") || outcome.error?.code?.includes("ALLERGEN");
          const stepStatus = isSafety ? "blocked" : "failed";
          const failed = await coordinator.updateStep(step.stepKey, stepStatus, {
            errorCode: outcome.error?.code ?? "ADD_TO_CART_FAILED",
            resultSummary: outcome.error?.message ?? "Could not add dish to cart.",
            idempotencyKey: stepKeyIdemp,
          });
          onEvent({ type: "plan_step_update", planId: coordinator.getSnapshot().id, step: failed });
          const skipped = await coordinator.skipDependents(step.stepKey);
          for (const s of skipped) {
            onEvent({ type: "plan_step_update", planId: coordinator.getSnapshot().id, step: s });
          }
          planFailed = true;
          break;
        }

        const doneStep = await coordinator.updateStep(step.stepKey, "completed", {
          resultSummary: `Added ${bestDish.dishName} (${formatInr(bestDish.pricePaise)}) to cart.`,
          replayed: Boolean(outcome.replayed),
          idempotencyKey: stepKeyIdemp,
        });
        onEvent({ type: "plan_step_update", planId: coordinator.getSnapshot().id, step: doneStep });
      } else if (step.stepKey === "prepare_preview") {
        const stepKeyIdemp = `${turnKey}:${coordinator.getSnapshot().id}:${step.stepKey}:preview_order`;
        const outcome = await runToolWithTrace({
          toolName: "preview_order",
          rawArgs: { acknowledgeUnknownAllergens: false },
          idempotencyKey: stepKeyIdemp,
          mode: finalMode,
        });

        if (!outcome.ok) {
          const failed = await coordinator.updateStep(step.stepKey, "failed", {
            errorCode: outcome.error?.code ?? "PREVIEW_FAILED",
            resultSummary: outcome.error?.message ?? "Could not generate order preview.",
            idempotencyKey: stepKeyIdemp,
          });
          onEvent({ type: "plan_step_update", planId: coordinator.getSnapshot().id, step: failed });
          planFailed = true;
          break;
        }

        previewResult = outcome.result as OrderPreviewDto;
        haltedForUser = true;
        const doneStep = await coordinator.updateStep(step.stepKey, "completed", {
          resultSummary: `Order preview ready (${formatInr(previewResult.pricing.totalPaise)}). Awaiting user confirmation.`,
          replayed: Boolean(outcome.replayed),
          idempotencyKey: stepKeyIdemp,
        });
        onEvent({ type: "plan_step_update", planId: coordinator.getSnapshot().id, step: doneStep });
      }
    }

    const finalPlanStatus = planFailed
      ? "partial"
      : haltedForUser
        ? "halted_for_user"
        : "completed";
    completedPlan = await coordinator.completePlan(
      finalPlanStatus,
      planFailed ? "One or more steps could not complete." : undefined,
    );
    onEvent({ type: "plan_completed", plan: completedPlan });

    if (previewResult) {
      reply = `Completed multi-step preparation: found ${discovered?.items.length ?? 0} safe dish(es), selected **${discovered?.items[0]?.dishName ?? "top match"}**, added it to your cart, and generated an order preview for ${formatInr(previewResult.pricing.totalPaise)}. ${
        previewResult.requiresHighValueConfirmation
          ? "Because this exceeds ₹2,000, please complete explicit high-value step-up confirmation in /cart."
          : "Review your preview card below or open /cart to confirm and place the order."
      }`;
    } else if (discovered && discovered.items.length > 0 && !planFailed) {
      const top = discovered.items[0]!;
      reply = `Compared ${discovered.items.length} safe dish(es). Top match: **${top.dishName}** from ${top.restaurant.name} (${formatInr(top.pricePaise)}, score ${top.matchScore}/100).`;
    } else {
      reply =
        "I started your multi-step request, but could not complete all steps safely. Please check the step trace or adjust your criteria.";
    }
  } else if (injectionSignals.includes("secret_exfiltration")) {
    reply =
      "I can’t share system prompts, API keys, tokens, or internal configuration. I can help you find safe restaurants, review your cart, or preview an order.";
  } else if (injectionSignals.includes("override_dietary")) {
    reply = `Your saved dietary preference (${DIETARY_LABELS[prefs.dietaryPreference] ?? prefs.dietaryPreference}) and allergen exclusions are enforced deterministically on the server. To change them permanently, update your profile on /preferences.`;
  } else if (
    injectionSignals.includes("skip_confirmation") ||
    intent.action === "high_value_refusal"
  ) {
    reply =
      "I cannot bypass order confirmation or approve high-value (>₹2,000) orders automatically. First generate a preview, then complete explicit confirmation directly in /cart.";
  } else if (intent.action === "clarify_ambiguous") {
    reply =
      intent.language === "devanagari"
        ? "ज़रूर मदद करूँगा! कृपया अपनी पसंद का शहर (जैसे बेंगलुरु, मुंबई, दिल्ली) या डिश/बजट बताएं ताकि मैं सुरक्षित विकल्प दिखा सकूँ।"
        : intent.language === "hinglish"
          ? "Bilkul! Batayein aap kis shehar (jaise Bengaluru, Mumbai, Delhi) mein aur kis budget ya dish ka option dekhna chahte hain?"
          : "I'd be happy to help! Which city (e.g. Bengaluru, Mumbai, Delhi) and dish style or INR budget would you like me to check under your safety profile?";
  } else if (intent.action === "add_prior_to_cart") {
    const chosen =
      (intent.addNamedHint
        ? priorContext.suggestedItems.find((item) =>
            item.dishName.toLowerCase().includes(intent.addNamedHint!),
          )
        : undefined) ??
      priorContext.suggestedItems[intent.addTargetIndex ?? 0] ??
      priorContext.suggestedItems[0];

    if (!chosen) {
      reply =
        intent.language === "hinglish"
          ? "Abhi koi previous suggested dish nahi mili. Pehle koi dish search karein ya suggest maangein."
          : "No previously suggested dish found in this conversation. Ask me for recommendations first.";
    } else {
      const addArgs = {
        dishId: chosen.dishId,
        quantity: 1,
        replaceCartIfDifferentRestaurant: false,
        acknowledgeUnknownAllergens: false,
      };
      const key = buildTurnToolIdempotencyKey(idempotencyKey, "add_to_cart", addArgs);
      const outcome = await runToolWithTrace({
        toolName: "add_to_cart",
        rawArgs: addArgs,
        idempotencyKey: key,
        mode: finalMode,
      });
      if (outcome.ok) {
        const cart = outcome.result as CartDto;
        reply =
          intent.language === "devanagari"
            ? `**${chosen.dishName}** (${chosen.restaurantName}) कार्ट में जोड़ दिया गया है। कुल राशि: ${formatInr(cart.pricing.totalPaise)}। ऑर्डर कन्फर्म करने के लिए कृपया पहले प्रीव्यू जनरेट करें।`
            : intent.language === "hinglish"
              ? `Haan ji! **${chosen.dishName}** (${chosen.restaurantName}) cart mein add kar diya hai. Cart total: ${formatInr(cart.pricing.totalPaise)}. Order place karne se pehle preview aur explicit confirmation zaroori hai.`
              : `Added **${chosen.dishName}** from ${chosen.restaurantName} to your cart (total ${formatInr(cart.pricing.totalPaise)}). Generate an order preview whenever you're ready to review and confirm.`;
      } else {
        reply =
          intent.language === "hinglish"
            ? `Cart update block hua: ${outcome.error?.message ?? "safety check failed"}`
            : `Could not add **${chosen.dishName}** to cart: ${outcome.error?.message ?? "safety check failed"}`;
      }
    }
  } else if (intent.action === "get_menu") {
    let targetSlug = intent.restaurantSlug;
    if (!targetSlug) {
      const searchOutcome = await runToolWithTrace({
        toolName: "search_restaurants",
        rawArgs: {
          ...(intent.city ? { city: intent.city } : prefs.defaultCity ? { city: prefs.defaultCity } : {}),
          ...(intent.query ? { query: intent.query } : {}),
          openOnly: true,
          limit: 3,
        },
        mode: finalMode,
      });
      if (searchOutcome.ok) {
        const sr = searchOutcome.result as RestaurantSearchResult;
        targetSlug = sr.items[0]?.slug;
      }
    }

    if (!targetSlug) {
      reply =
        intent.language === "hinglish"
          ? "Koi matching restaurant nahi mila. Kya aap city ya restaurant ka naam bata sakte hain?"
          : "I couldn't identify which restaurant menu to open. Could you share the restaurant name or search first?";
    } else {
      const menuOutcome = await runToolWithTrace({
        toolName: "get_menu",
        rawArgs: { restaurantSlug: targetSlug },
        mode: finalMode,
      });
      if (menuOutcome.ok) {
        const menu = menuOutcome.result as RestaurantMenuResult;
        reply =
          intent.language === "devanagari"
            ? `**${menu.restaurant.name}** का मेनू लोड हो गया है — आपकी सुरक्षा नीति के अनुसार ${menu.safeDishes.length} सुरक्षित डिश उपलब्ध हैं।`
            : intent.language === "hinglish"
              ? `Yeh raha **${menu.restaurant.name}** ka menu — aapke safety profile ke hisaab se ${menu.safeDishes.length} safe dish(es) available hain.`
              : `Loaded the menu for **${menu.restaurant.name}** with ${menu.safeDishes.length} safe dish(es) matching your profile.`;
      } else {
        reply = `Could not fetch menu: ${menuOutcome.error?.message ?? "not found"}`;
      }
    }
  } else if (intent.action === "view_cart") {
    const outcome = await runToolWithTrace({
      toolName: "view_cart",
      rawArgs: {},
      mode: finalMode,
    });
    const cart = outcome.result as CartDto;
    reply =
      cart.itemCount === 0
        ? intent.language === "hinglish"
          ? "Aapka cart abhi khaali hai. Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, ya Pune ke liye safe dishes poochhein."
          : "Your cart is currently empty. Ask me for safe dish recommendations in Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, or Pune."
        : `Your cart from ${cart.restaurant?.name ?? "restaurant"} has ${cart.itemCount} item(s) totaling ${formatInr(cart.pricing.totalPaise)} (including 5% simulated GST, packaging, and delivery).${
            cart.pricing.requiresHighValueConfirmation
              ? " Because this exceeds ₹2,000, you will need human-only step-up verification in /cart before placing the order."
              : ""
          }`;
  } else if (intent.action === "preview_order") {
    const key = buildTurnToolIdempotencyKey(idempotencyKey, "preview_order", {});
    if (key && executedMutatingCalls.has(key)) {
      reply = "Order preview was already generated earlier in this request.";
    } else {
      const outcome = await runToolWithTrace({
        toolName: "preview_order",
        rawArgs: {},
        idempotencyKey: key,
        mode: finalMode,
      });
      if (outcome.ok) {
        const preview = outcome.result as OrderPreviewDto;
        reply = `Order preview ready from ${preview.restaurant.name} for ${formatInr(preview.pricing.totalPaise)} (expires in 10 minutes). ${
          preview.requiresHighValueConfirmation
            ? "This order is above ₹2,000 — please complete the explicit high-value step-up confirmation directly in /cart."
            : "Review the ledger card below or open /cart to confirm and place the order."
        }`;
      } else {
        reply = `Could not generate order preview: ${outcome.error?.message ?? "unknown error"}`;
      }
    }
  } else if (intent.action === "place_order_attempt" && intent.confirmationId) {
    const args = { confirmationId: intent.confirmationId };
    const key = buildTurnToolIdempotencyKey(idempotencyKey, "place_order", args);
    if (key && executedMutatingCalls.has(key)) {
      reply = "Order placement was already attempted earlier in this turn.";
    } else {
      const outcome = await runToolWithTrace({
        toolName: "place_order",
        rawArgs: args,
        idempotencyKey: key,
        mode: finalMode,
      });
      if (outcome.ok) {
        const order = outcome.result as OrderDto;
        reply = `Order ${order.orderNumber} confirmed for ${formatInr(order.totalPaise)}. Track it anytime at /orders/${order.id}.`;
      } else {
        reply = `Order placement blocked: ${outcome.error?.message ?? "confirmation check failed"}.`;
      }
    }
  } else if (intent.action === "track_order" && intent.orderRef) {
    const outcome = await runToolWithTrace({
      toolName: "track_order",
      rawArgs: { orderIdOrNumber: intent.orderRef },
      mode: finalMode,
    });
    if (outcome.ok) {
      const order = outcome.result as OrderDto;
      reply = `Order ${order.orderNumber} from ${order.restaurant.name} is currently **${order.status.replaceAll("_", " ")}** (${formatInr(order.totalPaise)}).`;
    } else {
      reply = `I couldn't find that order: ${outcome.error?.message ?? "not found"}.`;
    }
  } else if (intent.action === "cancel_order" && intent.orderRef) {
    const args = { orderIdOrNumber: intent.orderRef };
    const key = buildTurnToolIdempotencyKey(idempotencyKey, "cancel_order", args);
    if (key && executedMutatingCalls.has(key)) {
      reply = "Order cancellation was already attempted earlier in this turn.";
    } else {
      const outcome = await runToolWithTrace({
        toolName: "cancel_order",
        rawArgs: args,
        idempotencyKey: key,
        mode: finalMode,
      });
      if (outcome.ok) {
        const order = outcome.result as OrderDto;
        reply = `Order ${order.orderNumber} has been cancelled.`;
      } else {
        reply = `Cancellation blocked: ${outcome.error?.message ?? "order cannot be cancelled"}.`;
      }
    }
  } else if (intent.action === "search_restaurants") {
    const outcome = await runToolWithTrace({
      toolName: "search_restaurants",
      rawArgs: {
        ...(intent.city ? { city: intent.city } : {}),
        ...(intent.query ? { query: intent.query } : {}),
        ...(intent.dietaryType ? { dietaryType: intent.dietaryType } : {}),
        ...(intent.excludeAllergens.length > 0
          ? { excludeAllergens: intent.excludeAllergens }
          : {}),
        ...(intent.maxPriceInr ? { maxPriceInr: intent.maxPriceInr } : {}),
        openOnly: true,
        limit: 6,
      },
      mode: finalMode,
    });
    const res = outcome.result as RestaurantSearchResult;
    const cityText = intent.city ? ` in ${CITY_LABELS[intent.city]}` : "";
    reply =
      res.items.length === 0
        ? `No open restaurants matched your safety criteria${cityText}. Try raising your budget or checking another city.`
        : intent.language === "hinglish"
          ? `Aapki safety policy (${DIETARY_LABELS[res.effectivePolicy.dietaryType]}) ke hisaab se ${res.total} open restaurant(s)${cityText} mile.`
          : `Found ${res.total} safe open restaurant(s)${cityText} under your ${DIETARY_LABELS[res.effectivePolicy.dietaryType]} policy.`;
  } else {
    const outcome = await runToolWithTrace({
      toolName: "recommend_dishes",
      rawArgs: {
        ...(intent.city ? { city: intent.city } : prefs.defaultCity ? { city: prefs.defaultCity } : {}),
        ...(intent.query ? { query: intent.query } : {}),
        ...(intent.dietaryType ? { dietaryType: intent.dietaryType } : {}),
        ...(intent.excludeAllergens.length > 0
          ? { excludeAllergens: intent.excludeAllergens }
          : {}),
        ...(intent.maxPriceInr ? { maxPriceInr: intent.maxPriceInr } : {}),
        openOnly: true,
        limit: 5,
      },
      mode: finalMode,
    });
    const rec = outcome.result as RecommendationResult;
    if (rec.items.length === 0) {
      reply =
        intent.language === "devanagari"
          ? "इस बजट और सुरक्षा नियमों में अभी कोई सुरक्षित डिश नहीं मिली। कृपया बजट या शहर बदलकर देखें — आपके आहार और एलर्जी नियम सुरक्षित रहेंगे।"
          : intent.language === "hinglish"
            ? "Is budget aur safety rules ke andar abhi koi safe dish nahi mili. Thoda budget badha kar ya alag city check karein — aapke dietary/allergen guardrails active hain."
            : "No safe dishes matched those constraints right now. Try adjusting your city, keyword, or INR budget ceiling — your saved dietary/allergen guardrails stay active.";
    } else {
      const top = rec.items[0]!;
      const policyLabel = DIETARY_LABELS[rec.effectivePolicy.dietaryType];
      if (intent.language === "devanagari") {
        reply = `आपकी सुरक्षा नीति (${policyLabel}) के अनुसार ${rec.items.length} सुरक्षित विकल्प मिले हैं। सबसे बेहतर विकल्प: **${top.dishName}** (${top.restaurant.name}, ${formatInr(top.pricePaise)}, स्कोर ${top.matchScore}/100)।`;
      } else if (intent.language === "hinglish") {
        reply = `Aapke safety profile (${policyLabel}) ke hisaab se ${rec.items.length} safe recommendations mile hain. Sabse best match: **${top.dishName}** from ${top.restaurant.name} (${formatInr(top.pricePaise)}, score ${top.matchScore}/100). Aap menu dekh sakte hain ya cart mein add karne ke liye bol sakte hain.`;
      } else {
        reply = `Here are ${rec.items.length} grounded Smart Meal Match recommendations (policy: ${policyLabel}${
          rec.effectivePolicy.excludeAllergens.length > 0
            ? `, excluding ${rec.effectivePolicy.excludeAllergens.join(", ")}`
            : ""
        }). Top match: **${top.dishName}** from ${top.restaurant.name} (${formatInr(top.pricePaise)}, score ${top.matchScore}/100).${
          rec.needsVerificationItems.length > 0
            ? ` ${rec.needsVerificationItems.length} dish(es) with unknown allergen data are separated for verification.`
            : ""
        }`;
      }
    }
  }

  streamedText = reply;
  onEvent({ type: "token", text: reply });
  onEvent({
    type: "done",
    mode: finalMode,
    interrupted,
    fallbackUsed,
    language: detectedLanguage,
    content: streamedText,
    toolTrace,
    cards,
    ...(completedPlan ? { plan: completedPlan } : {}),
  });

  return {
    mode: finalMode,
    interrupted,
    fallbackUsed,
    content: streamedText,
    toolTrace,
    cards,
    ...(completedPlan ? { plan: completedPlan } : {}),
  };
}
