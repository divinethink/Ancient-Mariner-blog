"use client";

import { useEffect, useState } from "react";
import { carryToNextYear } from "@/data/planCarry";
import type { Plan } from "@/data/planRepo";
import { getPlanRepo } from "@/data/planRepo.wire";
import { bn } from "@/i18n/bn";
import { carriedIds } from "@/lib/plan";
import { DiarySheet } from "../diary/DiarySheet";
import { STATUS_LABEL, num, primary, type Row } from "./shared";

type Props = {
  year: number;
  /** এই বছরের বাকি লক্ষ্য */
  items: Row[];
  custom: Plan["customSections"];
  onClose: () => void;
  onDone: () => void;
};

/** বাকি লক্ষ্য বেছে পরের বছরে নেওয়া */
export function CarrySheet({ year, items, custom, onClose, onDone }: Props) {
  const t = bn.plan.carry;
  const next = year + 1;
  const [there, setThere] = useState<Set<string> | null>(null);
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let dead = false;
    getPlanRepo()
      .then((r) => r.listItems(next))
      .then((later) => {
        if (dead) return;
        setThere(carriedIds(items, later));
        setFailed("");
      })
      .catch(() => !dead && setFailed(bn.plan.loadFailed));
    return () => {
      dead = true;
    };
    // খোলার সময়ের তালিকা ধরে কাজ হয়
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next, attempt]);

  const open = there ? items.filter((i) => !there.has(i.id)) : [];
  const chosen = open.filter((i) => picked.has(i.id));
  const toggle = (id: string) =>
    setPicked((old) => {
      const copy = new Set(old);
      if (!copy.delete(id)) copy.add(id);
      return copy;
    });

  async function save() {
    if (busy || chosen.length === 0) return;
    setBusy(true);
    setFailed("");
    try {
      await carryToNextYear(await getPlanRepo(), year, chosen, custom);
      onDone();
    } catch {
      setFailed(bn.plan.saveFailed);
      setBusy(false);
    }
  }

  return (
    <DiarySheet
      title={t.title(num(next))}
      closeLabel={bn.ideas.close}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          {failed && (
            <p role="alert" className="text-sm text-accent-text">
              {failed}
            </p>
          )}
          <button type="button" disabled={busy || chosen.length === 0} onClick={() => void save()} className={primary}>
            {busy ? bn.plan.saving : t.save(num(chosen.length))}
          </button>
        </>
      }
    >
      <p className="text-sm text-muted">{t.intro(num(year))}</p>
      {!there ? (
        failed ? (
          <button type="button" onClick={() => setAttempt((a) => a + 1)} className="min-h-11 rounded-full border border-line px-4 text-sm">
            {bn.ideas.retry}
          </button>
        ) : (
          <p role="status" className="text-muted">{bn.plan.loading}</p>
        )
      ) : (
        <>
          {open.length > 1 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setPicked(chosen.length === open.length ? new Set() : new Set(open.map((i) => i.id)))}
              className="min-h-11 rounded-full border border-line px-4 text-sm"
            >
              {chosen.length === open.length ? t.none : t.all}
            </button>
          )}
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {items.map((i) => {
              const done = there.has(i.id);
              return (
                <li key={i.id}>
                  <label className="flex min-h-11 items-center gap-3 p-3">
                    <input
                      type="checkbox"
                      checked={done || picked.has(i.id)}
                      disabled={busy || done}
                      onChange={() => toggle(i.id)}
                      className="size-6 shrink-0 accent-[var(--btn-bg)]"
                    />
                    <span className="min-w-0">
                      <span className="block break-words font-semibold">{i.title || bn.plan.linked}</span>
                      <span className="text-sm text-muted">{done ? t.already(num(next)) : STATUS_LABEL[i.status]}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </DiarySheet>
  );
}
