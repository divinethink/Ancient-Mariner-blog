import { describe, expect, it } from "vitest";
import { CreatePlanItemSchema, parsePlanItem } from "./planRepo";

describe("planRepo schema", () => {
  it("schema: শিরোনাম বা সংযোগ দরকার; দুই সংযোগ নয়; বিকৃত ঘর নিরাপদ মানে", () => {
    const base = { year: 2027, section: "book" };
    expect(CreatePlanItemSchema.safeParse(base).success).toBe(false);
    expect(CreatePlanItemSchema.safeParse({ ...base, bookId: "b1" }).success).toBe(true);
    expect(CreatePlanItemSchema.safeParse({ ...base, bookId: "b1", tripId: "t1" }).success).toBe(false);
    expect(CreatePlanItemSchema.safeParse({ ...base, tripId: "district-coxs-bazar" }).success).toBe(true);
    const p = parsePlanItem("i", { ...base, status: "???", quarter: 9, ownerUid: "u", createdAt: new Date(), updatedAt: new Date() });
    expect([p.status, p.quarter, p.starred]).toEqual(["pending", undefined, false]);
  });
});
