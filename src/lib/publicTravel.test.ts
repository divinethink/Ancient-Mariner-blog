import { describe, expect, it } from "vitest";
import { DISTRICTS } from "./districts";
import { EMPTY_TRAVEL, buildPublicTravel, hasTravel, sameTravel } from "./publicTravel";

const [a, b] = [DISTRICTS[0].id, DISTRICTS[1].id];
const trips = [
  { status: "been", districts: [a], note: "গোপন", costTaka: 500 },
  { status: "planned", districts: [b] },
];

describe("buildPublicTravel", () => {
  it("বন্ধ অংশ বাইরে যায় না, জেলার id ছাড়া কিছু থাকে না", () => {
    const t = buildPublicTravel(trips, { been: true, planned: false, wish: false });
    expect(t).toEqual({ sections: { been: true, planned: false, wish: false }, been: [a], planned: [], wish: [] });
    expect(hasTravel(t)).toBe(true);
  });
  it("সব বন্ধ হলে ফাঁকা", () => {
    const t = buildPublicTravel(trips, EMPTY_TRAVEL.sections);
    expect(sameTravel(t, EMPTY_TRAVEL)).toBe(true);
    expect(hasTravel(t)).toBe(false);
  });
});
