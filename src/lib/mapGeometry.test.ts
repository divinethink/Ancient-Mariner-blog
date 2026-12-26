import { describe, expect, it } from "vitest";
import { DISTRICT_PATHS } from "@/app/dashboard/trips/districtPaths";
import { labelPoint, zoomBox } from "./mapGeometry";

describe("মানচিত্রের হিসাব", () => {
  it("নাম বসে বড় অংশের মাঝখানে", () => {
    expect(labelPoint("M0 0l10 0 0 10-10 0zM50 50l2 0 0 2z")).toEqual({ x: 5, y: 5 });
  });
  it("বাক্সে সব অংশ ধরে", () => {
    const b = zoomBox(["M0 0l10 0 0 10-10 0z"]);
    expect(b.x).toBeLessThan(0);
    expect(b.x + b.w).toBeGreaterThan(10);
    expect(b.y + b.h).toBeGreaterThan(10);
  });
  it("৬৪ জেলার প্রতিটির নামের জায়গা মানচিত্রের ভেতরে", () => {
    for (const d of Object.values(DISTRICT_PATHS)) {
      const p = labelPoint(d);
      expect(p.x > 0 && p.x < 700 && p.y > 0 && p.y < 988).toBe(true);
    }
  });
});
