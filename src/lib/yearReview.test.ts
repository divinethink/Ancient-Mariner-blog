import { describe, expect, it } from "vitest";
import { summarizeYear, type YearPost } from "./yearReview";

const post = (o: Partial<YearPost>): YearPost => ({
  contentType: "post",
  status: "draft",
  visibility: "private",
  wordCount: 10,
  createdAt: new Date("2026-03-05T06:00:00Z"),
  ...o,
});

describe("summarizeYear", () => {
  it("লেখা, প্রকাশ, শব্দ, মাস ও ধরন; trash ও অন্য বছর বাদ", () => {
    const s = summarizeYear(
      [
        post({}),
        post({ contentType: "poetry", status: "published", visibility: "public", publishedAt: new Date("2026-04-01T06:00:00Z") }),
        post({ contentType: "poetry" }),
        post({ status: "trashed" }),
        post({ createdAt: new Date("2025-03-05T06:00:00Z") }),
      ],
      2026,
      "Asia/Dhaka",
    );
    expect(s.written).toBe(3);
    expect(s.published).toBe(1);
    expect(s.words).toBe(30);
    expect(s.months[2]).toBe(3);
    expect(s.types).toEqual([["poetry", 2], ["post", 1]]);
  });
  it("সাইট-timezone-এ বছরের সীমা; ইমপোর্টের মূল তারিখ", () => {
    const edge = post({ createdAt: new Date("2025-12-31T20:00:00Z") });
    const old = post({ importSource: { originalDate: new Date("2019-05-01T00:00:00Z") } });
    expect(summarizeYear([edge, old], 2026, "Asia/Dhaka").written).toBe(1);
    expect(summarizeYear([edge, old], 2019, "Asia/Dhaka").written).toBe(1);
  });
  it("দিনলিপি আলাদা: একই দিনে দুই এন্ট্রি = এক দিন", () => {
    const d = post({ contentType: "diary", date: "2026-07-01" });
    const s = summarizeYear([d, d], 2026, "Asia/Dhaka");
    expect(s.diaryDays).toBe(1);
    expect(s.written).toBe(0);
  });
});
