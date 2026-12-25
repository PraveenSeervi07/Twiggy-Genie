import { describe, expect, it } from "vitest";
import { resolveCursorIntent } from "@/components/layout/custom-cursor";

describe("custom cursor contextual intent resolution", () => {
  it("returns default safely in Node/SSR when Element is undefined", () => {
    expect(resolveCursorIntent(null)).toBe("default");
    expect(resolveCursorIntent({} as EventTarget)).toBe("default");
  });

  it("recognizes data-cursor attributes when Element exists in browser", () => {
    class MockElement {
      dataset: Record<string, string | undefined>;
      private matchesSelector: string;
      constructor(selector: string, cursorVal?: string) {
        this.matchesSelector = selector;
        this.dataset = cursorVal ? { cursor: cursorVal } : {};
      }
      closest(sel: string) {
        return sel === this.matchesSelector ? this : null;
      }
    }
    const origElement = globalThis.Element;
    try {
      (globalThis as { Element: unknown }).Element = MockElement;
      const restaurantCard = new MockElement("[data-cursor]", "restaurant");
      expect(
        resolveCursorIntent(restaurantCard as unknown as EventTarget),
      ).toBe("restaurant");

      const dishCard = new MockElement("[data-cursor]", "dish");
      expect(resolveCursorIntent(dishCard as unknown as EventTarget)).toBe(
        "dish",
      );

      const btn = new MockElement("button, a, [role='button'], [role='tab'], summary");
      expect(resolveCursorIntent(btn as unknown as EventTarget)).toBe("button");
    } finally {
      (globalThis as { Element: unknown }).Element = origElement;
    }
  });
});
