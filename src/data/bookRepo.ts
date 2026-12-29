// bookRepo = interface + Zod boundary; adapter: bookRepo.client.ts (পথ ক, owner-CSR)।
// পড়ার তাক (দিনলিপি-ঘ): ডিফল্ট `visibility='private'`; অজানা মান পড়লে private ধরা (নিরাপদ দিক)। পাবলিক পাতা পরের ধাপে (rules-এ পাবলিক-read আগেই প্রস্তুত)।
import { z } from "zod";
import { normalizeRaw } from "@/data/postRepo";
import { BookStatus, BookVisibility } from "@/lib/enums";
import { BOOK_AUTHOR_MAX, BOOK_CATEGORY_MAX, BOOK_NOTE_MAX, BOOK_REVIEW_MAX, BOOK_TITLE_MAX, isDayKey } from "@/lib/books";

export const BOOK_SCHEMA_VERSION = 1;

export const BookTitleSchema = z.string().trim().min(1).max(BOOK_TITLE_MAX);
export const BookAuthorSchema = z.string().trim().max(BOOK_AUTHOR_MAX);
export const CoverIdSchema = z.string().regex(/^[A-Za-z0-9]{1,40}$/);
export const BookNoteSchema = z.string().trim().max(BOOK_NOTE_MAX);
export const BookCategorySchema = z.string().trim().max(BOOK_CATEGORY_MAX);
export const BookPrioritySchema = z.number().int().min(1).max(3);
export const BookRatingSchema = z.number().int().min(1).max(5);
export const BookReviewSchema = z.string().trim().max(BOOK_REVIEW_MAX);
const DaySchema = z.string().refine(isDayKey);

export const BookSchema = z.object({
  title: z.string().default(""),
  author: z.string().default(""),
  status: BookStatus.catch("wishlist"),
  visibility: BookVisibility.catch("private"),
  note: z.string().default(""),
  coverMediaId: z.string().regex(/^[A-Za-z0-9]{1,40}$/).optional().catch(undefined), // মলাট-ছবি = `media/{id}` (পাবলিক ছবি); পুরনো doc-এ নেই = মলাট নেই
  category: z.string().default("").catch(""), // পুরনো doc-এ নেই = ক্যাটাগরি-হীন
  owned: z.boolean().default(false).catch(false), // 'সংগ্রহে আছে'
  upNext: z.number().int().optional().catch(undefined), // 'এরপর পড়ব' সারির ক্রম
  priority: z.number().int().min(1).max(3).optional().catch(undefined), // ১–৩ তারকা; নেই = দেওয়া হয়নি
  summary: z.boolean().default(false).catch(false), // সামারি পড়লেই হবে
  rating: z.number().int().min(1).max(5).optional().catch(undefined), // শেষ করার পর ১–৫
  review: z.string().default("").catch(""), // ছোট মন্তব্য
  startDay: DaySchema.optional().catch(undefined),
  endDay: DaySchema.optional().catch(undefined),
  ownerUid: z.string().min(1),
  createdAt: z.date(),
  updatedAt: z.date(),
  schemaVersion: z.number().int().default(BOOK_SCHEMA_VERSION),
});
export type Book = z.infer<typeof BookSchema>;
export type BookWithId = Book & { id: string };

export const parseBook = (id: string, raw: Record<string, unknown>): BookWithId => ({
  ...BookSchema.parse(normalizeRaw(raw)),
  id,
});

export type CreateBookInput = {
  /** retry/double-submit-নিরাপত্তা (একই id-তে দ্বিতীয় create = বিদ্যমান ফেরত) */
  id?: string;
  title: string;
  author?: string;
  /** বর্ণনা (ঐচ্ছিক) — `note` ফিল্ডেই যায়, নতুন ফিল্ড নয় */
  note?: string;
  /** মলাট-ছবি (ঐচ্ছিক) — `media/{id}` */
  coverMediaId?: string;
  status: BookStatus;
  category?: string;
  priority?: number;
  summary?: boolean;
  startDay?: string;
  endDay?: string;
};
export type BookPatch = {
  title?: string;
  author?: string;
  status?: BookStatus;
  visibility?: BookVisibility;
  note?: string;
  /** null = মলাট সরানো */
  coverMediaId?: string | null;
  category?: string;
  owned?: boolean;
  /** null = তারকা সরানো */
  priority?: number | null;
  summary?: boolean;
  /** null = সারি থেকে সরানো */
  upNext?: number | null;
  /** null = রেটিং সরানো */
  rating?: number | null;
  review?: string;
  startDay?: string;
  /** null = শেষের তারিখ মোছা */
  endDay?: string | null;
};

/** তালিকা থেকে বিদ্যমান বইয়ে তারকা/সামারি বসানো */
export type BookMarks = { id: string; note: string; priority?: number; summary?: boolean };

export class BookNotFoundError extends Error {
  constructor(public readonly id: string) {
    super(`বই পাওয়া যায়নি: ${id}`);
    this.name = "BookNotFoundError";
  }
}

/** পথ ক (owner-CSR) */
export interface BookRepo {
  /** সব বই, সাম্প্রতিক-সম্পাদনা আগে; সর্বোচ্চ ৫০০ */
  list(): Promise<BookWithId[]>;
  create(input: CreateBookInput): Promise<BookWithId>;
  /** একসাথে অনেক বই — সব যোগ হবে, নইলে একটাও না (এক batch) */
  createMany(inputs: readonly CreateBookInput[]): Promise<void>;
  /** অনেক বইয়ের ক্যাটাগরি একসাথে বদল ("" = ক্যাটাগরি সরানো); বই মোছা হয় না */
  setCategory(ids: readonly string[], category: string): Promise<void>;
  /** বিদ্যমান বইয়ে তারকা/সামারি একসাথে বসানো */
  setMarks(rows: readonly BookMarks[]): Promise<void>;
  /** বিদ্যমান বই একসাথে 'আগে পড়েছি' করা: অবস্থা শেষ, শেষের তারিখ ও সারি-ক্রম মোছা (এক batch) */
  markReadBefore(ids: readonly string[]): Promise<void>;
  /** idempotent (একই মান দ্বিতীয়বার দিলে ফল একই) */
  update(id: string, patch: BookPatch): Promise<BookWithId>;
  /** না থাকলেও সফল */
  delete(id: string): Promise<void>;
}
