"use client";

import { useEffect, useState } from "react";
import { Toggle } from "@/components/ui/Toggle";
import { getPublicTravelRepo } from "@/data/publicTravel.wire";
import { triggerSiteRebuild } from "@/data/rebuildClient";
import { getTripRepo } from "@/data/tripRepo.wire";
import { bn } from "@/i18n/bn";
import { TRAVEL_KEYS, buildPublicTravel, type TravelKey, type TravelSections } from "@/lib/publicTravel";

const t = bn.customize;

/** পাবলিক ভ্রমণ পাতার সুইচ। চাপলেই সেভ হয় (নিচের 'সেভ' বোতামের অপেক্ষা নেই) */
export function PublicTravelCard() {
  const [sections, setSections] = useState<TravelSections | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let dead = false;
    getPublicTravelRepo()
      .then((r) => r.get())
      .then((v) => !dead && setSections(v.sections))
      .catch(() => !dead && setMsg(t.travelLoadFailed));
    return () => {
      dead = true;
    };
  }, []);

  async function change(k: TravelKey, on: boolean) {
    if (busy || !sections) return;
    setBusy(true);
    setMsg(t.saving);
    try {
      const next = { ...sections, [k]: on };
      const trips = await (await getTripRepo()).list();
      await (await getPublicTravelRepo()).set(buildPublicTravel(trips, next));
      setSections(next);
      setMsg((await triggerSiteRebuild()) ? t.saved : t.savedNoRebuild);
    } catch {
      setMsg(t.saveFailed);
    }
    setBusy(false);
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="font-semibold">{t.travelTitle}</h2>
      <p className="mb-2 text-sm text-muted">{t.travelHint}</p>
      {sections && TRAVEL_KEYS.map((k) => <Toggle key={k} label={bn.public.travelParts[k]} checked={sections[k]} onChange={(v) => void change(k, v)} />)}
      {msg && (
        <p role="status" className="mt-2 text-sm text-muted">
          {msg}
        </p>
      )}
    </div>
  );
}
