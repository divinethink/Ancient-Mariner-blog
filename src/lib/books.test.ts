import { describe, expect, it } from "vitest";
import { bookKey, categoryStats, countByStatus, finishedInYear, isDayKey, matchesBook, parseBookList, publicShelf, sortFinished, stripMarkNote, upNextQueue, parseGoal, shownShelf } from "./books";

describe("books", () => {
  const b = [
    { status: "finished", endDay: "2026-03-01" },
    { status: "finished", endDay: "2025-12-31" },
    { status: "finished" },
    { status: "reading" },
    { status: "wishlist" },
    { status: "bogus" },
  ];
  it("বছরে শেষ-করা বই (endDay ছাড়া গোনা হয় না)", () => {
    expect(finishedInYear(b, 2026)).toBe(1);
    expect(finishedInYear(b, 2025)).toBe(1);
    expect(finishedInYear(b, 2024)).toBe(0);
  });
  it("অবস্থা-অনুযায়ী সংখ্যা; অজানা অবস্থা বাদ", () => {
    expect(countByStatus(b)).toEqual({ wishlist: 1, reading: 1, finished: 3, paused: 0 });
  });
  it("শেষ-করা নতুন আগে, endDay-ছাড়া শেষে", () => {
    expect(sortFinished(b.filter((x) => x.status === "finished")).map((x) => x.endDay)).toEqual(["2026-03-01", "2025-12-31", undefined]);
  });
  it("দিন-key", () => {
    expect(isDayKey("2026-10-22")).toBe(true);
    expect(isDayKey("22-10-2026")).toBe(false);
  });

  it("পাবলিক তাক: private বাদ; ক্রম ঠিক", () => {
    const d = (x: string) => new Date(x);
    const bk = (id: string, status: string, visibility: string, up: string, endDay?: string) => ({ id, status, visibility, updatedAt: d(up), ...(endDay && { endDay }) });
    const g = publicShelf([
      bk("r1", "reading", "public", "2026-10-01"),
      bk("r2", "reading", "public", "2026-10-05"),
      bk("rp", "reading", "private", "2026-10-09"),
      bk("f1", "finished", "public", "2026-10-02", "2026-09-01"),
      bk("f2", "finished", "public", "2026-10-03", "2026-10-01"),
      bk("fx", "finished", "bogus", "2026-10-03", "2026-10-02"),
      bk("w1", "wishlist", "public", "2026-10-04"),
    ]);
    expect(g.reading.map((x) => x.id)).toEqual(["r2", "r1"]);
    expect(g.finished.map((x) => x.id)).toEqual(["f2", "f1"]);
    expect(g.wishlist.map((x) => x.id)).toEqual(["w1"]);
  });
});

describe("books: তালিকা ও বাছাই", () => {
  it("পেস্ট-তালিকা: ক্যাটাগরি, ক্রমিক বাদ, লেখক ও নোট; হাইফেনে ভাগ নয়", () => {
    const r = parseBookList("## ইতিহাস\n১. দেশে বিদেশে — সৈয়দ মুজতবা আলী\n\n- The Venture of Islam - 3 vols — হজসন | তিন খণ্ড\n1984\n" + "ক".repeat(151));
    expect(r.books).toEqual([
      { title: "দেশে বিদেশে", author: "সৈয়দ মুজতবা আলী", category: "ইতিহাস", note: "" },
      { title: "The Venture of Islam - 3 vols", author: "হজসন", category: "ইতিহাস", note: "তিন খণ্ড" },
      { title: "1984", author: "", category: "ইতিহাস", note: "" },
    ]);
    expect(r.tooLong).toBe(1);
  });
  it("মিল-যাচাই: ফাঁক, হাতের ছোট-বড় ও ZWJ উপেক্ষা; লেখক আলাদা হলে আলাদা বই", () => {
    expect(bookKey(" Sapiens ", "A")).toBe(bookKey("sapiens", "a"));
    expect(bookKey("ধর্ম", "ক")).not.toBe(bookKey("ধর্ম", "খ"));
    expect(matchesBook({ title: "র\u200d্যাব", author: "", category: "" }, "র্যাব")).toBe(true);
  });
  it("ক্যাটাগরির হিসাব ও 'এরপর পড়ব' ক্রম", () => {
    expect(categoryStats([{ status: "finished", category: "দর্শন" }, { status: "wishlist", category: "দর্শন" }, { status: "wishlist", category: "" }])).toEqual([{ name: "দর্শন", total: 2, finished: 1 }]);
    const q = upNextQueue([{ status: "wishlist", upNext: 2 }, { status: "reading", upNext: 1 }, { status: "wishlist" }, { status: "wishlist", upNext: 1 }]);
    expect(q.map((x) => x.upNext)).toEqual([1, 2]);
  });
});

describe("books: তারকা ও সামারি", () => {
  it("তালিকা থেকে আলাদা ফিল্ডে", () => {
    const r = parseBookList("ক — খ ***\nগ — ঘ (সামারি) | টীকা\nচ — ছ **");
    expect(r.books.map((b) => [b.author, b.priority, b.summary, b.note])).toEqual([["খ", 3, undefined, ""], ["ঘ", undefined, true, "টীকা"], ["ছ", 2, undefined, ""]]);
  });
  it("নোট থেকে পুরনো চিহ্ন সরে, বাকিটা থাকে", () => {
    expect(stripMarkNote("অগ্রাধিকার: ★★; রেফারেন্স")).toBe("রেফারেন্স");
    expect(stripMarkNote("সামারি পড়লেই হবে")).toBe("");
    expect(stripMarkNote("নিজের নোট; আরও")).toBe("নিজের নোট; আরও");
  });
});

describe("parseGoal", () => {
  it("বাংলা ও ইংরেজি সংখ্যা; খালি বা ০ = লক্ষ্য নেই", () => {
    expect(parseGoal("২৪")).toBe(24);
    expect(parseGoal(" 12 ")).toBe(12);
    expect(parseGoal("")).toBe(0);
    expect(parseGoal("০")).toBe(0);
    expect(parseGoal("১০০০")).toBeNull();
    expect(parseGoal("-3")).toBeNull();
    expect(parseGoal("abc")).toBeNull();
  });
});

describe("shownShelf", () => {
  const groups = { reading: [1], finished: [2], wishlist: [3] };
  it("সেটিং না থাকলে সব; বন্ধ অংশ খালি", () => {
    expect(shownShelf(groups)).toEqual(groups);
    expect(shownShelf(groups, { reading: true, finished: false, wishlist: false })).toEqual({ reading: [1], finished: [], wishlist: [] });
  });
});
