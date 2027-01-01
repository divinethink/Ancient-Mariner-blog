"use client";

import { useState } from "react";
import { bn } from "@/i18n/bn";
import { parseGoal } from "@/lib/books";
import { targetFraction } from "@/lib/plan";
import { chip, field, num } from "./shared";

type Props = {
  kind: "book" | "travel";
  done: number;
  /** ০ = লক্ষ্য নেই */
  target: number;
  busy: boolean;
  onSave: (target: number) => void;
};

/** বছরের সংখ্যা-লক্ষ্য; তাক ও ভ্রমণ পাতার সাথে একই মান */
export function YearTarget({ kind, done, target, busy, onSave }: Props) {
  const t = bn.plan;
  const [text, setText] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const fraction = targetFraction(done, target);

  return (
    <div className="border-t border-line bg-bg px-5 py-3">
      {text === null ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 text-sm">
              <span className="block font-semibold">{t.targetTitle[kind]}</span>
              <span className="block text-muted">{target ? t.targetCount(num(done), num(target)) : t.targetNone}</span>
              {target > 0 && <span className="block text-xs text-muted">{t.targetCounted}</span>}
            </p>
            <button
              type="button"
              onClick={() => {
                setText(target ? num(target) : "");
                setInvalid(false);
              }}
              className={`${chip} shrink-0 bg-surface`}
            >
              {target ? t.targetEdit : t.targetSet}
            </button>
          </div>
          {fraction !== null && (
            <span aria-hidden className="mt-2 block h-2 overflow-hidden rounded-full bg-line">
              <span className="block h-full rounded-full bg-btn-bg" style={{ width: `${Math.round(fraction * 100)}%` }} />
            </span>
          )}
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const n = parseGoal(text);
            if (n === null) return setInvalid(true);
            onSave(n);
            setText(null);
          }}
          className="space-y-2"
        >
          <label className="block text-sm">
            {t.targetInput}
            <input autoFocus value={text} inputMode="numeric" maxLength={3} onChange={(e) => setText(e.target.value)} className={`${field} mt-1`} />
          </label>
          {invalid && (
            <p role="alert" className="text-sm text-accent-text">
              {t.targetInvalid}
            </p>
          )}
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={`${chip} bg-btn-bg text-btn-tx`}>
              {t.save}
            </button>
            <button type="button" onClick={() => setText(null)} className={chip}>
              {bn.ideas.cancel}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
