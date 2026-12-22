import { bn } from "@/i18n/bn";
import { bnNum } from "./shared";

const FIVE = [1, 2, 3, 4, 5] as const;

/** রেটিং দেখানো (পড়ার জন্য) */
export function Stars({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span role="img" aria-label={bn.shelf.ratingStar(bnNum(value))} className={`whitespace-nowrap tracking-tight ${className}`}>
      {FIVE.map((n) => (
        <span key={n} aria-hidden className={n <= value ? "text-accent-text" : "text-line"}>★</span>
      ))}
    </span>
  );
}

/** রেটিং দেওয়া; একই তারায় আবার চাপলে রেটিং সরে যায় (০) */
export function StarInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div role="group" aria-label={bn.shelf.ratingLabel} className="flex justify-center gap-1">
      {FIVE.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value === n}
          aria-label={bn.shelf.ratingStar(bnNum(n))}
          onClick={() => onChange(value === n ? 0 : n)}
          className={`size-12 text-4xl leading-none transition-transform active:scale-90 motion-reduce:transition-none ${n <= value ? "text-accent-text" : "text-muted/40"}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}
