import { describe, expect, it } from "vitest";
import { canStar, carryId, hasReviewable, lastEndedQuarter, resolveItem, effectiveStatus, itemFraction, planPercent, quarterOf, reviewId, targetFraction, yearTarget } from "./plan";

describe("plan হিসাব", () => {
  it("ত্রৈমাসিক ও পর্যালোচনার id", () => {
    expect([quarterOf("2027-01-01"), quarterOf("2027-03-31"), quarterOf("2027-04-01"), quarterOf("2027-12-31")]).toEqual([1, 1, 2, 4]);
    expect(reviewId(2027, 2)).toBe("2027-q2");
  });

  it("সংযুক্ত বই/ভ্রমণের অবস্থা", () => {
    expect(effectiveStatus("dropped", { book: "finished" })).toBe("done");
    expect(effectiveStatus("dropped", { book: "reading" })).toBe("dropped");
    expect(effectiveStatus("pending", { book: "reading" })).toBe("doing");
    expect(effectiveStatus("done", { book: "wishlist" })).toBe("pending");
    expect(effectiveStatus("pending", { trip: "been" })).toBe("done");
    expect(effectiveStatus("doing")).toBe("doing");
  });

  it("অগ্রগতি: সমান ওজন; স্থগিত/বাদ বাইরে; কিছু না থাকলে null", () => {
    expect(itemFraction("pending", 6, 24)).toBe(0.25);
    expect(itemFraction("pending", 30, 24)).toBe(1);
    expect(itemFraction("done")).toBe(1);
    expect(itemFraction("paused", 5, 10)).toBeNull();
    expect(targetFraction(3, 0)).toBeNull();
    expect(planPercent([1, 0.25, null, 0])).toBe(42);
    expect(planPercent([null])).toBeNull();
  });

  it("পুরনো লক্ষ্য শুধু ২০২৭-এ fallback; ০ দিলে আর ফেরে না", () => {
    expect(yearTarget(2027, undefined, 20)).toBe(20);
    expect(yearTarget(2028, undefined, 20)).toBe(0);
    expect(yearTarget(2027, 0, 20)).toBe(0);
  });

  it("★ সর্বোচ্চ ৩", () => {
    const s = { starred: true, status: "pending" as const };
    expect(canStar([s, s])).toBe(true);
    expect(canStar([s, s, s])).toBe(false);
    expect(canStar([s, s, { ...s, status: "dropped" }])).toBe(true);
  });
});

describe("resolveItem", () => {
  it("নাম ও অবস্থা আসল ডক থেকে; মুছে গেলে missing", () => {
    const item = { title: "", status: "pending" as const, bookId: "b1" };
    const r = resolveItem(item, [{ id: "b1", title: "বই", status: "finished" }], []);
    expect([r.title, r.status, r.missing]).toEqual(["বই", "done", false]);
    expect(resolveItem(item, [], []).missing).toBe(true);
  });
});

describe("পর্যালোচনা", () => {
  it("সর্বশেষ শেষ হওয়া ত্রৈমাসিক", () => {
    expect(lastEndedQuarter("2027-01-01")).toEqual({ year: 2026, quarter: 4 });
    expect(lastEndedQuarter("2027-04-01")).toEqual({ year: 2027, quarter: 1 });
    expect(lastEndedQuarter("2027-12-31")).toEqual({ year: 2027, quarter: 3 });
  });

  it("পরে যোগ করা লক্ষ্য পুরনো ত্রৈমাসিকের কার্ড আনে না", () => {
    expect(hasReviewable([{ createdDay: "2027-04-02" }], 2027, 1)).toBe(false);
    expect(hasReviewable([{ createdDay: "2027-03-31" }], 2027, 1)).toBe(true);
    expect(hasReviewable([{ quarter: 1, createdDay: "2027-04-02" }], 2027, 1)).toBe(true);
    expect(hasReviewable([{ quarter: 2, createdDay: "2027-01-01" }], 2027, 1)).toBe(false);
  });

  it("কপির id স্থির ও সর্বোচ্চ ৪০ অক্ষর", () => {
    expect(carryId("abc", 2028)).toBe("c2028abc");
    expect(carryId("a".repeat(40), 2028)).toHaveLength(40);
  });
});
