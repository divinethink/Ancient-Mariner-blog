import { describe, expect, it } from "vitest";
import { findInText } from "./findReplace";

describe("findInText", () => {
  it("সব মিল পায়, overlap ছাড়া", () => {
    expect(findInText("আমি আমি আমি", "আমি")).toEqual([0, 4, 8]);
    expect(findInText("aaaa", "aa")).toEqual([0, 2]);
  });
  it("ছোট-বড় হাতের ভেদ নেই", () => {
    expect(findInText("Blog blog", "BLOG")).toEqual([0, 5]);
  });
  it("যুক্তাক্ষর ঠিক থাকে", () => {
    expect(findInText("ক্ষমা চাই, ক্ষমা দিন", "ক্ষমা")).toEqual([0, 11]);
  });
  it("খালি বা অতি-লম্বা query-তে কিছু নয়", () => {
    expect(findInText("abc", "")).toEqual([]);
    expect(findInText("abc", "x".repeat(201))).toEqual([]);
    expect(findInText("", "a")).toEqual([]);
  });
});
