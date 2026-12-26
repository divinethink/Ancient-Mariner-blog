"use client";

// পাবলিক ভ্রমণ পাতার মানচিত্র ও তালিকা; ওপরে যে বিভাগ বাছা, নিচের তালিকাও সেই বিভাগের
import { useState } from "react";
import { DistrictZoomMap } from "@/components/DistrictZoomMap";
import { bn } from "@/i18n/bn";
import { DISTRICTS, DISTRICT_COUNT, byDivision, districtName, type Division } from "@/lib/districts";
import { TRAVEL_FILL, TRAVEL_KEYS, type PublicTravel } from "@/lib/publicTravel";

const bnNum = (n: number) => n.toLocaleString("bn-BD", { useGrouping: false });

export function TravelView({ travel }: { travel: PublicTravel }) {
  const [zoom, setZoom] = useState<Division | null>(null);
  const kind = (id: string) => TRAVEL_KEYS.find((k) => travel[k].includes(id)) ?? "none";
  const used = TRAVEL_KEYS.filter((k) => travel[k].length > 0);
  const lists = used.map((k) => ({ k, groups: byDivision(travel[k]).filter((g) => !zoom || g.name === zoom) })).filter((l) => l.groups.length > 0);

  return (
    <>
      <figure className="mt-5 overflow-hidden rounded-3xl border border-line bg-surface p-4 shadow-sm">
        {travel.sections.been && <p className="text-center font-serif text-lg font-bold">{bn.public.travelCount(bnNum(travel.been.length), bnNum(DISTRICT_COUNT))}</p>}
        <DistrictZoomMap fills={Object.fromEntries(DISTRICTS.map((d) => [d.id, TRAVEL_FILL[kind(d.id)]]))} label={bn.public.travelMap} zoom={zoom} onZoom={setZoom} />
        <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-muted">
          {used.map((k) => (
            <span key={k} className="flex items-center gap-1.5">
              <span aria-hidden className="size-3 rounded-sm" style={{ background: TRAVEL_FILL[k] }} />
              {bn.public.travelParts[k]}
            </span>
          ))}
        </p>
        <figcaption className="mt-3 text-center text-xs text-muted">{bn.trips.mapCredit}</figcaption>
      </figure>

      <div aria-live="polite">
        {zoom && lists.length === 0 && <p className="mt-6 text-center text-muted">{bn.public.travelDivisionEmpty}</p>}
        {lists.map(({ k, groups }) => (
          <section key={k} className="mt-6">
            <h2 className="font-serif text-xl font-bold">{bn.public.travelParts[k]}</h2>
            <div className="mt-3 space-y-3">
              {groups.map((g) => (
                <div key={g.name} className="rounded-2xl border border-line bg-surface p-4">
                  <h3 className="flex items-baseline justify-between gap-2 border-b border-line pb-2 font-serif font-bold text-accent-text">
                    {g.name}
                    <span className="text-sm font-normal text-muted">{k === "been" ? `${bnNum(g.ids.length)}/${bnNum(g.total)}` : bnNum(g.ids.length)}</span>
                  </h3>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {g.ids.map((id) => (
                      <li key={id} className="rounded-full border border-line px-3 py-1 text-sm">
                        {districtName(id)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
