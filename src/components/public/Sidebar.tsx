import type { ReactNode } from "react";
import Link from "next/link";
import { DISTRICT_PATHS, MAP_VIEWBOX } from "@/app/dashboard/trips/districtPaths";
import type { SiteSettings } from "@/data/siteSettingsRepo";
import { bn } from "@/i18n/bn";
import { archiveYears } from "@/lib/archive";
import { lookFromSettings } from "@/lib/diaryLook";
import { buildDiaryMonth, DIARY_PATH, latestDay } from "@/lib/diaryCalendar";
import { DEFAULT_SIDEBAR, resolveLayout, type SidebarWidget } from "@/lib/layout";
import type { PopularRow } from "@/lib/popular";
import type { Scope } from "@/lib/publicLists";
import { FEED_PATH } from "@/lib/rss";
import { DISTRICTS, DISTRICT_COUNT } from "@/lib/districts";
import { TRAVEL_FILL, TRAVEL_KEYS, TRAVEL_PATH, hasTravel, type PublicTravel } from "@/lib/publicTravel";
import type { PublicDiary } from "@/data/publicDiary";
import type { BookWithId } from "@/data/bookRepo";
import { publicShelf, SHELF_PATH, shownShelf } from "@/lib/books";
import { AuthorBox } from "./AuthorBox";
import { SubscribeBox } from "./SubscribeBox";
import { DiaryCalendar } from "./DiaryCalendar";
import { DiaryEntries } from "./DiaryEntries";
import { ShelfCover } from "./ShelfBooks";
import type { PublicMedia } from "@/data/mediaRepo";

const RECENT_COUNT = 5;
/** সাইডবারের দিনলিপি-পঞ্জিকার বাড়তি সাজ (শুধু এখানে; /diary পাতার পঞ্জিকা অপরিবর্তিত) */
const calendarPanel = [
  "overflow-hidden rounded-3xl border border-line bg-surface px-2 pb-3 shadow-[0_14px_30px_-22px_rgba(0,0,0,.55)]",
  // মাসের নাম ও তীর: রঙিন ফিতা
  "[&_[data-diary-cal]>div]:-mx-2 [&_[data-diary-cal]>div]:mb-2 [&_[data-diary-cal]>div]:bg-[linear-gradient(135deg,color-mix(in_srgb,var(--accent)_22%,var(--surface)),color-mix(in_srgb,var(--accent)_8%,var(--surface)))]",
  "[&_[data-diary-cal]>div]:px-2 [&_[data-diary-cal]>div]:py-2 [&_[data-diary-cal]>div]:font-serif [&_[data-diary-cal]>div]:text-lg [&_[data-diary-cal]>div]:text-accent-text",
  "[&_[data-diary-cal]>div>*:not(:nth-child(2))]:rounded-full [&_[data-diary-cal]>div>*:not(:nth-child(2))]:bg-surface [&_[data-diary-cal]>div>a]:shadow-sm",
  "[&_thead_th]:border-b [&_thead_th]:border-line [&_thead_th]:pb-2 [&_td]:h-11",
  "[&_p]:justify-center [&_p]:border-t [&_p]:border-line [&_p]:pt-3",
].join(" ");
const box = "rounded-2xl border border-line bg-surface p-4";
const row = "inline-flex min-h-11 w-full items-center justify-between gap-2";
/** তালিকা-widget: সারির মাঝে পাতলা রেখা (শেষ সারি বাদে); রং থিম-টোকেন `line` */
const list = "divide-y divide-line";
const cta = "inline-flex min-h-11 items-center rounded-full bg-btn-bg px-4 font-semibold text-btn-tx";
const ghost = "inline-flex min-h-11 items-center rounded-full border border-line px-4";
const ext = { rel: "noopener noreferrer", target: "_blank" } as const;

const boxHead = "relative pb-2 font-serif text-lg font-bold text-accent-text after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-10 after:rounded-full after:bg-accent";

/** collapsible: শিরোনাম চাপলে পুরো বক্স খোলে/বন্ধ (<details>, JS লাগে না); ডিফল্টে বন্ধ */
function Box({ title, children, collapsible = false }: { title: string; children: ReactNode; collapsible?: boolean }) {
  if (collapsible)
    return (
      <details className={`${box} group`}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
          <h2 className={boxHead}>{title}</h2>
          <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-90 motion-reduce:transition-none">›</span>
        </summary>
        <div className="mt-3">{children}</div>
      </details>
    );
  return (
    <section className={box}>
      <h2 className={`${boxHead} mb-3`}>{title}</h2>
      {children}
    </section>
  );
}

/** একটা widget; দেখানোর মতো কিছু না থাকলে null (খালি ফেসবুক/লিংক/ক্যাটাগরি লুকানো — Mockup §৫) */
function widget(id: SidebarWidget, s: SiteSettings, scopes: readonly Scope[], popular: readonly PopularRow[], diary?: PublicDiary, custom?: string, shelf: readonly BookWithId[] = [], media: ReadonlyMap<string, PublicMedia> = new Map(), travel?: PublicTravel): ReactNode {
  const ti = (d: string) => custom || d; // owner-দেওয়া নাম থাকলে সেটা
  const blogCards = () => scopes.find((x) => x.kind === "blog")?.cards ?? [];
  switch (id) {
    case "search":
      // header-এর সার্চই একমাত্র সার্চ (ডুপ্লিকেট এড়াতে); id স্কিমায় থাকে — পুরনো সংরক্ষিত layout ভাঙে না
      return null;
    case "archive": {
      // বছরভিত্তিক: বছর (সংখ্যাসহ) চাপলে মাস খোলে — <details>, JS লাগে না → /archive/[y]/[m]
      const years = archiveYears(blogCards(), s.timezone);
      return years.length ? (
        <Box title={ti(bn.public.archiveTitle)} collapsible>
          <div className={list}>
            {years.map((y) => (
              <details key={y.y} className="group">
                <summary className={`${row} cursor-pointer`}>
                  <span>{y.y.toLocaleString("bn-BD", { useGrouping: false })}</span>
                  <span className="inline-flex items-center gap-2 text-sm text-muted">
                    {y.count.toLocaleString("bn-BD")}
                    <span aria-hidden="true" className="transition-transform group-open:rotate-90 motion-reduce:transition-none">›</span>
                  </span>
                </summary>
                <ul className="pb-2 ps-4">
                  {y.months.map((m) => (
                    <li key={m.key}>
                      <Link href={m.path} prefetch={false} className={row}>
                        <span>{m.name}</span>
                        <span className="text-sm text-muted">{m.count.toLocaleString("bn-BD")}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </Box>
      ) : null;
    }
    case "calendar": {
      // দিনলিপি পঞ্জিকা: সর্বশেষ লেখা-আছে এমন মাস, হিটম্যাপ; দিনে ক্লিক → /diary/তারিখ। দিনলিপি না থাকলে লুকানো
      const last = diary ? latestDay(diary.byDay.keys()) : undefined;
      if (!diary || !last) return null;
      return (
        <Box title={ti(bn.public.calendarTitle)}>
          <div className={calendarPanel}>
            <DiaryCalendar view={buildDiaryMonth(diary.words, last.slice(0, 7))} timeZone={diary.tz} />
          </div>
          <div className="[&_.dpage]:shadow-[0_14px_30px_-18px_rgba(0,0,0,.55)]">
            <DiaryEntries day={last} entries={diary.byDay.get(last) ?? []} preview look={lookFromSettings(s)} />
          </div>
          <Link href={DIARY_PATH} prefetch={false} className="mt-4 flex min-h-12 items-center justify-center rounded-full bg-btn-bg px-4 font-semibold text-btn-tx shadow-[0_8px_18px_-10px_rgba(0,0,0,.55)]">
            {bn.public.diaryAll} →
          </Link>
        </Box>
      );
    }
    case "shelf": {
      // এখন যা পড়ছি: শুধু পাবলিক বইয়ের মধ্যে 'পড়ছি' (সর্বোচ্চ ৩); না থাকলে লুকানো
      const reading = shownShelf(publicShelf(shelf), s.shelfSections).reading.slice(0, 3);
      return reading.length ? (
        <Box title={ti(bn.public.shelfWidgetTitle)}>
          <ul className="space-y-3">
            {reading.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-2xl bg-[color-mix(in_srgb,var(--accent)_9%,var(--surface))] p-3">
                <div className="w-14 shrink-0">
                  <ShelfCover book={b} media={media} mini />
                </div>
                <p className="min-w-0 break-words font-serif font-bold leading-snug">
                  {b.title}
                  {b.author && <span className="block font-sans text-xs font-normal text-muted">{bn.public.shelfAuthor(b.author)}</span>}
                </p>
              </li>
            ))}
          </ul>
          <Link href={SHELF_PATH} prefetch={false} className="mt-3 flex min-h-11 items-center justify-center rounded-full border border-line font-semibold text-accent-text">
            {bn.public.shelfAll} →
          </Link>
        </Box>
      ) : null;
    }
    case "travel": {
      // ছোট মানচিত্র ও ভ্রমণ পাতার লিংক; পাবলিক অংশ চালু না থাকলে লুকানো
      if (!travel || !hasTravel(travel)) return null;
      const kind = (d: string) => TRAVEL_KEYS.find((k) => travel[k].includes(d)) ?? "none";
      return (
        <Box title={ti(bn.public.travelTitle)}>
          {travel.sections.been && (
            <>
              <p className="text-center font-serif">
                <span className="me-2 text-sm text-muted">{bn.public.travelSoFar}</span>
                <span className="text-4xl font-bold text-accent-text">{travel.been.length.toLocaleString("bn-BD")}</span>
                <span className="text-lg text-muted">/{DISTRICT_COUNT.toLocaleString("bn-BD")}</span>
                <span className="ms-2 text-sm text-muted">{bn.public.travelSideUnit}</span>
              </p>
              <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line">
                <span className="block h-full rounded-full bg-btn-bg" style={{ width: `${(travel.been.length / DISTRICT_COUNT) * 100}%` }} />
              </span>
            </>
          )}
          <svg viewBox={MAP_VIEWBOX} role="img" aria-label={bn.public.travelMap} className="mx-auto mt-3 block w-full max-w-36">
            {DISTRICTS.map((d) => (
              <path key={d.id} d={DISTRICT_PATHS[d.id]} fill={TRAVEL_FILL[kind(d.id)]} stroke="var(--surface)" strokeWidth={1.5} strokeLinejoin="round" />
            ))}
          </svg>
          <Link href={TRAVEL_PATH} prefetch={false} className="mt-3 flex min-h-11 items-center justify-center rounded-full border border-line font-semibold text-accent-text">
            {bn.public.travelAll} →
          </Link>
        </Box>
      );
    }
    case "facebook":
      return s.socialLinks.facebook ? (
        <Box title={ti(bn.public.facebookTitle)}>
          <p className="mb-3 text-sm text-muted">{bn.public.facebookText}</p>
          <a href={s.socialLinks.facebook} {...ext} className={cta}>
            {bn.public.facebookCta}
          </a>
        </Box>
      ) : null;
    case "category": {
      const cats = scopes.filter((x) => x.kind === "category" && x.term && !x.term.parentCategoryId);
      return cats.length ? (
        <Box title={ti(bn.public.categoriesTitle)}>
          <ul className={list}>
            {cats.map((c) => (
              <li key={c.key}>
                <Link href={c.path} prefetch={false} className={`${row} min-h-13 gap-3 py-1`}>
                  <span aria-hidden="true" className="size-1.5 shrink-0 rotate-45 bg-accent" />
                  <span className="min-w-0 flex-1">{c.term?.name}</span>
                  <span className="min-w-9 rounded-full bg-bg px-2 py-0.5 text-center text-sm text-accent-text">{c.cards.length.toLocaleString("bn-BD")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Box>
      ) : null;
    }
    case "links":
      return s.links.length ? (
        <Box title={ti(bn.public.linksTitle)}>
          <ul className={list}>
            {s.links.map((l) => (
              <li key={`${l.label}|${l.url}`}>
                <a href={l.url} {...ext} className={row}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </Box>
      ) : null;
    case "follow":
      return (
        <Box title={ti(bn.public.followTitle)}>
          {(!hasSubscribe(s) || s.socialLinks.facebook) && (
          <div className="mb-3 flex flex-wrap gap-2">
            {!hasSubscribe(s) && (
              <a href={FEED_PATH} className={cta}>
                {bn.public.rss}
              </a>
            )}
            {s.socialLinks.facebook && (
              <a href={s.socialLinks.facebook} {...ext} className={ghost}>
                {bn.public.followFacebook}
              </a>
            )}
          </div>
          )}
          <SubscribeBox action={s.subscribeUrl} link={s.subscribeLink} id="side" />
        </Box>
      );
    case "recent": {
      const cards = (scopes.find((x) => x.kind === "blog")?.cards ?? []).slice(0, RECENT_COUNT);
      return cards.length ? (
        <Box title={ti(bn.public.recentTitle)}>
          <ul className={list}>
            {cards.map((c) => (
              <li key={c.id}>
                <Link href={c.href} prefetch={false} className="block min-h-11 py-2 leading-snug">
                  {c.title || bn.library.untitled}
                  {c.dateLabel && <span className="block text-xs text-muted">{c.dateLabel}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </Box>
      ) : null;
    }
    case "popular": {
      // build-সময়ে D1 top-N (শেষ ৩০ দিন); এখনো-published লেখার কার্ড মিলিয়ে। ডেটা না থাকলে (গণনা শুরু হয়নি) লুকানো; ভিউ-সংখ্যা দেখানো হয় না
      const byId = new Map(blogCards().map((c) => [c.id, c] as const));
      const cards = popular.flatMap((p) => byId.get(p.postId) ?? []);
      return cards.length ? (
        <Box title={ti(bn.public.popularTitle)}>
          <ul className={list}>
            {cards.map((c) => (
              <li key={c.id}>
                <Link href={c.href} prefetch={false} className="block min-h-11 py-2 leading-snug">
                  {c.title || bn.library.untitled}
                  {c.dateLabel && <span className="block text-xs text-muted">{c.dateLabel}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </Box>
      ) : null;
    }
    case "author":
      return s.authorBio.trim() ? <AuthorBox name={s.siteTitle} bio={s.authorBio} compact /> : null;
  }
}

/** ইমেইল-সাবস্ক্রাইব (ফর্ম বা লিংক) চালু কিনা */
export const hasSubscribe = (s: SiteSettings): boolean => !!(s.subscribeUrl || s.subscribeLink);

/** sidebar-এ চালু "follow" widget-এ RSS বোতাম আছে কি — থাকলে footer-এ RSS দ্বিতীয়বার দেখানো হয় না (ইমেইল-সাবস্ক্রাইব চালু থাকলে widget-এ RSS বোতাম নেই, তাই footer-এ থাকে) */
export const hasFollowWidget = (s: SiteSettings): boolean =>
  !hasSubscribe(s) && resolveLayout(s.layout.sidebar, DEFAULT_SIDEBAR).some((w) => w.id === "follow" && w.enabled);

/** `layout.sidebar` অনুযায়ী চালু widget-গুলো; কিছুই না থাকলে null (কলার গ্রিড বানায় না) */
export function sidebarContent(s: SiteSettings, scopes: readonly Scope[], popular: readonly PopularRow[], diary?: PublicDiary, shelf: readonly BookWithId[] = [], media?: ReadonlyMap<string, PublicMedia>, travel?: PublicTravel): ReactNode {
  const blocks = resolveLayout(s.layout.sidebar, DEFAULT_SIDEBAR)
    .filter((w) => w.enabled)
    // ইমেইল-সাবস্ক্রাইব (follow) সবসময় সবার নিচে (owner-সিদ্ধান্ত ২০২৬-১২-২৩)
    .sort((a, b) => Number(a.id === "follow") - Number(b.id === "follow"))
    .flatMap((w) => {
      const b = widget(w.id, s, scopes, popular, diary, w.title, shelf, media, travel);
      return b ? [<div key={w.id}>{b}</div>] : [];
    });
  return blocks.length ? <aside aria-label={bn.public.sidebarLabel} className="space-y-4">{blocks}</aside> : null;
}
