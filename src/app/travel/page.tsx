import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { safeSiteUrl } from "@/components/public/worksRoute";
import { DISTRICT_PATHS, MAP_VIEWBOX } from "@/app/dashboard/trips/districtPaths";
import { hasDefaultOgImage } from "@/data/publicAssets";
import { getPublicSettings } from "@/data/publicSnapshot";
import { getPublicTravel } from "@/data/travelSnapshot";
import { bn } from "@/i18n/bn";
import { DISTRICTS, DISTRICT_COUNT, districtName } from "@/lib/districts";
import { TRAVEL_FILL, TRAVEL_KEYS, TRAVEL_PATH, hasTravel } from "@/lib/publicTravel";
import { buildSeo } from "@/lib/seo";

// build-সময়ে static; ডেটা `.build-data/travel.json` (শুধু জেলার id)
export const dynamic = "force-static";

const bnNum = (n: number) => n.toLocaleString("bn-BD", { useGrouping: false });

export async function generateMetadata(): Promise<Metadata> {
  const { siteTitle, allowIndexing } = await getPublicSettings();
  return buildSeo({
    siteUrl: safeSiteUrl(),
    siteName: siteTitle,
    title: `${bn.public.travelTitle} — ${siteTitle}`,
    description: bn.public.travelDesc,
    path: TRAVEL_PATH,
    allowIndexing,
    type: "website",
    hasOgImage: hasDefaultOgImage(),
  }) as Metadata;
}

export default async function TravelPage() {
  const travel = await getPublicTravel();
  const kind = (id: string) => TRAVEL_KEYS.find((k) => travel[k].includes(id)) ?? "none";
  const shown = TRAVEL_KEYS.filter((k) => travel.sections[k]);
  return (
    <PublicShell>
      <Link href="/" prefetch={false} className="mb-3 inline-flex min-h-11 items-center text-accent-text">
        ← {bn.public.home}
      </Link>
      <h1 className="font-serif text-3xl font-bold">{bn.public.travelTitle}</h1>
      <p className="mt-1 text-muted">{bn.public.travelDesc}</p>
      {!hasTravel(travel) ? (
        <p className="mt-6 text-muted">{bn.public.travelEmpty}</p>
      ) : (
        <>
          <figure className="mt-5 overflow-hidden rounded-3xl border border-line bg-surface p-4 shadow-sm">
            {travel.sections.been && <p className="text-center font-serif text-lg font-bold">{bn.public.travelCount(bnNum(travel.been.length), bnNum(DISTRICT_COUNT))}</p>}
            <svg viewBox={MAP_VIEWBOX} role="img" aria-label={bn.public.travelMap} className="mx-auto mt-2 block w-full max-w-md">
              {DISTRICTS.map((d) => (
                <path key={d.id} d={DISTRICT_PATHS[d.id]} fill={TRAVEL_FILL[kind(d.id)]} stroke="var(--surface)" strokeWidth={1.5} strokeLinejoin="round">
                  <title>{d.name}</title>
                </path>
              ))}
            </svg>
            <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-muted">
              {shown.map((k) => (
                <span key={k} className="flex items-center gap-1.5">
                  <span aria-hidden className="size-3 rounded-sm" style={{ background: TRAVEL_FILL[k] }} />
                  {bn.public.travelParts[k]}
                </span>
              ))}
            </p>
            <figcaption className="mt-3 text-center text-xs text-muted">{bn.trips.mapCredit}</figcaption>
          </figure>
          {shown.map((k) =>
            travel[k].length === 0 ? null : (
              <section key={k} className="mt-6">
                <h2 className="border-b border-line pb-1 font-serif text-xl font-bold">{bn.public.travelParts[k]}</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {travel[k].map((id) => (
                    <li key={id} className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm">
                      {districtName(id)}
                    </li>
                  ))}
                </ul>
              </section>
            ),
          )}
        </>
      )}
    </PublicShell>
  );
}
