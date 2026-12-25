import { describe, expect, it } from "vitest";
import {
  getShortestSpiralOffset,
  wrapSpiralIndex,
} from "@/components/effects/spiral-gallery";
import {
  clampGravityPosition,
  createInitialGravityPositions,
  stepGravityPhysics,
} from "@/components/effects/gravity-collection";

describe("SpiralGallery index and arc math", () => {
  it("wraps positive and negative indices cleanly within bounds", () => {
    expect(wrapSpiralIndex(0, 6)).toBe(0);
    expect(wrapSpiralIndex(6, 6)).toBe(0);
    expect(wrapSpiralIndex(-1, 6)).toBe(5);
    expect(wrapSpiralIndex(-7, 6)).toBe(5);
    expect(wrapSpiralIndex(2, 0)).toBe(0);
  });

  it("computes shortest signed circular offset for 3D helical positioning", () => {
    expect(getShortestSpiralOffset(0, 0, 6)).toBe(0);
    expect(getShortestSpiralOffset(1, 0, 6)).toBe(1);
    expect(getShortestSpiralOffset(5, 0, 6)).toBe(-1);
    expect(getShortestSpiralOffset(0, 5, 6)).toBe(1);
    expect(getShortestSpiralOffset(4, 0, 6)).toBe(-2);
    expect(getShortestSpiralOffset(0, 0, 1)).toBe(0);
  });
});

describe("GravityCollection physics and bounds helpers", () => {
  it("creates non-overlapping initial grid nodes", () => {
    const nodes = createInitialGravityPositions(4, 900);
    expect(nodes).toHaveLength(4);
    expect(nodes[0]?.y).toBe(16);
    expect(nodes[1]?.x).toBeGreaterThan(nodes[0]!.x);
    expect(nodes[3]?.y).toBeGreaterThan(nodes[0]!.y);
  });

  it("clamps dragged card positions inside stage container bounds", () => {
    const clampedHigh = clampGravityPosition(
      { x: 1200, y: 900, vx: 0, vy: 0 },
      { maxX: 600, maxY: 230 },
    );
    expect(clampedHigh.x).toBe(600);
    expect(clampedHigh.y).toBe(230);

    const clampedLow = clampGravityPosition(
      { x: -50, y: -10, vx: 0, vy: 0 },
      { maxX: 600, maxY: 230 },
    );
    expect(clampedLow.x).toBe(8);
    expect(clampedLow.y).toBe(8);
  });

  it("advances downward gravity physics while preserving actively dragged card", () => {
    const initial = [
      { x: 40, y: 20, vx: 2, vy: 0 },
      { x: 260, y: 20, vx: 0, vy: 0 },
    ];
    const stepped = stepGravityPhysics(initial, { maxX: 500, maxY: 230 }, 1);
    expect(stepped[0]!.y).toBeGreaterThan(initial[0]!.y);
    expect(stepped[0]!.vy).toBeGreaterThan(0);
    expect(stepped[1]).toEqual(initial[1]);
  });
});
