// বই-তালিকার Word ফাইলের জন্য বাছাই ও সাজানো: pure (SDK/UI-মুক্ত)।
import { categoryStats } from "./books";

export type ListBook = { title: string; author: string; category: string; status: string };
export type BookGroup<T> = { name: string; books: T[]; finished: number };

const byName = (a: ListBook, b: ListBook) => a.title.localeCompare(b.title, "bn") || a.author.localeCompare(b.author, "bn");

/** ক্যাটাগরি নাম-ক্রমে, ক্যাটাগরি-হীন বই `other` নামে সবার শেষে; ভেতরে বই নাম-ক্রমে */
export function groupBooks<T extends ListBook>(books: readonly T[], other: string): BookGroup<T>[] {
  const group = (name: string, list: T[]): BookGroup<T> => ({
    name,
    books: list.sort(byName),
    finished: list.filter((b) => b.status === "finished").length,
  });
  const out = categoryStats(books).map((c) => group(c.name, books.filter((b) => b.category === c.name)));
  const rest = books.filter((b) => !b.category);
  if (rest.length > 0) out.push(group(other, rest));
  return out;
}
