import Link from "next/link";
import { Cover } from "@/components/public/Cover";
import { PoemLines } from "@/components/public/PostCard";
import { bn } from "@/i18n/bn";
import type { CardView } from "@/lib/cards";
import { cropStyle } from "@/lib/coverCrop";

/** Home-এর featured বড় কার্ড; cover থাকলে উপরে বড় ছবি (LCP ⇒ eager), না থাকলে শুধু লেখা */
export function FeaturedCard({ c }: { c: CardView }) {
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface">
      {c.cover && (
        // ক্রপ বাছা থাকলে সেই অনুপাত (মোবাইল-ডেস্কটপ একই); নইলে আগের মতো
        <div className={`relative w-full bg-line ${c.cover.crop ? "" : "aspect-video sm:aspect-[2/1]"}`} style={c.cover.crop ? { aspectRatio: cropStyle(c.cover.crop).aspectRatio } : undefined}>
          <Cover cover={c.cover} sizes="(min-width: 1120px) 800px, 100vw" priority />
        </div>
      )}
      <div className={`p-6 ${c.lines ? "text-center" : ""}`}>
      <p className="text-sm font-semibold text-accent-text">{bn.public.featuredLabel}</p>
      <h2 className="mt-1 font-serif text-2xl font-bold leading-snug">
        <Link href={c.href} prefetch={false} className="inline-flex min-h-11 items-center">
          {c.title || bn.library.untitled}
        </Link>
      </h2>
      <p className="mt-1 text-sm text-muted">
        {c.dateISO && <time dateTime={c.dateISO}>{c.dateLabel}</time>}
        {c.category && ` · ${c.category.name}`}
        {c.minutes > 0 && ` · ${bn.public.readMinutes(c.minutes)}`}
      </p>
      {c.lines ? <PoemLines lines={c.lines} className="mt-3" /> : c.excerpt && <p className="mt-3 text-muted">{c.excerpt}</p>}
      <div className="text-right">
        <Link href={c.href} prefetch={false} className="mt-3 inline-flex min-h-11 items-center text-accent-text underline">
          {bn.public.readMore} →
        </Link>
      </div>
      </div>
    </article>
  );
}
