import type { BookWithId } from "@/data/bookRepo";
import type { PublicMedia } from "@/data/mediaRepo";
import { bn } from "@/i18n/bn";
import { resolveCover } from "@/lib/cards";
import { Cover } from "./Cover";
import { dayLabel } from "./DiaryEntries";

type Media = ReadonlyMap<string, PublicMedia>;

// থিম-নিরাপদ: শুধু বিদ্যমান token (--accent/--today/--text) মিশিয়ে
const CLOTH = [
  "linear-gradient(160deg,var(--accent),color-mix(in srgb,var(--accent) 45%,#000))",
  "linear-gradient(160deg,var(--today),color-mix(in srgb,var(--today) 45%,#000))",
  "linear-gradient(160deg,color-mix(in srgb,var(--accent) 50%,var(--today)),color-mix(in srgb,var(--today) 35%,#000))",
  "linear-gradient(160deg,color-mix(in srgb,var(--accent) 70%,#000),color-mix(in srgb,var(--accent) 25%,#000))",
];
const cloth = (title: string) => CLOTH[[...title].reduce((n, c) => n + (c.codePointAt(0) ?? 0), 0) % CLOTH.length];

/** শিরোনামের প্রথম অক্ষর (বাংলা যুক্তাক্ষর/স্বরচিহ্ন না ভেঙে grapheme ধরে) */
function initial(title: string): string {
  const seg = new Intl.Segmenter("bn", { granularity: "grapheme" });
  return [...seg.segment(title.trim())][0]?.segment ?? "ব";
}

/** বইয়ের মলাট: পাবলিক ছবি থাকলে ছবি, নইলে কাপড়-বাঁধাই ঢঙের রঙিন মলাট। `mini` = ছোট (শুধু প্রথম অক্ষর); প্রস্থ caller দেয় */
export function ShelfCover({ book, media, mini = false }: { book: BookWithId; media: Media; mini?: boolean }) {
  const cover = resolveCover(book.coverMediaId, media);
  return (
    <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-r-lg rounded-l-[3px] text-white shadow-[0_8px_18px_-6px_rgba(0,0,0,.45)]" style={{ background: cloth(book.title) }}>
      {cover ? (
        <Cover cover={{ ...cover, alt: cover.alt || book.title }} sizes="160px" />
      ) : (
        <span aria-hidden="true" className="flex h-full flex-col items-center justify-between px-2 py-3 text-center">
          {mini ? (
            <span className="my-auto font-serif text-lg font-bold">{initial(book.title)}</span>
          ) : (
            <>
              <span className="h-px w-8 bg-white/50" />
              <span className="line-clamp-4 break-words font-serif text-sm font-bold leading-snug">{book.title}</span>
              <span className="line-clamp-2 break-words text-[11px] leading-tight text-white/80">{book.author || "◆"}</span>
            </>
          )}
        </span>
      )}
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/30 via-white/25 to-transparent" />
    </span>
  );
}

const chip = "inline-block rounded-full border border-line px-2.5 py-0.5 text-xs text-muted";

function dates(b: BookWithId): string {
  return [b.startDay && bn.public.shelfStarted(dayLabel(b.startDay)), b.status === "finished" && b.endDay && bn.public.shelfEnded(dayLabel(b.endDay))].filter(Boolean).join(" · ");
}

/** বড় কার্ড (পড়ছি ও শেষ): মলাট, নাম, লেখক, ক্যাটাগরি, তারিখ, নোট */
function WideCard({ b, media, featured }: { b: BookWithId; media: Media; featured: boolean }) {
  const d = dates(b);
  return (
    <li className={`flex gap-4 rounded-3xl border border-line p-4 shadow-[0_10px_28px_-20px_rgba(0,0,0,.5)] ${featured ? "bg-[linear-gradient(135deg,color-mix(in_srgb,var(--accent)_14%,var(--surface)),var(--surface)_65%)]" : "bg-surface"}`}>
      <div className={`shrink-0 self-start ${featured ? "w-28" : "w-20"}`}>
        <ShelfCover book={b} media={media} mini={!featured} />
      </div>
      <div className="min-w-0 flex-1">
        <p className={`break-words font-serif font-bold leading-snug ${featured ? "text-xl" : "text-lg"}`}>{b.title}</p>
        {b.author && <p className="text-sm text-muted">{bn.public.shelfAuthor(b.author)}</p>}
        {b.category && <p className={`mt-2 ${chip}`}>{b.category}</p>}
        {d && <p className="mt-2 text-xs text-muted">{d}</p>}
        {b.note && <p className="mt-2 whitespace-pre-line border-l-2 border-accent pl-3 font-serif text-base">{b.note}</p>}
      </div>
    </li>
  );
}

/** মলাট-তাকের একটা বই; নোট থাকলে ট্যাপে পুরো সারি জুড়ে খোলে (<details>, JS লাগে না) */
function Tile({ b, media }: { b: BookWithId; media: Media }) {
  const d = dates(b);
  return (
    <li className="min-w-0 has-[details[open]]:col-span-full">
      <div className="mx-auto w-full max-w-36">
        <ShelfCover book={b} media={media} />
        <span aria-hidden="true" className="mt-1 block h-1.5 rounded-full bg-[color-mix(in_srgb,var(--accent)_30%,var(--line))] shadow-sm" />
      </div>
      <p className="mt-1.5 break-words font-serif text-sm font-bold leading-snug">{b.title}</p>
      {b.author && <p className="break-words text-xs text-muted">{b.author}</p>}
      {(b.note || d) && (
        <details className="text-xs">
          <summary className="flex min-h-11 cursor-pointer list-none items-center text-accent-text [&::-webkit-details-marker]:hidden">{bn.public.shelfDetails} ›</summary>
          <div className="space-y-1 rounded-2xl border border-line bg-surface p-3">
            {b.category && <p className={chip}>{b.category}</p>}
            {d && <p className="text-muted">{d}</p>}
            {b.note && <p className="whitespace-pre-line font-serif text-base">{b.note}</p>}
          </div>
        </details>
      )}
    </li>
  );
}

const GRID = "grid grid-cols-3 items-start gap-x-3 gap-y-6 sm:grid-cols-4";
/** মলাট-তাকে শুরুতে এতগুলো; বাকিগুলো 'আরও দেখুন'-এ */
const FIRST = 12;

/** শিরোনাম ও সংখ্যাসহ একটা অংশ; বই না থাকলে কিছুই আঁকে না */
export function ShelfSection({ title, icon, books, media, variant = "card" }: { title: string; icon?: string; books: readonly BookWithId[]; media: Media; variant?: "feature" | "card" | "grid" }) {
  if (books.length === 0) return null;
  const rest = books.slice(FIRST);
  return (
    <section aria-label={title} className="mt-10">
      <h2 className="flex items-center gap-2 font-serif text-2xl font-bold">
        {icon && <span aria-hidden="true">{icon}</span>}
        {title}
        <span className="rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,var(--surface))] px-2.5 py-0.5 font-sans text-sm font-semibold text-accent-text">
          {books.length.toLocaleString("bn-BD")}
        </span>
      </h2>
      <div aria-hidden="true" className="mt-2 h-0.5 w-12 rounded-full bg-accent" />
      {variant === "grid" ? (
        <>
          <ul className={`mt-5 ${GRID}`}>
            {books.slice(0, FIRST).map((b) => (
              <Tile key={b.id} b={b} media={media} />
            ))}
          </ul>
          {rest.length > 0 && (
            <details className="group mt-6">
              <summary className="mx-auto flex min-h-11 w-fit cursor-pointer list-none items-center rounded-full border border-line bg-surface px-5 text-sm font-semibold group-open:hidden [&::-webkit-details-marker]:hidden">
                {bn.public.shelfMore(rest.length.toLocaleString("bn-BD"))}
              </summary>
              <ul className={GRID}>
                {rest.map((b) => (
                  <Tile key={b.id} b={b} media={media} />
                ))}
              </ul>
            </details>
          )}
        </>
      ) : (
        <ul className="mt-5 space-y-3">
          {books.map((b) => (
            <WideCard key={b.id} b={b} media={media} featured={variant === "feature"} />
          ))}
        </ul>
      )}
    </section>
  );
}
