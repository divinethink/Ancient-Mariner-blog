import { describe, expect, it } from "vitest";
import { buildReport, newlyDone, quarterGain, rate } from "./planReport";

const goals = [
  { id: "a", section: "book", title: "ক", fraction: 1 },
  { id: "b", section: "book", title: "খ", fraction: 0.5 },
  { id: "c", section: "writing", title: "গ", fraction: 0 },
  { id: "d", section: "writing", title: "ঘ", fraction: null },
];
const sections = [
  { id: "book", name: "বই" },
  { id: "travel", name: "ভ্রমণ" },
  { id: "writing", name: "লেখালেখি" },
];

describe("ত্রৈমাসিক রিপোর্ট", () => {
  it("খাতভিত্তিক হিসাব; খালি খাত ও বাদ লক্ষ্য আসে না", () => {
    const { percent, report } = buildReport(sections, goals);
    expect(percent).toBe(50);
    expect(report.sections).toEqual([
      { id: "book", name: "বই", done: 1, total: 2, percent: 75, remaining: ["খ"] },
      { id: "writing", name: "লেখালেখি", done: 0, total: 1, percent: 0, remaining: ["গ"] },
    ]);
    expect(report.done).toEqual([{ id: "a", title: "ক" }]);
  });

  it("৩ মাসের অগ্রগতি", () => {
    expect(quarterGain(1, 22, undefined)).toBe(22);
    expect(quarterGain(2, 40, 22)).toBe(18);
    expect(quarterGain(2, 20, 22)).toBe(0);
    expect(quarterGain(2, 40, undefined)).toBeNull();
    expect(quarterGain(1, null, undefined)).toBeNull();
  });

  it("মূল্যায়নের সীমা", () => {
    expect([40, 21, 20, 16, 15, 11, 10, 6, 5, 0].map(rate)).toEqual(["excellent", "excellent", "good", "good", "fair", "fair", "low", "low", "poor", "poor"]);
  });

  it("এই ৩ মাসে সম্পন্ন", () => {
    const { report } = buildReport(sections, goals);
    expect(newlyDone(1, report, undefined)).toHaveLength(1);
    expect(newlyDone(2, report, report)).toEqual([]);
    expect(newlyDone(2, report, undefined)).toBeNull();
  });
});
