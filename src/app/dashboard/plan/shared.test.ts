import { describe, expect, it } from "vitest";
import type { PlanItemWithId } from "@/data/planRepo";
import { sectionList } from "./shared";

const ids = (l: { id: string }[]) => l.map((s) => s.id);

describe("sectionList", () => {
  it("নতুন নাম বসে, লুকানো খাত বাদ যায়", () => {
    const l = sectionList([], [], { sectionNames: { writing: "আমার লেখা" }, hiddenSections: ["welfare"] });
    expect(l.find((s) => s.id === "writing")?.name).toBe("আমার লেখা");
    expect(ids(l)).not.toContain("welfare");
  });

  it("লুকানো খাতে লক্ষ্য থেকে গেলে খাতটি দেখায়", () => {
    const item = { id: "a", section: "welfare" } as PlanItemWithId;
    expect(ids(sectionList([], [item], { hiddenSections: ["welfare"] }))).toContain("welfare");
  });
});
