import { describe, expect, it } from "vitest";
import {
  computeOrderRoadProgress,
  ORDER_ROAD_STEPS,
} from "@/components/orders/order-journey-road";

describe("computeOrderRoadProgress", () => {
  it("maps each active order lifecycle status to the right milestone percentage", () => {
    expect(ORDER_ROAD_STEPS).toHaveLength(4);
    expect(computeOrderRoadProgress("confirmed")).toEqual({
      activeIndex: 0,
      isCancelled: false,
      progressPercent: 0,
    });
    expect(computeOrderRoadProgress("preparing")).toEqual({
      activeIndex: 1,
      isCancelled: false,
      progressPercent: 33,
    });
    expect(computeOrderRoadProgress("out_for_delivery")).toEqual({
      activeIndex: 2,
      isCancelled: false,
      progressPercent: 67,
    });
    expect(computeOrderRoadProgress("delivered")).toEqual({
      activeIndex: 3,
      isCancelled: false,
      progressPercent: 100,
    });
  });

  it("handles cancelled status cleanly without showing active delivery progress", () => {
    expect(computeOrderRoadProgress("cancelled")).toEqual({
      activeIndex: -1,
      isCancelled: true,
      progressPercent: 0,
    });
  });
});
