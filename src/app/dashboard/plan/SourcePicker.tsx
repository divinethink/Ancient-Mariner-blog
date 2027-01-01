"use client";

import { bn } from "@/i18n/bn";
import { BOOK_TITLE_MAX } from "@/lib/books";
import { matchesTrip, TRIP_PLACE_MAX } from "@/lib/trips";
import { chip, field } from "./shared";

export type Choice = { id: string; name: string };
/** `isNew` = সেভের সময় তাক/ভ্রমণ তালিকায়ও তৈরি হবে */
export type Pick = Choice & { isNew: boolean };

type Props = {
  kind: "book" | "travel";
  choices: readonly Choice[];
  /** এই বছরে আগেই যোগ করা */
  taken: ReadonlySet<string>;
  query: string;
  onQuery: (q: string) => void;
  pick: Pick | null;
  onPick: (p: Choice | null) => void;
  onAddNew: () => void;
};

export function SourcePicker({ kind, choices, taken, query, onQuery, pick, onPick, onAddNew }: Props) {
  const t = bn.plan;
  if (pick)
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-btn-bg bg-surface p-3">
        <p className="min-w-0 break-words text-sm font-semibold">{t.chosen(pick.name)}</p>
        <button type="button" onClick={() => onPick(null)} className={chip}>
          {t.changePick}
        </button>
      </div>
    );
  const name = query.trim();
  const found = choices.filter((c) => matchesTrip(query, [c.name]));
  const free = found.filter((c) => !taken.has(c.id)).slice(0, 8);
  const same = choices.find((c) => c.name.trim().toLowerCase() === name.toLowerCase());
  return (
    <div className="space-y-2">
      <label className="block text-sm">
        {t.searchSource[kind]}
        <input
          type="search"
          value={query}
          maxLength={kind === "book" ? BOOK_TITLE_MAX : TRIP_PLACE_MAX}
          onChange={(e) => onQuery(e.target.value)}
          className={`${field} mt-1`}
        />
      </label>
      {free.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {free.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onPick(c)} className="min-h-11 w-full break-words px-3 py-2 text-left">
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {name !== "" &&
        (same ? (
          taken.has(same.id) && <p className="text-sm text-muted">{t.alreadyThere}</p>
        ) : (
          <button type="button" onClick={onAddNew} className={`${chip} w-full break-words py-2`}>
            ＋ {t.addNew(name, kind)}
          </button>
        ))}
    </div>
  );
}
