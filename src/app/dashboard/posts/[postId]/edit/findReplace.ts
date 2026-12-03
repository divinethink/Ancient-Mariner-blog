// খুঁজুন ও বদলান (এডিটর): শুধু decoration + নির্বাচন — doc/স্কিমা অপরিবর্তিত; বদলানো = সাধারণ transaction (পূর্বাবস্থা কাজ করে)।
import { Extension, type Editor } from "@tiptap/react";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { findInText } from "@/lib/findReplace";

export type Match = { from: number; to: number };
type FindState = { query: string; matches: Match[]; current: number };

const key = new PluginKey<FindState>("findReplace");
const EMPTY: FindState = { query: "", matches: [], current: 0 };

function collect(doc: PMNode, query: string): Match[] {
  const out: Match[] = [];
  if (!query) return out;
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    // ছবি/line-break = ১ অক্ষরের চিহ্ন, তাই offset → pos সরাসরি (pos + 1 + offset)
    const text = node.textBetween(0, node.content.size, undefined, "\ufffc");
    for (const i of findInText(text, query)) out.push({ from: pos + 1 + i, to: pos + 1 + i + query.length });
    return false;
  });
  return out;
}

export const FindReplace = Extension.create({
  name: "findReplace",
  addProseMirrorPlugins() {
    return [
      new Plugin<FindState>({
        key,
        state: {
          init: () => EMPTY,
          apply(tr, prev) {
            const meta = tr.getMeta(key) as { query: string; current: number } | undefined;
            const query = meta ? meta.query : prev.query;
            if (!meta && !tr.docChanged) return prev;
            const matches = collect(tr.doc, query);
            const wanted = meta ? meta.current : prev.current;
            const current = matches.length === 0 ? 0 : Math.min(Math.max(wanted, 0), matches.length - 1);
            return { query, matches, current };
          },
        },
        props: {
          decorations(state) {
            const s = key.getState(state);
            if (!s || s.matches.length === 0) return DecorationSet.empty;
            return DecorationSet.create(
              state.doc,
              s.matches.map((m, i) => Decoration.inline(m.from, m.to, { class: i === s.current ? "fr-hit fr-cur" : "fr-hit" })),
            );
          },
        },
      }),
    ];
  },
});

export function readFind(ed: Editor): FindState {
  return key.getState(ed.state) ?? EMPTY;
}

/** query বসায় (খালি = সাফ); current বাছা মিলে selection নিয়ে যায় (focus নেয় না — বারের ঘর focus-এ থাকে) */
export function setFind(ed: Editor, query: string, current = 0) {
  ed.view.dispatch(ed.state.tr.setMeta(key, { query, current }));
  goTo(ed);
}

export function step(ed: Editor, dir: 1 | -1) {
  const s = readFind(ed);
  if (s.matches.length === 0) return;
  const next = (s.current + dir + s.matches.length) % s.matches.length;
  ed.view.dispatch(ed.state.tr.setMeta(key, { query: s.query, current: next }));
  goTo(ed);
}

function goTo(ed: Editor) {
  const s = readFind(ed);
  const m = s.matches[s.current];
  if (!m) return;
  ed.view.dispatch(ed.state.tr.setSelection(TextSelection.create(ed.state.doc, m.from, m.to)).scrollIntoView());
}

/** বর্তমান মিলটা বদলায়; তারপর পরের মিলে যায়। ফেরত: বদলানো হলো কিনা */
export function replaceCurrent(ed: Editor, text: string): boolean {
  const s = readFind(ed);
  const m = s.matches[s.current];
  if (!m) return false;
  // বদলানো লেখায় query নিজেই থাকলে (যেমন a → aa) সেগুলো টপকে পরের আসল মিলে যাই, নইলে একই জায়গায় আটকে যেত
  const skip = findInText(text, s.query).length;
  ed.view.dispatch(ed.state.tr.insertText(text, m.from, m.to).setMeta(key, { query: s.query, current: s.current + skip }));
  goTo(ed);
  return true;
}

/** সব মিল একটাই transaction-এ (শেষ থেকে শুরু, অবস্থান না গুলিয়ে) ⇒ একবার পূর্বাবস্থায় সব ফেরে। ফেরত: বদলানো সংখ্যা */
export function replaceAll(ed: Editor, text: string): number {
  const s = readFind(ed);
  if (s.matches.length === 0) return 0;
  const tr = ed.state.tr;
  for (let i = s.matches.length - 1; i >= 0; i--) tr.insertText(text, s.matches[i].from, s.matches[i].to);
  ed.view.dispatch(tr.setMeta(key, { query: s.query, current: 0 }));
  return s.matches.length;
}
