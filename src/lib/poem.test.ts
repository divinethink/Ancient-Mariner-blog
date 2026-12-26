import { describe, expect, it } from "vitest";
import { isPoem, poemLines, postExcerpt } from "./publicSite";

const body = (...lines: string[]) =>
  JSON.stringify({ type: "doc", content: lines.map((t) => (t ? { type: "paragraph", content: [{ type: "text", text: t }] } : { type: "paragraph" })) });

describe("কবিতা ও সারাংশ", () => {
  it("ধরন বা বিভাগ থেকে কবিতা চেনে", () => {
    expect(isPoem({ contentType: "poetry" })).toBe(true);
    expect(isPoem({ contentType: "post", categoryName: "কবিতা" })).toBe(true);
    expect(isPoem({ contentType: "post", categoryName: "গল্প" })).toBe(false);
  });
  it("ফাঁকা বাদে প্রথম ৩টি চরণ", () => {
    expect(poemLines(body("এক", "", "দুই", "তিন", "চার"))).toEqual(["এক", "দুই", "তিন"]);
  });
  it("মাঝ-শব্দে কাটা পুরনো সারাংশ নতুন করে বানায়, হাতে-লেখা রাখে", () => {
    const b = body("সুনির্দিষ্ট ".repeat(30).trim());
    const cut = Array.from("সুনির্দিষ্ট ".repeat(30)).slice(0, 160).join("") + "…";
    expect(postExcerpt({ excerpt: cut, body: b })).toMatch(/সুনির্দিষ্ট…$/);
    expect(postExcerpt({ excerpt: "নিজের কথা…", body: b })).toBe("নিজের কথা…");
  });
});
