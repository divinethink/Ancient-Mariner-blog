// উদ্ধৃতি-খাতার খোঁজ — pure, SDK/UI-মুক্ত।
import { foldOnly, tokenize } from "./fold";

type BookLike = { id: string; title: string; author: string; status: string };
type QuoteLike = { text: string; bookId?: string | undefined; bookTitle?: string | undefined };

const matches = (hay: string, words: string[]) => {
  const h = foldOnly(hay);
  return words.every((w) => h.includes(w));
};

/** উদ্ধৃতি, বইয়ের নাম বা লেখক — সব শব্দ মিলতে হবে */
export function searchQuotes<Q extends QuoteLike>(quotes: readonly Q[], books: readonly BookLike[], query: string): Q[] {
  const words = tokenize(query);
  if (!words.length) return [...quotes];
  const authors = new Map(books.map((b) => [b.id, b.author]));
  return quotes.filter((q) => matches(`${q.text} ${q.bookTitle ?? ""} ${authors.get(q.bookId ?? "") ?? ""}`, words));
}

/** বই-বাছাই তালিকা: খোঁজ মেলে এমন বই, 'পড়ছি' আগে (বাকি ক্রম অপরিবর্তিত) */
export function pickerBooks<B extends BookLike>(books: readonly B[], query: string): B[] {
  const words = tokenize(query);
  const rank = (b: B) => (b.status === "reading" ? 0 : 1);
  return books.filter((b) => matches(`${b.title} ${b.author}`, words)).sort((a, b) => rank(a) - rank(b));
}
