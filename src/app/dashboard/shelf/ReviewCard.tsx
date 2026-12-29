import { Icon } from "@/components/icons";
import { bn } from "@/i18n/bn";
import { bnNum } from "./shared";

const FIVE = [1, 2, 3, 4, 5] as const;

type Props = {
  rating: number;
  review: string;
  busy: boolean;
  /** null = রেটিং সরানো */
  onRate: (n: number | null) => void;
  /** মন্তব্য লেখার শিট খোলা */
  onWrite: () => void;
};

/** শেষ-করা বইয়ের রেটিং ও মন্তব্য এক কার্ডে; তারায় চাপলেই সেভ, একই তারায় আবার চাপলে সরে যায় */
export function ReviewCard({ rating, review, busy, onRate, onWrite }: Props) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-2 py-1 pl-4 pr-1">
        <span className="text-sm text-muted">{bn.shelf.yourRating}</span>
        <div role="group" aria-label={bn.shelf.yourRating} className="flex">
          {FIVE.map((n) => (
            <button
              key={n}
              type="button"
              disabled={busy}
              aria-pressed={rating === n}
              aria-label={bn.shelf.ratingStar(bnNum(n))}
              onClick={() => onRate(rating === n ? null : n)}
              className={`size-11 text-2xl leading-none transition-transform active:scale-90 disabled:opacity-60 motion-reduce:transition-none ${n <= rating ? "text-accent-text" : "text-muted/40"}`}
            >
              ★
            </button>
          ))}
        </div>
      </div>
      <button type="button" disabled={busy} onClick={onWrite} className="flex min-h-12 w-full items-center gap-3 border-t border-line px-4 py-2.5 text-left disabled:opacity-60">
        <span className={`line-clamp-2 min-w-0 flex-1 whitespace-pre-line break-words font-serif text-base ${review ? "" : "text-muted"}`}>{review || bn.shelf.reviewWrite}</span>
        <span className="shrink-0 text-muted">
          <Icon name="edit" size={18} />
        </span>
      </button>
    </div>
  );
}
