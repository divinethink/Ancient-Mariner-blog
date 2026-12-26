import { describe, expect, it } from "vitest";
import { beenInYear, matchesTrip, parseCost, sortBeen, sortPlanned, totalCost, visitDay, groupByYear } from "./trips";

describe("parseCost", () => {
  it("ইংরেজি/বাংলা অঙ্ক, কমা, ৳", () => {
    expect(parseCost("12000")).toEqual({ ok: true, value: 12000 });
    expect(parseCost(" ৳ ১২,০০০ ")).toEqual({ ok: true, value: 12000 });
    expect(parseCost("০")).toEqual({ ok: true, value: 0 });
  });
  it("ফাঁকা = খরচ নেই; দশমিক/অক্ষর/ঋণাত্মক/সীমা-ছাড়া ব্যর্থ", () => {
    expect(parseCost("   ")).toEqual({ ok: true });
    expect(parseCost("12.5")).toEqual({ ok: false });
    expect(parseCost("-5")).toEqual({ ok: false });
    expect(parseCost("১২ টাকা")).toEqual({ ok: false });
    expect(parseCost("999999999")).toEqual({ ok: false });
    expect(parseCost("1234567890")).toEqual({ ok: false });
  });
});

describe("totalCost / sortBeen", () => {
  it("শুধু গিয়েছি-ট্রিপের খরচ যোগ", () => {
    expect(totalCost([{ status: "been", costTaka: 1000 }, { status: "been" }, { status: "wish", costTaka: 500 }, { status: "been", costTaka: 250 }])).toBe(1250);
  });
  it("তারিখ নতুন আগে, তারিখহীন শেষে", () => {
    expect(sortBeen([{ day: "2025-01-01" }, {}, { day: "2026-03-02" }]).map((t) => t.day)).toEqual(["2026-03-02", "2025-01-01", undefined]);
  });
});

describe("পরিকল্পনা, বছরের হিসাব ও খোঁজ", () => {
  it("কাছের তারিখ আগে", () => {
    expect(sortPlanned([{}, { day: "2027-03-01" }, { day: "2027-01-01" }]).map((t) => t.day)).toEqual(["2027-01-01", "2027-03-01", undefined]);
  });
  it("শুধু ওই বছরের তারিখ-সহ গিয়েছি", () => {
    expect(beenInYear([{ status: "been", day: "2026-01-01" }, { status: "been" }, { status: "planned", day: "2026-02-01" }, { status: "been", day: "2025-12-31" }], 2026)).toBe(1);
  });
  it("গিয়েছি করার দিন", () => {
    expect(visitDay({ status: "planned", day: "2026-12-20" }, "2026-12-26")).toBe("2026-12-20");
    expect(visitDay({ status: "planned", day: "2027-01-05" }, "2026-12-26")).toBe("2026-12-26");
    expect(visitDay({ status: "wish", day: "2020-01-01" }, "2026-12-26")).toBe("2026-12-26");
  });
  it("খোঁজ", () => {
    expect(matchesTrip("সাজেক", ["সাজেক ভ্যালি"])).toBe(true);
    expect(matchesTrip("  ", [])).toBe(true);
    expect(matchesTrip("সিলেট", ["কক্সবাজার"])).toBe(false);
  });
});

describe("groupByYear", () => {
  it("সাল ধরে ভাগ করে, তারিখহীন শেষে", () => {
    const g = groupByYear(sortBeen([{ day: "2025-03-01" }, {}, { day: "2026-01-05" }, { day: "2025-11-20" }]));
    expect(g.map((x) => [x.year, x.trips.length])).toEqual([[2026, 1], [2025, 2], [null, 1]]);
  });
});
