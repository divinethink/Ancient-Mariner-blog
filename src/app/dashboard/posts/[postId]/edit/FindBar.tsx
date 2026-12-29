"use client";

// খুঁজুন ও বদলান বার (এডিটরের ⋯ মেনু থেকে): মিলের সংখ্যা, আগে/পরে, বদলান, সব বদলান
import type { Editor } from "@tiptap/react";
import { useEffect, useReducer, useRef, useState } from "react";
import { bn } from "@/i18n/bn";
import { FIND_MAX } from "@/lib/findReplace";
import { readFind, replaceAll, replaceCurrent, setFind, step } from "./findReplace";
import { useBackClose } from "@/components/useBackClose";

const t = bn.editor.find;
const box = "min-h-11 w-full rounded-xl border border-line bg-transparent px-3 text-base outline-none";
const btn = "min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-40";

export function FindBar({ editor, onClose }: { editor: Editor | null; onClose: () => void }) {
  useBackClose(true, onClose);
  const [q, setQ] = useState("");
  const [rep, setRep] = useState("");
  const [msg, setMsg] = useState("");
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  // editor-এর প্রতিটা বদলে (টাইপ/বদলানো/পূর্বাবস্থা) সংখ্যা হালনাগাদ
  useEffect(() => {
    if (!editor) return;
    editor.on("transaction", bump);
    return () => {
      editor.off("transaction", bump);
    };
  }, [editor]);
  // বার বন্ধ হলে হাইলাইট সাফ
  useEffect(() => {
    return () => {
      try {
        if (editor && !editor.isDestroyed) setFind(editor, "");
      } catch {
        // editor আর নেই — উপেক্ষা
      }
    };
  }, [editor]);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(""), 2500);
    return () => clearTimeout(id);
  }, [msg]);

  const s = editor && !editor.isDestroyed ? readFind(editor) : { query: "", matches: [], current: 0 };
  const count = s.matches.length;

  function onQuery(v: string) {
    const value = v.slice(0, FIND_MAX);
    setQ(value);
    if (editor) setFind(editor, value);
  }
  function doReplace() {
    if (!editor || count === 0) return;
    replaceCurrent(editor, rep);
  }
  function doReplaceAll() {
    if (!editor || count === 0) return;
    if (!confirm(t.confirmAll(count))) return;
    const n = replaceAll(editor, rep);
    setMsg(t.doneAll(n));
  }

  return (
    <div role="search" aria-label={t.title} className="mb-4 rounded-2xl border border-line bg-surface p-3">
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          value={q}
          lang="bn"
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && editor) step(editor, e.shiftKey ? -1 : 1);
            if (e.key === "Escape") onClose();
          }}
          placeholder={t.find}
          aria-label={t.find}
          className={box}
        />
        <button type="button" onClick={onClose} aria-label={t.close} className="min-h-11 min-w-11 rounded-full text-lg">
          ✕
        </button>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <input
          value={rep}
          lang="bn"
          onChange={(e) => setRep(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && onClose()}
          placeholder={t.replaceWith}
          aria-label={t.replaceWith}
          className={box}
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span role="status" className="mr-auto text-sm text-muted">
          {msg || (q ? (count === 0 ? t.none : t.counter(s.current + 1, count)) : "")}
        </span>
        <button type="button" disabled={count === 0} onClick={() => editor && step(editor, -1)} aria-label={t.prev} className={btn}>
          ‹
        </button>
        <button type="button" disabled={count === 0} onClick={() => editor && step(editor, 1)} aria-label={t.next} className={btn}>
          ›
        </button>
        <button type="button" disabled={count === 0} onClick={doReplace} className={btn}>
          {t.replace}
        </button>
        <button type="button" disabled={count === 0} onClick={doReplaceAll} className={btn}>
          {t.replaceAll}
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">{t.hint}</p>
    </div>
  );
}
