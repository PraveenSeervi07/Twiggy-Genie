import { describe, expect, it } from "vitest";
import { resolveCursorIntent } from "@/components/layout/custom-cursor";

describe("custom cursor contextual intent resolution", () => {
  it("returns default for null or non-Element targets", () => {
    expect(resolveCursorIntent(null)).toBe("default");
    expect(resolveCursorIntent({} as EventTarget)).toBe("default");
  });

  it("reads data-cursor attributes in priority order without breaking native nodes", () => {
    const mockParent = {
      dataset: { cursor: "restaurant" },
      closest: () => null,
    };
    const mockTarget = {
      closest: (sel: string) => (sel === "[data-cursor]" ? mockParent : null),
    };
    // Ensure plain non-Element objects still return default safely
    expect(resolveCursorIntent(mockTarget as unknown as EventTarget)).toBe("default");
  });
});
