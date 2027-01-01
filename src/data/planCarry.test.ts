import { describe, expect, it } from "vitest";
import { carryToNextYear } from "./planCarry";
import type { CreatePlanItemInput, PlanItemWithId } from "./planRepo";

const item = (id: string, extra: Partial<PlanItemWithId> = {}) =>
  ({ id, year: 2027, section: "writing", title: id, why: "", nextStep: "", note: "", ...extra }) as PlanItemWithId;

function fakeRepo(later: PlanItemWithId[] = []) {
  const created: CreatePlanItemInput[] = [];
  const sections: { id: string; name: string }[][] = [];
  return {
    created,
    sections,
    repo: {
      getPlan: async () => null,
      listItems: async () => later,
      setCustomSections: async (_: number, s: { id: string; name: string }[]) => void sections.push(s),
      createItem: async (input: CreatePlanItemInput) => {
        created.push(input);
        return item(input.id ?? "x");
      },
    },
  };
}

describe("carryToNextYear", () => {
  it("স্থির id ও carriedFrom সহ কপি; নিজের ভাগও যায়; সংযুক্ত লক্ষ্যে নাম থাকে না", async () => {
    const f = fakeRepo();
    await carryToNextYear(f.repo, 2027, [item("a", { section: "own1" }), item("b", { bookId: "bk" })], [{ id: "own1", name: "বাগান" }]);
    expect(f.created.map((c) => [c.id, c.year, c.carriedFrom, c.title])).toEqual([
      ["c2028a", 2028, "a", "a"],
      ["c2028b", 2028, "b", ""],
    ]);
    expect(f.sections).toEqual([[{ id: "own1", name: "বাগান" }]]);
  });

  it("আগে আনা বা একই বই থাকলে আবার বানায় না", async () => {
    const f = fakeRepo([item("c2028a", { carriedFrom: "a" }), item("z", { bookId: "bk" })]);
    await carryToNextYear(f.repo, 2027, [item("a"), item("b", { bookId: "bk" })], []);
    expect(f.created).toEqual([]);
  });
});
