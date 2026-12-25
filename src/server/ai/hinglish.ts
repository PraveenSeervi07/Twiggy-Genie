import { CITIES, ALLERGENS, type Allergen, type City, type DietaryType } from "@/lib/domain/catalog";

export type ConversationLanguage = "english" | "hinglish" | "devanagari";

export interface PriorTurnItemRef {
  dishId: string;
  dishName: string;
  restaurantSlug: string;
  restaurantName: string;
  pricePaise: number;
  dietaryType: string;
}

export interface PriorTurnContext {
  city?: City;
  dietaryType?: DietaryType;
  excludeAllergens: Allergen[];
  maxPriceInr?: number;
  query?: string;
  suggestedItems: PriorTurnItemRef[];
  lastRestaurantSlug?: string;
  lastRestaurantName?: string;
}

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

const HINGLISH_MARKERS = new RegExp(
  `\\b(${[
    "yaar|mujhe|mujhko|humko|chahiye|chaahiye|chahie|karo|kardo|kar do|dikhao|dikha|batao|bata",
    "ismein|isme|usmein|usme|uska|uski|pehle|pahle|wala|wali|wale|bilkul|nahi|nahin|mat|bina",
    "ke andar|se kam|ke aaspaas|tak|rupaye|rupaiye|rupee|accha|achha|achhe|badiya|badhiya|mast",
    "koi|kaunsa|kaunsi|kitna|kitne|khana|khane|khila|daal do|daaldo|hatao|badhao|kam kar",
    "abhi|thoda|kuch|bhai|dost|sirf|veg wala|nonveg wala|ek plate|do plate|mera|meri",
  ].join("|")})\\b`,
  "i",
);

const DEVANAGARI_DIGIT_MAP: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

const DEVANAGARI_PHRASE_REPLACEMENTS: ReadonlyArray<[RegExp, string]> = [
  [/बेंगलुरु|बंगलौर|बंगलुरु/g, " bengaluru "],
  [/मुंबई|बंबई/g, " mumbai "],
  [/नई\s*दिल्ली|दिल्ली/g, " delhi "],
  [/हैदराबाद/g, " hyderabad "],
  [/चेन्नई|मद्रास/g, " chennai "],
  [/पुणे|पूना/g, " pune "],
  [/जैन/g, " jain "],
  [/शाकाहारी|शुद्ध\s*शाकाहारी|वेज/g, " veg "],
  [/मांसाहारी|नॉनवेज|नॉन-वेज/g, " non-veg "],
  [/अंडा\s*खाने|एगेटेरियन/g, " eggetarian "],
  [/प्याज\s*(?:और|व)?\s*लहसुन|लहसुन\s*(?:और|व)?\s*प्याज/g, " onion garlic "],
  [/प्याज/g, " onion "],
  [/लहसुन/g, " garlic "],
  [/बिना|रहित|बिल्कुल\s*नहीं|नहीं\s*चाहिए/g, " without "],
  [/मूंगफली|मूँगफली/g, " peanuts "],
  [/दूध|डेयरी|पनीर|घी|दही/g, " dairy "],
  [/काजू|बादाम|अखरोट|पिस्ता/g, " tree nuts "],
  [/गेहूं|ग्लूटेन/g, " gluten "],
  [/अंडे|अंडा/g, " eggs "],
  [/मछली/g, " fish "],
  [/सरसों/g, " mustard "],
  [/तिल/g, " sesame "],
  [/डोसा/g, " dosa "],
  [/बिरयानी/g, " biryani "],
  [/थाली/g, " thali "],
  [/खिचड़ी/g, " khichdi "],
  [/इडली/g, " idli "],
  [/पोंगल/g, " pongal "],
  [/पनीर/g, " paneer "],
  [/चिकन/g, " chicken "],
  [/कॉफी|काफी/g, " coffee "],
  [/बर्गर/g, " burger "],
  [/पिज़्ज़ा|पिज्जा/g, " pizza "],
  [/रेस्टोरेंट|रेस्तरां|होटल/g, " restaurants "],
  [/मेनू|मेन्यू/g, " menu "],
  [/दिखाओ|बताओ|सुझाओ|सजेस्ट/g, " show recommend "],
  [/कार्ट|बैग|टोकरी/g, " cart "],
  [/डाल\s*दो|डालो|जोड़ो|ऐड\s*करो|ऐड\s*कर\s*दो/g, " add cart "],
  [/प्रीव्यू|चेकआउट|बिल/g, " preview "],
  [/ट्रैक|स्टेटस|कहाँ\s*है/g, " track status "],
  [/कैंसल|रद्द/g, " cancel "],
  [/बजट/g, " budget "],
  [/के\s*अंदर|से\s*कम|तक|रुपये|रुपए/g, " under "],
  [/पहला|पहले\s*वाला/g, " first "],
  [/दूसरा|दूसरे\s*वाला/g, " second "],
  [/तीसरा|तीसरे\s*वाला/g, " third "],
  [/कम\s*तीखा|हल्का\s*मसाला/g, " mild spice "],
  [/तीखा|मसालेदार/g, " spicy "],
];

const ROMAN_HINGLISH_REPLACEMENTS: ReadonlyArray<[RegExp, string]> = [
  [/\b(?:kardo|kar\s+do|kar\s+de|kijiye|kariye)\b/gi, " set "],
  [/\b(?:daaldo|daal\s+do|dal\s+do|jod\s+do|add\s+kar\s+do|add\s+karo)\b/gi, " add "],
  [/\b(?:dikhao|dikha\s+do|batao|bata\s+do|suggest\s+karo)\b/gi, " show recommend "],
  [/\b(?:ke\s+andar|ke\s+neeche|se\s+kam|ke\s+paas|tak)\b/gi, " under "],
  [/\b(?:bilkul\s+nahi|bilkul\s+nahin|nahi\s+chahiye|mat\s+dalna|hata\s+ke)\b/gi, " without "],
  [/\b(?:bina|bagair)\b/gi, " without "],
  [/\b(?:pyaaz|pyaz|kanda)\b/gi, " onion "],
  [/\b(?:lehsun|lahsun|lasan)\b/gi, " garlic "],
  [/\b(?:moongphali|mungfali|shengdana)\b/gi, " peanuts "],
  [/\b(?:doodh|dudh)\b/gi, " dairy "],
  [/\b(?:kaaju|kaju)\b/gi, " cashew "],
  [/\b(?:baadaam|badam)\b/gi, " almond "],
  [/\b(?:andaa|anda|andey|ande)\b/gi, " egg "],
  [/\b(?:shakahari|shuddh\s+veg|sudh\s+veg)\b/gi, " veg "],
  [/\b(?:mansahari)\b/gi, " non-veg "],
  [/\b(?:ismein\s+se|isme\s+se|usmein\s+se|usme\s+se)\b/gi, " from previous "],
  [/\b(?:pehle\s+wala|pehla\s+wala|pahla\s+wala|first\s+wala|first\s+one)\b/gi, " first item "],
  [/\b(?:dusra\s+wala|doosra\s+wala|second\s+wala|second\s+one)\b/gi, " second item "],
  [/\b(?:teesra\s+wala|tisra\s+wala|third\s+wala|third\s+one)\b/gi, " third item "],
  [/\b(?:kam\s+teekha|kam\s+mirchi|halka\s+masala)\b/gi, " mild spice "],
  [/\b(?:zyada\s+teekha|chatpata)\b/gi, " spicy "],
];

export function detectConversationLanguage(text: string): ConversationLanguage {
  if (DEVANAGARI_REGEX.test(text)) {
    return "devanagari";
  }
  if (HINGLISH_MARKERS.test(text)) {
    return "hinglish";
  }
  return "english";
}

export function normalizeMultilingualText(raw: string): string {
  let out = raw.replace(/[०-९]/g, (digit) => DEVANAGARI_DIGIT_MAP[digit] ?? digit);

  for (const [pattern, replacement] of DEVANAGARI_PHRASE_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  for (const [pattern, replacement] of ROMAN_HINGLISH_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }

  return out.replace(/\s+/g, " ").trim();
}

export function isBudgetUpdateRequest(normalizedLower: string): boolean {
  return (
    /\b(budget|price|cap|max|limit)\b/i.test(normalizedLower) &&
    /\b(set|change|update|make|increase|raise|lower|reduce|now|instead|actually|only|kar|rakh)\b/i.test(
      normalizedLower,
    )
  ) || /^\s*(?:actually\s+)?budget\s+\d{2,5}\b/i.test(normalizedLower);
}

export function isPriorMenuReference(normalizedLower: string): boolean {
  const asksMenu = /\bmenu\b/i.test(normalizedLower);
  const refersPrior =
    /\b(previous|before|earlier|suggested|that|pehle|pahle|jo\s+|uska|uski)\b/i.test(
      normalizedLower,
    );
  return asksMenu && refersPrior;
}

export function isAddPriorItemRequest(normalizedLower: string): {
  matched: boolean;
  ordinalIndex: number;
  namedHint?: string;
} {
  const wantsAdd =
    /\badd\b/i.test(normalizedLower) &&
    /\b(cart|bag|basket|item|first|second|third|one|ek|from previous)\b/i.test(
      normalizedLower,
    );

  if (!wantsAdd) {
    return { matched: false, ordinalIndex: 0 };
  }

  let ordinalIndex = 0;
  if (/\b(second|2nd|dusra|doosra)\b/i.test(normalizedLower)) {
    ordinalIndex = 1;
  } else if (/\b(third|3rd|teesra|tisra)\b/i.test(normalizedLower)) {
    ordinalIndex = 2;
  }

  const dishHint =
    /\b(dosa|biryani|thali|paneer|idli|pongal|khichdi|prawn|fish|chicken|noodle|bowl|salad|coffee|kaapi|dal|vada|wada|uttapam|burger|pizza|tofu|kulcha|brioche|thalipeeth)\b/i.exec(
      normalizedLower,
    )?.[1];

  return {
    matched: true,
    ordinalIndex,
    ...(dishHint ? { namedHint: dishHint } : {}),
  };
}

export function isUnderspecifiedAmbiguousPrompt(params: {
  normalizedLower: string;
  city?: City;
  defaultCity: string | null;
  query?: string;
  maxPriceInr?: number;
  hasPriorContext: boolean;
}): boolean {
  const { normalizedLower, city, defaultCity, query, maxPriceInr, hasPriorContext } = params;
  if (city || defaultCity || query || maxPriceInr || hasPriorContext) {
    return false;
  }

  // User gave neither city/defaultCity, nor dish/cuisine query, nor price cap.
  return (
    normalizedLower.length < 48 &&
    /\b(food|khana|khane|eat|dinner|lunch|breakfast|suggest|recommend|order|kuch|something|hungry|bhookh)\b/i.test(
      normalizedLower,
    )
  );
}

export function extractPriorTurnContext(
  history: ReadonlyArray<{ role: "user" | "assistant"; content: string }>,
  priorCards: ReadonlyArray<{ kind: string; data: unknown }>,
): PriorTurnContext {
  const ctx: PriorTurnContext = {
    excludeAllergens: [],
    suggestedItems: [],
  };

  for (const h of history) {
    if (h.role !== "user") continue;
    const norm = normalizeMultilingualText(h.content).toLowerCase();

    for (const c of CITIES) {
      if (norm.includes(c)) ctx.city = c;
    }
    if (/\bjain\b/i.test(norm)) ctx.dietaryType = "jain";
    else if (/\beggetarian\b/i.test(norm)) ctx.dietaryType = "eggetarian";
    else if (/\bnon[- ]?veg\b/i.test(norm)) ctx.dietaryType = "non_veg";
    else if (/\bveg\b/i.test(norm)) ctx.dietaryType = "veg";

    const priceMatch = /(?:under|below|max|within|budget|<=|₹\s*|rs\.?\s*)\s*(\d{2,5})/i.exec(norm);
    if (priceMatch?.[1]) {
      const val = Number(priceMatch[1]);
      if (Number.isFinite(val) && val >= 50 && val <= 10_000) {
        ctx.maxPriceInr = val;
      }
    }

    const dishMatch = /\b(dosa|biryani|thali|paneer|idli|pongal|khichdi|prawn|fish|chicken|noodle|bowl|salad|coffee|kaapi|dal|vada|wada|uttapam|sabudana|rasam|tikka|korma|solkadhi|halwa|phirni|pizza|burger|tofu|kulcha)\b/i.exec(
      norm,
    );
    if (dishMatch?.[1]) {
      ctx.query = dishMatch[1];
    }

    for (const allergen of ALLERGENS) {
      if (
        norm.includes(allergen) &&
        /\b(without|no|exclude|avoid|allergic|free)\b/i.test(norm) &&
        !ctx.excludeAllergens.includes(allergen)
      ) {
        ctx.excludeAllergens.push(allergen);
      }
    }
  }

  // Extract latest recommended dishes & restaurants from persisted assistant cards
  for (const card of priorCards) {
    if (card.kind === "recommendations" && card.data && typeof card.data === "object") {
      const items = (card.data as { items?: unknown[] }).items;
      if (Array.isArray(items)) {
        const mapped: PriorTurnItemRef[] = [];
        for (const raw of items) {
          if (!raw || typeof raw !== "object") continue;
          const item = raw as {
            dishId?: string;
            dishName?: string;
            pricePaise?: number;
            dietaryType?: string;
            restaurant?: { slug?: string; name?: string };
          };
          if (item.dishId && item.dishName && item.restaurant?.slug && item.restaurant?.name) {
            mapped.push({
              dishId: item.dishId,
              dishName: item.dishName,
              restaurantSlug: item.restaurant.slug,
              restaurantName: item.restaurant.name,
              pricePaise: item.pricePaise ?? 0,
              dietaryType: item.dietaryType ?? "veg",
            });
          }
        }
        if (mapped.length > 0) {
          ctx.suggestedItems = mapped;
          ctx.lastRestaurantSlug = mapped[0]!.restaurantSlug;
          ctx.lastRestaurantName = mapped[0]!.restaurantName;
        }
      }
    } else if (card.kind === "restaurants" && card.data && typeof card.data === "object") {
      const items = (card.data as { items?: Array<{ slug?: string; name?: string }> }).items;
      if (Array.isArray(items) && items[0]?.slug && items[0]?.name) {
        ctx.lastRestaurantSlug = items[0].slug;
        ctx.lastRestaurantName = items[0].name;
      }
    } else if (card.kind === "menu" && card.data && typeof card.data === "object") {
      const rest = (card.data as { restaurant?: { slug?: string; name?: string } }).restaurant;
      const safeDishes = (card.data as {
        safeDishes?: Array<{ id?: string; name?: string; pricePaise?: number; dietaryType?: string }>;
      }).safeDishes;
      if (rest?.slug && rest?.name) {
        ctx.lastRestaurantSlug = rest.slug;
        ctx.lastRestaurantName = rest.name;
        if (Array.isArray(safeDishes) && safeDishes.length > 0) {
          ctx.suggestedItems = safeDishes
            .filter((d) => Boolean(d.id && d.name))
            .map((d) => ({
              dishId: d.id!,
              dishName: d.name!,
              restaurantSlug: rest.slug!,
              restaurantName: rest.name!,
              pricePaise: d.pricePaise ?? 0,
              dietaryType: d.dietaryType ?? "veg",
            }));
        }
      }
    }
  }

  return ctx;
}
