// পথ ক (owner-CSR): `books` — owner write; শুধু dashboard থেকে dynamic import।
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, writeBatch, type Firestore } from "firebase/firestore";
import {
  BOOK_SCHEMA_VERSION,
  BookAuthorSchema,
  BookCategorySchema,
  type BookMarks,
  BookNoteSchema,
  BookNotFoundError,
  BookTitleSchema,
  BookPrioritySchema as Priority,
  CoverIdSchema,
  BookRatingSchema,
  BookReviewSchema,
  parseBook,
  type BookPatch,
  type BookRepo,
  type BookWithId,
  type CreateBookInput,
} from "@/data/bookRepo";
import { BOOK_LIST_MAX, isDayKey } from "@/lib/books";
import { BookStatus, BookVisibility } from "@/lib/enums";
import { newId } from "@/lib/id";

export function createBookRepoClient(db: Firestore, ownerUid: string): BookRepo {
  const ref = (id: string) => doc(db, "books", id);

  async function get(id: string): Promise<BookWithId | null> {
    const snap = await getDoc(ref(id));
    return snap.exists() ? parseBook(id, snap.data()) : null;
  }
  const must = async (id: string): Promise<BookWithId> => {
    const v = await get(id);
    if (!v) throw new BookNotFoundError(id);
    return v;
  };
  const day = (s: string | undefined): string | undefined => (s !== undefined && isDayKey(s) ? s : undefined);

  /** নতুন বইয়ের doc — সবসময় private */
  function newDoc(input: CreateBookInput) {
    const startDay = day(input.startDay);
    const endDay = day(input.endDay);
    return {
      title: BookTitleSchema.parse(input.title),
      author: input.author === undefined ? "" : BookAuthorSchema.parse(input.author),
      status: BookStatus.parse(input.status),
      visibility: "private",
      note: input.note === undefined ? "" : BookNoteSchema.parse(input.note),
      ...(input.category ? { category: BookCategorySchema.parse(input.category) } : {}),
      ...(input.priority ? { priority: Priority.parse(input.priority) } : {}),
      ...(input.summary ? { summary: true } : {}),
      ...(input.coverMediaId ? { coverMediaId: CoverIdSchema.parse(input.coverMediaId) } : {}),
      ...(startDay ? { startDay } : {}),
      ...(endDay ? { endDay } : {}),
      ownerUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      schemaVersion: BOOK_SCHEMA_VERSION,
    };
  }

  async function createMany(inputs: readonly CreateBookInput[]): Promise<void> {
    const batch = writeBatch(db);
    for (const input of inputs) batch.set(ref(input.id ?? newId()), newDoc(input));
    await batch.commit();
  }

  async function setCategory(ids: readonly string[], category: string): Promise<void> {
    const value = BookCategorySchema.parse(category);
    const batch = writeBatch(db); // BOOK_LIST_MAX (৫০০) = এক batch-এর সীমা
    for (const id of ids) batch.update(ref(id), { category: value, updatedAt: serverTimestamp() });
    await batch.commit();
  }

  async function setMarks(rows: readonly BookMarks[]): Promise<void> {
    const batch = writeBatch(db);
    for (const r of rows)
      batch.update(ref(r.id), {
        note: BookNoteSchema.parse(r.note),
        ...(r.priority ? { priority: Priority.parse(r.priority) } : {}),
        ...(r.summary ? { summary: true } : {}),
        updatedAt: serverTimestamp(),
      });
    await batch.commit();
  }

  async function markReadBefore(ids: readonly string[]): Promise<void> {
    const batch = writeBatch(db);
    for (const id of ids) batch.update(ref(id), { status: "finished", endDay: deleteField(), upNext: deleteField(), updatedAt: serverTimestamp() });
    await batch.commit();
  }

  async function list(): Promise<BookWithId[]> {
    // single-field order (auto index): composite লাগে না; অবস্থা-ছাঁকা client-এ
    const q = query(collection(db, "books"), orderBy("updatedAt", "desc"), limit(BOOK_LIST_MAX));
    const out: BookWithId[] = [];
    for (const d of (await getDocs(q)).docs) {
      try {
        out.push(parseBook(d.id, d.data()));
      } catch {
        // বিকৃত doc বাদ
      }
    }
    return out;
  }

  async function create(input: CreateBookInput): Promise<BookWithId> {
    const id = input.id ?? newId();
    const existing = await get(id);
    if (existing) return existing;
    await setDoc(ref(id), newDoc(input));
    return must(id);
  }

  async function update(id: string, patch: BookPatch): Promise<BookWithId> {
    await must(id);
    const startDay = day(patch.startDay);
    const endDay = patch.endDay === null ? deleteField() : day(patch.endDay);
    await updateDoc(ref(id), {
      ...(patch.title !== undefined ? { title: BookTitleSchema.parse(patch.title) } : {}),
      ...(patch.author !== undefined ? { author: BookAuthorSchema.parse(patch.author) } : {}),
      ...(patch.status !== undefined ? { status: BookStatus.parse(patch.status) } : {}),
      ...(patch.visibility !== undefined ? { visibility: BookVisibility.parse(patch.visibility) } : {}),
      ...(patch.note !== undefined ? { note: BookNoteSchema.parse(patch.note) } : {}),
      ...(patch.coverMediaId !== undefined ? { coverMediaId: patch.coverMediaId === null ? deleteField() : CoverIdSchema.parse(patch.coverMediaId) } : {}),
      ...(patch.category !== undefined ? { category: BookCategorySchema.parse(patch.category) } : {}),
      ...(patch.owned !== undefined ? { owned: patch.owned } : {}),
      ...(patch.priority !== undefined ? { priority: patch.priority === null ? deleteField() : Priority.parse(patch.priority) } : {}),
      ...(patch.summary !== undefined ? { summary: patch.summary } : {}),
      ...(patch.upNext !== undefined ? { upNext: patch.upNext === null ? deleteField() : patch.upNext } : {}),
      ...(patch.rating !== undefined ? { rating: patch.rating === null ? deleteField() : BookRatingSchema.parse(patch.rating) } : {}),
      ...(patch.review !== undefined ? { review: BookReviewSchema.parse(patch.review) } : {}),
      ...(startDay ? { startDay } : {}),
      ...(endDay ? { endDay } : {}),
      updatedAt: serverTimestamp(),
    });
    return must(id);
  }

  async function del(id: string): Promise<void> {
    await deleteDoc(ref(id));
  }

  return { list, create, createMany, setCategory, setMarks, markReadBefore, update, delete: del };
}
