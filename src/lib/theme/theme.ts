export const THEME_STORAGE_KEY = "tg-theme";
export const THEME_COOKIE_NAME = "tg_theme";

export type ThemePreference = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

export const THEME_OPTIONS: readonly ThemePreference[] = [
  "dark",
  "light",
  "system",
] as const;

export function parseThemePreference(
  raw: string | null | undefined,
): ThemePreference {
  if (raw === "dark" || raw === "light" || raw === "system") {
    return raw;
  }
  return "system";
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === "dark" || preference === "light") {
    return preference;
  }
  return systemPrefersDark ? "dark" : "light";
}

/**
 * Synchronous inline script injected in <head> to resolve theme before first paint
 * so Dark, Light, and System preferences never flash an incorrect palette.
 */
export const THEME_INIT_SCRIPT = `(() => {
  try {
    var key = ${JSON.stringify(THEME_STORAGE_KEY)};
    var cookieName = ${JSON.stringify(THEME_COOKIE_NAME)};
    var pref = localStorage.getItem(key);
    if (pref !== "dark" && pref !== "light" && pref !== "system") {
      var m = document.cookie.match(new RegExp("(?:^|; )" + cookieName + "=([^;]+)"));
      pref = m ? decodeURIComponent(m[1]) : "system";
    }
    if (pref !== "dark" && pref !== "light" && pref !== "system") {
      pref = "system";
    }
    var sysDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    var resolved = pref === "system" ? (sysDark ? "dark" : "light") : pref;
    var root = document.documentElement;
    root.dataset.theme = resolved;
    root.dataset.themePref = pref;
    root.classList.toggle("dark", resolved === "dark");
    root.style.colorScheme = resolved;
  } catch (_) {}
})();`;
