import { describe, expect, it } from "vitest";
import { groupBooks } from "./bookList";

const b = (title: string, category = "", status = "wishlist") => ({ title, author: "", category, status });

describe("বই-তালিকার ভাগ", () => {
  it("ক্যাটাগরি ও বই নাম-ক্রমে, ক্যাটাগরি-হীন সবার শেষে", () => {
    const g = groupBooks([b("খ"), b("গ", "সাহিত্য", "finished"), b("ক", "সাহিত্য"), b("ঘ", "ইতিহাস")], "অন্যান্য");
    expect(g.map((x) => x.name)).toEqual(["ইতিহাস", "সাহিত্য", "অন্যান্য"]);
    expect(g[1]?.books.map((x) => x.title)).toEqual(["ক", "গ"]);
    expect(g[1]?.finished).toBe(1);
  });
});
