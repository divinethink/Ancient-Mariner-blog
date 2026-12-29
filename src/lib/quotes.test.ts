import { describe, expect, it } from "vitest";
import { pickerBooks, searchQuotes } from "./quotes";

const books = [
  { id: "1", title: "পথের পাঁচালী", author: "বিভূতিভূষণ", status: "finished" },
  { id: "2", title: "Walden", author: "Thoreau", status: "reading" },
];
const quotes = [
  { text: "দেশের মাটি", bookId: "1", bookTitle: "পথের পাঁচালী" },
  { text: "Simplify, simplify.", bookId: "2", bookTitle: "Walden" },
];

describe("searchQuotes", () => {
  it("লেখা, বই ও লেখক দিয়ে খোঁজে", () => {
    expect(searchQuotes(quotes, books, "মাটি")).toHaveLength(1);
    expect(searchQuotes(quotes, books, "walden")).toHaveLength(1);
    expect(searchQuotes(quotes, books, "বিভূতি")[0]?.bookId).toBe("1");
  });
  it("খালি খোঁজে সব, না মিললে কিছু নয়", () => {
    expect(searchQuotes(quotes, books, "  ")).toHaveLength(2);
    expect(searchQuotes(quotes, books, "নেই")).toHaveLength(0);
  });
});

describe("pickerBooks", () => {
  it("'পড়ছি' বই আগে; লেখক দিয়েও মেলে", () => {
    expect(pickerBooks(books, "").map((b) => b.id)).toEqual(["2", "1"]);
    expect(pickerBooks(books, "thoreau").map((b) => b.id)).toEqual(["2"]);
  });
});
