"use client";

// জেলা-মানচিত্র: বিভাগ বাছলে শুধু সেই বিভাগ বড় হয়ে জেলার নামসহ দেখায়। ড্যাশবোর্ড ও পাবলিক ভ্রমণ পাতা দুটোতেই।
import { useState } from "react";
import { DISTRICT_PATHS, MAP_VIEWBOX } from "@/app/dashboard/trips/districtPaths";
import { bn } from "@/i18n/bn";
import { DISTRICTS, DIVISIONS, type Division } from "@/lib/districts";
import { labelPoint, zoomBox } from "@/lib/mapGeometry";

// বড় করা অবস্থায় না-যাওয়া জেলার সীমানাও যেন স্পষ্ট থাকে
const ZOOM_STROKE = "color-mix(in srgb, var(--text) 40%, var(--surface))";

export function DistrictZoomMap({
  fills,
  label,
  picked = null,
  onPick,
  zoom: controlled,
  onZoom,
}: {
  fills: Readonly<Record<string, string>>;
  label: string;
  picked?: string | null;
  onPick?: (id: string | null) => void;
  /** বাইরে থেকে বিভাগ নিয়ন্ত্রণ করতে (পাবলিক তালিকা মেলাতে); না দিলে নিজেই রাখে */
  zoom?: Division | null;
  onZoom?: (d: Division | null) => void;
}) {
  const [own, setOwn] = useState<Division | null>(null);
  const zoom = controlled !== undefined ? controlled : own;
  const shown = zoom ? DISTRICTS.filter((d) => d.division === zoom) : DISTRICTS;
  const box = zoom ? zoomBox(shown.map((d) => DISTRICT_PATHS[d.id]!)) : null;
  // বড় করলে রেখার পুরুত্ব যাতে পর্দায় একই দেখায়
  const scale = box ? box.w / 700 : 1;

  return (
    <>
      <div role="group" aria-label={bn.trips.mapZoomLabel} className="flex gap-2 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {[null, ...DIVISIONS].map((d) => (
          <button key={d ?? "all"} type="button" aria-pressed={zoom === d} onClick={() => { (onZoom ?? setOwn)(d); onPick?.(null); }} className={`min-h-11 shrink-0 rounded-full px-4 text-sm ${zoom === d ? "bg-btn-bg text-btn-tx" : "border border-line"}`}>
            {d ?? bn.trips.mapWhole}
          </button>
        ))}
      </div>

      <svg viewBox={box ? `${box.x} ${box.y} ${box.w} ${box.h}` : MAP_VIEWBOX} role={onPick ? "group" : "img"} aria-label={label} className="mx-auto block w-full max-w-md">
        {shown.map((d) => (
          <path
            key={d.id}
            d={DISTRICT_PATHS[d.id]}
            fill={fills[d.id]}
            stroke={picked === d.id ? "var(--text)" : zoom ? ZOOM_STROKE : "var(--surface)"}
            strokeWidth={(picked === d.id ? 4 : 1.5) * scale}
            strokeLinejoin="round"
            onClick={onPick && (() => onPick(d.id))}
            className={onPick ? "cursor-pointer" : undefined}
          >
            <title>{d.name}</title>
          </path>
        ))}
        {box &&
          shown.map((d) => {
            const at = labelPoint(DISTRICT_PATHS[d.id]!);
            return (
              <text key={d.id} x={at.x} y={at.y} textAnchor="middle" dominantBaseline="middle" fontSize={box.w / 32} fontWeight={600} fill="var(--text)" stroke="var(--surface)" strokeWidth={box.w / 130} strokeLinejoin="round" paintOrder="stroke" className="pointer-events-none select-none">
                {d.name}
              </text>
            );
          })}
      </svg>
    </>
  );
}
