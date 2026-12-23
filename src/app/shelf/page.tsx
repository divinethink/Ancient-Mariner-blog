import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { ShelfSection } from "@/components/public/ShelfBooks";
import { safeSiteUrl } from "@/components/public/worksRoute";
import { hasDefaultOgImage } from "@/data/publicAssets";
import { getPublicMedia, getPublicSettings } from "@/data/publicSnapshot";
import { buildYear, getPublicShelf } from "@/data/shelfSnapshot";
import { bn } from "@/i18n/bn";
import { finishedInYear, publicShelf, SHELF_PATH, shownShelf } from "@/lib/books";
import { buildSeo } from "@/lib/seo";

// build-সময়ে static; ডেটা `.build-data/shelf.json` (শুধু পাবলিক বই) থেকে। প্রাইভেট বই ও উদ্ধৃতি এখানে কখনো আসে না
export const dynamic = "force-static";

export async function generateMetadata(): Promise<Metadata> {
  const { siteTitle, allowIndexing } = await getPublicSettings();
  return buildSeo({
    siteUrl: safeSiteUrl(),
    siteName: siteTitle,
    title: `${bn.public.shelfTitle} — ${siteTitle}`,
    description: bn.public.shelfDesc,
    path: SHELF_PATH,
    allowIndexing,
    type: "website",
    hasOgImage: hasDefaultOgImage(),
  }) as Metadata;
}

export default async function ShelfPage() {
  const [books, { timezone, shelfSections }, media] = await Promise.all([getPublicShelf(), getPublicSettings(), getPublicMedia()]);
  const g = shownShelf(publicShelf(books), shelfSections);
  const year = buildYear(timezone);
  const yearCount = finishedInYear(g.finished, year);
  const empty = g.reading.length + g.finished.length + g.wishlist.length === 0;
  return (
    <PublicShell>
      <Link href="/" prefetch={false} className="mb-3 inline-flex min-h-11 items-center text-accent-text">
        ← {bn.public.home}
      </Link>
      <header className="overflow-hidden rounded-3xl border border-line bg-[linear-gradient(140deg,color-mix(in_srgb,var(--accent)_22%,var(--surface)),var(--surface)_75%)] shadow-[0_14px_34px_-24px_rgba(0,0,0,.55)]">
        <div className="p-5">
          {/* সাজানো বইয়ের সারি (শুধু অলংকরণ) */}
          <div aria-hidden="true" className="flex h-14 items-end gap-1 border-b-4 border-[color-mix(in_srgb,var(--accent)_45%,var(--line))] px-1">
            {["h-11 w-3 bg-accent", "h-14 w-4 bg-today", "h-9 w-3 bg-[color-mix(in_srgb,var(--accent)_55%,var(--text))]", "h-12 w-5 bg-[color-mix(in_srgb,var(--today)_55%,var(--text))]", "h-10 w-3 bg-accent", "h-13 w-3 bg-[color-mix(in_srgb,var(--accent)_40%,var(--today))]"].map((c, i) => (
              <span key={i} className={`rounded-t-sm ${c}`} />
            ))}
            <span className="h-11 w-3 origin-bottom-left translate-x-2 rotate-12 rounded-t-sm bg-today" />
          </div>
          <h1 className="mt-4 font-serif text-3xl font-bold">{bn.public.shelfTitle}</h1>
          <p className="mt-1 text-muted">{bn.public.shelfDesc}</p>
          {yearCount > 0 && <p className="mt-3 text-sm font-medium text-accent-text">🏆 {bn.public.shelfYear(yearCount.toLocaleString("bn-BD"), year.toLocaleString("bn-BD", { useGrouping: false }))}</p>}
        </div>
        {!empty && (
          <dl className="grid auto-cols-fr grid-flow-col divide-x divide-line border-t border-line text-center">
            {[
              [bn.public.shelfReading, g.reading.length, shelfSections?.reading],
              [bn.public.shelfFinished, g.finished.length, shelfSections?.finished],
              [bn.public.shelfWishlist, g.wishlist.length, shelfSections?.wishlist],
            ].filter(([, , show]) => show !== false).map(([label, n]) => (
              <div key={String(label)} className="flex flex-col-reverse justify-end px-2 py-3">
                <dt className="text-xs text-muted">{String(label)}</dt>
                <dd className="font-serif text-2xl font-bold text-accent-text">{(n as number).toLocaleString("bn-BD")}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>
      {empty ? (
        <p className="mt-6 text-muted">{bn.public.shelfEmpty}</p>
      ) : (
        <>
          <ShelfSection icon="📖" variant="feature" title={bn.public.shelfReading} books={g.reading} media={media} />
          <ShelfSection icon="✅" title={bn.public.shelfFinished} books={g.finished} media={media} />
          <ShelfSection icon="🔖" variant="grid" title={bn.public.shelfWishlist} books={g.wishlist} media={media} />
        </>
      )}
    </PublicShell>
  );
}
