"use client";

import type { BookWithId } from "@/data/bookRepo";

// থিম-নিরাপদ মলাট-রং: শুধু বিদ্যমান token মিশিয়ে
const CLOTH = [
  "linear-gradient(160deg,var(--accent),color-mix(in srgb,var(--accent) 45%,#000))",
  "linear-gradient(160deg,var(--today),color-mix(in srgb,var(--today) 45%,#000))",
  "linear-gradient(160deg,color-mix(in srgb,var(--accent) 50%,var(--today)),color-mix(in srgb,var(--today) 35%,#000))",
  "linear-gradient(160deg,color-mix(in srgb,var(--accent) 70%,#000),color-mix(in srgb,var(--accent) 25%,#000))",
];
const cloth = (title: string) => CLOTH[[...title].reduce((n, c) => n + (c.codePointAt(0) ?? 0), 0) % CLOTH.length];
const initial = (title: string) => [...new Intl.Segmenter("bn", { granularity: "grapheme" }).segment(title.trim())][0]?.segment;

/** বইয়ের মলাট: ছবি থাকলে ছবি, নইলে কাপড়-বাঁধাই ঢঙের রঙিন মলাট। `large` = মলাট-তাকে (নাম-লেখকসহ) */
export function BookCover({ book, src, large }: { book: BookWithId; src?: string | undefined; large?: boolean }) {
  const size = large ? "aspect-[2/3] w-full rounded-r-lg rounded-l-[3px]" : "h-16 w-11 shrink-0 rounded-r-md rounded-l-[2px]";
  return (
    <span aria-hidden className={`relative flex flex-col items-center justify-center overflow-hidden text-white shadow-[0_6px_14px_-4px_rgba(0,0,0,.4)] ${size}`} style={{ background: cloth(book.title) }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      ) : large ? (
        <span className="flex h-full w-full flex-col items-center justify-between px-2.5 py-3 text-center">
          <span className="h-px w-8 bg-white/50" />
          <span className="line-clamp-4 break-words font-serif text-sm font-bold leading-snug">{book.title}</span>
          <span className="line-clamp-2 break-words text-[11px] leading-tight text-white/80">{book.author || "◆"}</span>
        </span>
      ) : (
        <span className="font-serif text-xl font-bold">{initial(book.title)}</span>
      )}
      {/* বাঁধাইয়ের ভাঁজ */}
      <span className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/30 via-white/25 to-transparent" />
    </span>
  );
}
