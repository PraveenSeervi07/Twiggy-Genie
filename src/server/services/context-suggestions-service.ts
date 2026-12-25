import { CITY_LABELS, type City } from "@/lib/domain/catalog";

export type MealSlot = "breakfast" | "lunch" | "evening_snacks" | "dinner" | "late_night";

export type WeatherCategory =
  | "warm_sunny"
  | "rainy_humid"
  | "cool_crisp"
  | "mild_cloudy"
  | "unavailable";

export interface CityCoordinates {
  lat: number;
  lon: number;
}

const CITY_COORDINATES: Record<City, CityCoordinates> = {
  bengaluru: { lat: 12.9716, lon: 77.5946 },
  mumbai: { lat: 19.076, lon: 72.8777 },
  delhi: { lat: 28.6139, lon: 77.209 },
  hyderabad: { lat: 17.385, lon: 78.4867 },
  chennai: { lat: 13.0827, lon: 80.2707 },
  pune: { lat: 18.5204, lon: 73.8567 },
};

export interface WeatherContext {
  available: boolean;
  source: "open_meteo" | "unavailable";
  temperatureC: number | null;
  weatherCode: number | null;
  conditionLabel: string | null;
  category: WeatherCategory;
}

export interface ContextSuggestionSummary {
  city: City | null;
  cityLabel: string;
  localHourIst: number;
  mealSlot: MealSlot;
  mealSlotLabel: string;
  weather: WeatherContext;
  suggestedTags: string[];
  headline: string;
  subheadline: string;
}

interface CachedWeatherEntry {
  expiresAt: number;
  weather: WeatherContext;
}

const WEATHER_CACHE_TTL_MS = 20 * 60 * 1000;
const weatherCache = new Map<City, CachedWeatherEntry>();

export function clearWeatherCacheForTests(): void {
  weatherCache.clear();
}

export function getIstHour(now: Date = new Date()): number {
  try {
    const formatted = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hour12: false,
    }).format(now);
    const parsed = Number(formatted);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 24) {
      return parsed % 24;
    }
  } catch {
    // Fallback to UTC+5:30 offset calculation
  }
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes() + 330;
  return Math.floor((utcMinutes / 60) % 24);
}

export function resolveMealSlot(hour: number): {
  mealSlot: MealSlot;
  label: string;
  preferredCategories: string[];
  keywords: string[];
} {
  if (hour >= 6 && hour < 11) {
    return {
      mealSlot: "breakfast",
      label: "Morning Tiffin & Breakfast",
      preferredCategories: ["starters", "beverages"],
      keywords: ["dosa", "idli", "pongal", "kaapi", "coffee", "uttapam", "brioche"],
    };
  }
  if (hour >= 11 && hour < 16) {
    return {
      mealSlot: "lunch",
      label: "Midday Lunch & Thalis",
      preferredCategories: ["combos", "rice", "mains"],
      keywords: ["thali", "biryani", "bowl", "rice", "khichdi", "salad"],
    };
  }
  if (hour >= 16 && hour < 19) {
    return {
      mealSlot: "evening_snacks",
      label: "Evening Chai & Light Plates",
      preferredCategories: ["starters", "beverages", "combos"],
      keywords: ["kaapi", "coffee", "thalipeeth", "kulcha", "vada", "dosa"],
    };
  }
  if (hour >= 19 && hour < 23) {
    return {
      mealSlot: "dinner",
      label: "Evening Dinner Table",
      preferredCategories: ["mains", "breads", "rice", "combos"],
      keywords: ["dal", "paneer", "biryani", "curry", "dosa", "khichdi", "thali"],
    };
  }
  return {
    mealSlot: "late_night",
    label: "Late-Night Comfort",
    preferredCategories: ["rice", "mains", "beverages"],
    keywords: ["khichdi", "biryani", "dosa", "bowl"],
  };
}

export function mapWmoCodeToWeather(
  weatherCode: number | null,
  temperatureC: number | null,
): { category: WeatherCategory; label: string } {
  if (weatherCode === null || temperatureC === null) {
    return { category: "unavailable", label: "Weather unavailable" };
  }
  // WMO weather interpretation codes
  if (
    (weatherCode >= 51 && weatherCode <= 67) ||
    (weatherCode >= 80 && weatherCode <= 82) ||
    weatherCode >= 95
  ) {
    return { category: "rainy_humid", label: "Rain / Showers" };
  }
  if (temperatureC >= 30) {
    return { category: "warm_sunny", label: weatherCode <= 1 ? "Warm & Sunny" : "Warm" };
  }
  if (temperatureC <= 21) {
    return { category: "cool_crisp", label: "Cool & Crisp" };
  }
  return {
    category: "mild_cloudy",
    label: weatherCode <= 1 ? "Clear & Pleasant" : "Partly Cloudy",
  };
}

export async function fetchCityWeather(
  city: City,
  options?: {
    fetchImpl?: typeof fetch;
    nowMs?: number;
  },
): Promise<WeatherContext> {
  const nowMs = options?.nowMs ?? Date.now();
  const cached = weatherCache.get(city);
  if (cached && cached.expiresAt > nowMs) {
    return cached.weather;
  }

  const coords = CITY_COORDINATES[city];
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;

  const unavailable: WeatherContext = {
    available: false,
    source: "unavailable",
    temperatureC: null,
    weatherCode: null,
    conditionLabel: null,
    category: "unavailable",
  };

  if (typeof fetchFn !== "function" || process.env.DISABLE_EXTERNAL_WEATHER === "true") {
    return unavailable;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2_500);

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,weather_code&timezone=Asia%2FKolkata`;
    const res = await fetchFn(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return unavailable;
    }

    const json = (await res.json()) as {
      current?: {
        temperature_2m?: unknown;
        weather_code?: unknown;
      };
    };

    const temp =
      typeof json.current?.temperature_2m === "number" &&
      Number.isFinite(json.current.temperature_2m)
        ? Math.round(json.current.temperature_2m * 10) / 10
        : null;
    const code =
      typeof json.current?.weather_code === "number" &&
      Number.isFinite(json.current.weather_code)
        ? Math.trunc(json.current.weather_code)
        : null;

    if (temp === null || code === null) {
      return unavailable;
    }

    const mapped = mapWmoCodeToWeather(code, temp);
    const weather: WeatherContext = {
      available: true,
      source: "open_meteo",
      temperatureC: temp,
      weatherCode: code,
      conditionLabel: mapped.label,
      category: mapped.category,
    };

    weatherCache.set(city, {
      expiresAt: nowMs + WEATHER_CACHE_TTL_MS,
      weather,
    });
    return weather;
  } catch {
    return unavailable;
  } finally {
    clearTimeout(timer);
  }
}

export async function getContextualFoodSummary(params: {
  city?: City | null;
  now?: Date;
  fetchImpl?: typeof fetch;
}): Promise<ContextSuggestionSummary> {
  const city = params.city ?? null;
  const cityLabel = city ? CITY_LABELS[city] : "Six Indian Cities";
  const localHourIst = getIstHour(params.now);
  const slot = resolveMealSlot(localHourIst);
  const weather: WeatherContext = city
    ? await fetchCityWeather(city, { fetchImpl: params.fetchImpl })
    : {
        available: false,
        source: "unavailable",
        temperatureC: null,
        weatherCode: null,
        conditionLabel: null,
        category: "unavailable",
      };

  const weatherKeywords: string[] = [];
  let weatherHeadlineSuffix = "";
  if (weather.available && weather.temperatureC !== null) {
    if (weather.category === "rainy_humid") {
      weatherKeywords.push("khichdi", "kaapi", "coffee", "rasam", "biryani");
      weatherHeadlineSuffix = ` · ${weather.temperatureC}°C (${weather.conditionLabel}) — warming comfort picks prioritized`;
    } else if (weather.category === "warm_sunny") {
      weatherKeywords.push("bowl", "salad", "noodle", "solkadhi", "rice");
      weatherHeadlineSuffix = ` · ${weather.temperatureC}°C (${weather.conditionLabel}) — lighter bowls & coolers surfaced`;
    } else if (weather.category === "cool_crisp") {
      weatherKeywords.push("dal", "pongal", "dosa", "kaapi", "curry");
      weatherHeadlineSuffix = ` · ${weather.temperatureC}°C (${weather.conditionLabel}) — hot tiffin & slow-cooked plates`;
    } else {
      weatherHeadlineSuffix = ` · ${weather.temperatureC}°C (${weather.conditionLabel})`;
    }
  }

  const suggestedTags = Array.from(new Set([...weatherKeywords, ...slot.keywords])).slice(0, 6);

  return {
    city,
    cityLabel,
    localHourIst,
    mealSlot: slot.mealSlot,
    mealSlotLabel: slot.label,
    weather,
    suggestedTags,
    headline: `${slot.label} in ${cityLabel}${weatherHeadlineSuffix}`,
    subheadline: weather.available
      ? "Time-of-day & Open-Meteo city conditions applied strictly inside your saved dietary & allergen rules."
      : "Time-of-day meal slot suggestions (weather telemetry unavailable — no weather data invented).",
  };
}
