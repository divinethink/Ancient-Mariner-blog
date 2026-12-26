"use client";

import { useEffect, useState } from "react";
import { getSiteSettingsRepo } from "@/data/siteSettingsRepo.wire";
import { bn } from "@/i18n/bn";
import { parseGoal } from "@/lib/books";
import { bnNum, field, pill, primaryPill } from "../shelf/shared";

/** বছরের ভ্রমণ-লক্ষ্য। শুধু তারিখ-সহ "গিয়েছি" ট্রিপ গোনা হয় */
export function TripGoal({ year, done }: { year: number; done: number }) {
  /** undefined = আনা যায়নি (বদলানোর বোতাম লুকানো); ০ = লক্ষ্য নেই */
  const [goal, setGoal] = useState<number | undefined>();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let dead = false;
    getSiteSettingsRepo()
      .then((r) => r.get())
      .then((s) => !dead && setGoal(s.travelGoal ?? 0))
      .catch(() => {});
    return () => {
      dead = true;
    };
  }, []);

  async function save() {
    if (busy) return;
    const n = parseGoal(text);
    if (n === null) return setError(bn.trips.goalInvalid);
    setBusy(true);
    try {
      await (await getSiteSettingsRepo()).setTravelGoal(n);
      setGoal(n);
      setEditing(false);
    } catch {
      setError(bn.trips.goalFailed);
    }
    setBusy(false);
  }
  const edit = () => {
    setText(goal ? bnNum(goal) : "");
    setError(null);
    setEditing(true);
  };
  const percent = goal ? Math.min(100, Math.round((done / goal) * 100)) : 0;

  return (
    <section className="mb-4 rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
      {editing ? (
        <div className="space-y-2">
          <label className="block text-sm">
            {bn.trips.goalInput}
            <input value={text} inputMode="numeric" maxLength={3} autoFocus onChange={(e) => { setText(e.target.value); setError(null); }} className={`${field} mt-1`} />
          </label>
          <p role={error ? "alert" : undefined} className={`text-xs ${error ? "text-accent-text" : "text-muted"}`}>{error ?? bn.trips.goalHint}</p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void save()} className={primaryPill}>{bn.trips.save}</button>
            <button type="button" onClick={() => setEditing(false)} className={pill}>{bn.ideas.cancel}</button>
          </div>
        </div>
      ) : goal ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 text-sm">
              <span className="block font-semibold">🎯 {bn.trips.goalTitle(bnNum(year))}</span>
              <span className="text-muted">{bn.trips.goalCount(bnNum(done), bnNum(goal))}{done >= goal ? ` · ${bn.trips.goalDone}` : ""}</span>
            </p>
            <button type="button" aria-label={bn.trips.goalEdit} onClick={edit} className="size-11 shrink-0 rounded-full border border-line text-muted">✎</button>
          </div>
          <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line">
            <span className="block h-full rounded-full bg-btn-bg" style={{ width: `${percent}%` }} />
          </span>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted">🏆 {bn.trips.yearCount(bnNum(done), bnNum(year))}</p>
          {goal === 0 && <button type="button" onClick={edit} className={pill}>{bn.trips.goalSet}</button>}
        </div>
      )}
    </section>
  );
}
