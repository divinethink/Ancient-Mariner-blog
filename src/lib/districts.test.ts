import { describe, expect, it } from "vitest";
import { DISTRICT_PATHS } from "@/app/dashboard/trips/districtPaths";
import { DISTRICTS, DIVISIONS, byDivision, cleanDistricts, districtSets, divisionProgress } from "./districts";

describe("জেলা-তালিকা", () => {
  it("৬৪টি আলাদা জেলা, প্রতিটির মানচিত্র-অংশ আছে", () => {
    expect(new Set(DISTRICTS.map((d) => d.id)).size).toBe(64);
    expect(Object.keys(DISTRICT_PATHS).sort()).toEqual(DISTRICTS.map((d) => d.id).sort());
    expect(DIVISIONS).toHaveLength(8);
  });
  it("বিভাগ ধরে সাজায়; খালি বিভাগ বাদ", () => {
    expect(byDivision(["sylhet", "dhaka", "x"])).toEqual([
      { name: "ঢাকা", total: 13, ids: ["dhaka"] },
      { name: "সিলেট", total: 4, ids: ["sylhet"] },
    ]);
  });
  it("অচেনা/পুনরাবৃত্ত id বাদ", () => {
    expect(cleanDistricts(["sylhet", "x", "sylhet", "dhaka"])).toEqual(["dhaka", "sylhet"]);
  });
  it("ঘোরা জেলা যেতে-চাইতে গোনা হয় না; বিভাগভিত্তিক হিসাব", () => {
    const { been, planned, wish } = districtSets([
      { status: "been", districts: ["sylhet"] },
      { status: "wish", districts: ["sylhet", "bandarban"] },
      { status: "been" },
      { status: "planned", districts: ["sylhet", "khulna"] },
    ]);
    expect([...been]).toEqual(["sylhet"]);
    expect([...planned]).toEqual(["khulna"]);
    expect([...wish]).toEqual(["bandarban"]);
    expect(divisionProgress(been).find((d) => d.name === "সিলেট")).toEqual({ name: "সিলেট", total: 4, done: 1 });
  });
});
