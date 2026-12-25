import { describe, expect, it } from "vitest";
import vm from "node:vm";
import {
  THEME_COOKIE_NAME,
  THEME_INIT_SCRIPT,
  THEME_OPTIONS,
  THEME_STORAGE_KEY,
  parseThemePreference,
  resolveTheme,
} from "@/lib/theme/theme";

describe("dual-theme + system preference engine", () => {
  it("exposes exactly Dark, Light, and System options", () => {
    expect(THEME_OPTIONS).toEqual(["dark", "light", "system"]);
    expect(THEME_STORAGE_KEY).toBe("tg-theme");
    expect(THEME_COOKIE_NAME).toBe("tg_theme");
  });

  it("parses valid preferences and defaults invalid values safely to system", () => {
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("system")).toBe("system");
    expect(parseThemePreference(null)).toBe("system");
    expect(parseThemePreference(undefined)).toBe("system");
    expect(parseThemePreference("sepia")).toBe("system");
  });

  it("resolves explicit preferences independently of OS preference and lets system follow OS", () => {
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("dark", true)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  it("initializes documentElement synchronously without flash across localStorage, cookie, and system media", () => {
    const runInit = ({
      stored,
      cookie = "",
      sysDark,
    }: {
      stored: string | null;
      cookie?: string;
      sysDark: boolean;
    }) => {
      const classes = new Set<string>();
      const root = {
        dataset: {} as Record<string, string>,
        style: {} as Record<string, string>,
        classList: {
          toggle: (cls: string, force?: boolean) => {
            if (force) classes.add(cls);
            else classes.delete(cls);
          },
        },
      };

      const sandbox = {
        localStorage: {
          getItem: (key: string) => (key === THEME_STORAGE_KEY ? stored : null),
        },
        document: {
          cookie,
          documentElement: root,
        },
        window: {
          matchMedia: (query: string) => ({
            matches: query.includes("dark") ? sysDark : !sysDark,
          }),
        },
      };

      vm.runInNewContext(THEME_INIT_SCRIPT, sandbox);
      return {
        theme: root.dataset.theme,
        pref: root.dataset.themePref,
        colorScheme: root.style.colorScheme,
        hasDarkClass: classes.has("dark"),
      };
    };

    expect(runInit({ stored: null, sysDark: false })).toEqual({
      theme: "light",
      pref: "system",
      colorScheme: "light",
      hasDarkClass: false,
    });

    expect(runInit({ stored: null, sysDark: true })).toEqual({
      theme: "dark",
      pref: "system",
      colorScheme: "dark",
      hasDarkClass: true,
    });

    expect(runInit({ stored: "light", sysDark: true })).toEqual({
      theme: "light",
      pref: "light",
      colorScheme: "light",
      hasDarkClass: false,
    });

    expect(
      runInit({
        stored: null,
        cookie: `foo=bar; ${THEME_COOKIE_NAME}=dark`,
        sysDark: false,
      }),
    ).toEqual({
      theme: "dark",
      pref: "dark",
      colorScheme: "dark",
      hasDarkClass: true,
    });

    // Invalid cookie/localStorage falls back safely to system
    expect(runInit({ stored: "<script>", sysDark: false })).toEqual({
      theme: "light",
      pref: "system",
      colorScheme: "light",
      hasDarkClass: false,
    });
  });
});
