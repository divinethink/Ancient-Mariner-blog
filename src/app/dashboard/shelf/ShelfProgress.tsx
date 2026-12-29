"use client";

import { useState } from "react";
import { bn } from "@/i18n/bn";
import { parseGoal } from "@/lib/books";
import { bnNum, field, pill, primaryPill } from "./shared";

type Stat = { id?: string; name: string; total: number; finished: number };
type Props = {
  title: string;
  total: number;
  finished: number;
  year: number;
  yearFinished: number;
  /** undefined = এখনো আনা যায়নি (লক্ষ্যের অংশ লুকানো); ০ = লক্ষ্য নেই */
  goal: number | undefined;
  onGoal: (n: number) => Promise<boolean>;
  categories: readonly Stat[];
  onCategory: (name: string) => void;
};

const percentOf = (part: number, whole: number) => (whole ? Math.min(100, Math.round((part / whole) * 100)) : 0);

function Bar({ label, percent, thin }: { label: string; percent: number; thin?: boolean }) {
  return (
    <span role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className={`block overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--text)_10%,transparent)] ${thin ? "h-1.5" : "h-2.5"}`}>
      <span className="block h-full rounded-full bg-[linear-gradient(90deg,color-mix(in_srgb,var(--btn-bg)_70%,var(--today)),var(--btn-bg))] transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
    </span>
  );
}

/** অগ্রগতি-কার্ড: সামগ্রিক, বছরের লক্ষ্য, ক্যাটাগরিভিত্তিক */
export function ShelfProgress({ title, total, finished, year, yearFinished, goal, onGoal, categories, onCategory }: Props) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const percent = percentOf(finished, total);

  async function save() {
    if (busy) return;
    const n = parseGoal(text);
    if (n === null) return setInvalid(true);
    setBusy(true);
    if (await onGoal(n)) setEditing(false);
    setBusy(false);
  }
  const edit = () => {
    setText(goal ? bnNum(goal) : "");
    setInvalid(false);
    setEditing(true);
  };

  return (
    <section aria-label={bn.shelf.progressLabel} className="mb-4 overflow-hidden rounded-3xl border border-line bg-[linear-gradient(140deg,color-mix(in_srgb,var(--accent)_20%,var(--surface)),var(--surface)_70%)] shadow-[0_10px_30px_-18px_rgba(0,0,0,.45)]">
      <div className="px-4 pb-1 pt-4">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm">
            <span className="block truncate font-serif text-lg font-bold">{title}</span>
            <span className="text-muted">{bn.shelf.progress(bnNum(finished), bnNum(total))}</span>
          </p>
          <p className="font-serif text-3xl font-bold leading-none text-accent-text">{bnNum(percent)}<span className="text-lg">%</span></p>
        </div>
        <div className="mt-2">
          <Bar label={bn.shelf.progressLabel} percent={percent} />
        </div>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm">
          <span className="min-w-0 truncate text-muted">
            🎯 {goal ? `${bn.shelf.goalTitle(bnNum(year))}: ${bn.shelf.goalCount(bnNum(yearFinished), bnNum(goal))}` : bn.shelf.yearCount(bnNum(yearFinished), bnNum(year))}
          </span>
          <span className="shrink-0 font-semibold text-accent-text">
            {bn.shelf.details} <span aria-hidden className={`inline-block transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}>▾</span>
          </span>
        </button>
      </div>

      {open && (
        <>
      <div className="border-t border-line px-5 py-3">
        {editing ? (
          <div className="space-y-2">
            <label className="block text-sm">
              {bn.shelf.goalInput}
              <input value={text} inputMode="numeric" maxLength={3} autoFocus onChange={(e) => { setText(e.target.value); setInvalid(false); }} className={`${field} mt-1`} />
            </label>
            <p role={invalid ? "alert" : undefined} className={`text-xs ${invalid ? "text-accent-text" : "text-muted"}`}>{invalid ? bn.shelf.goalInvalid : bn.shelf.goalHint}</p>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => void save()} className={primaryPill}>{bn.shelf.editSave}</button>
              <button type="button" onClick={() => setEditing(false)} className={pill}>{bn.ideas.cancel}</button>
            </div>
          </div>
        ) : goal ? (
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 text-sm">
                <span className="block font-semibold">🎯 {bn.shelf.goalTitle(bnNum(year))}</span>
                <span className="text-muted">{bn.shelf.goalCount(bnNum(yearFinished), bnNum(goal))} · {yearFinished >= goal ? bn.shelf.goalDone : bn.shelf.goalLeft(bnNum(goal - yearFinished))}</span>
              </p>
              <button type="button" aria-label={bn.shelf.goalEdit} onClick={edit} className="size-11 shrink-0 rounded-full border border-line text-muted">✎</button>
            </div>
            <div className="mt-2">
              <Bar label={bn.shelf.goalTitle(bnNum(year))} percent={percentOf(yearFinished, goal)} />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">🏆 {bn.shelf.yearCount(bnNum(yearFinished), bnNum(year))}</p>
            {goal === 0 && <button type="button" onClick={edit} className={`${pill} bg-surface`}>{bn.shelf.goalSet}</button>}
          </div>
        )}
      </div>

      {categories.length > 0 && (
        <div className="border-t border-line px-5 pb-4 pt-3">
          <p className="mb-1 text-sm font-semibold">{bn.shelf.categoryProgress}</p>
          <ul className="space-y-1">
            {categories.map((c) => (
              <li key={c.id ?? c.name}>
                <button type="button" onClick={() => onCategory(c.id ?? c.name)} className="block min-h-11 w-full text-left">
                  <span className="mb-1 flex justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate">{c.name}</span>
                    <span className="shrink-0 text-muted">{bnNum(c.finished)}/{bnNum(c.total)}</span>
                  </span>
                  <Bar label={c.name} percent={percentOf(c.finished, c.total)} thin />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
        </>
      )}
    </section>
  );
}
