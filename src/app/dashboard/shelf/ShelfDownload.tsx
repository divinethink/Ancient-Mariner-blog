"use client";

// বইয়ের তাকের পুরো তালিকা Word ফাইলে নামানো (শুধু read)।
import { useState } from "react";
import { getBookRepo } from "@/data/bookRepo.wire";
import { bn } from "@/i18n/bn";
import { dayKey, formatDate } from "@/lib/datetime";
import { loadDocxFont } from "@/lib/docxDesign";
import { useSiteTimezone } from "../SiteSettingsProvider";
import { bnNum } from "./shared";

const L = bn.shelf.doc;

export function ShelfDownload() {
  const tz = useSiteTimezone();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function download() {
    if (busy) return;
    setBusy(true);
    setMsg({ ok: true, text: L.working });
    try {
      const books = await (await getBookRepo()).list();
      if (books.length === 0) return setMsg({ ok: false, text: L.empty });
      const font = await loadDocxFont();
      const { buildBookListDocx, BOOK_DOCX_MIME } = await import("@/lib/bookListDocx");
      const now = Date.now();
      const read = books.filter((b) => b.status === "finished").length;
      const buf = await buildBookListDocx(
        books,
        {
          title: L.title,
          date: formatDate(now, tz),
          totals: L.totals(bnNum(books.length), bnNum(read)),
          toc: L.toc,
          summary: L.summary,
          list: L.list,
          other: L.other,
          colNo: L.colNo,
          colTitle: L.colTitle,
          colAuthor: L.colAuthor,
          colStatus: L.colStatus,
          colCategory: L.colCategory,
          colTotal: L.colTotal,
          colRead: L.read,
          allRow: L.allRow,
          status: { finished: L.read, reading: bn.shelf.reading, paused: bn.shelf.paused },
          count: (n) => L.count(bnNum(n)),
          num: bnNum,
        },
        font,
      );
      const url = URL.createObjectURL(new Blob([buf], { type: BOOK_DOCX_MIME }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `boier-tak-${dayKey(now, tz)}.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setMsg({ ok: true, text: L.done });
    } catch {
      setMsg({ ok: false, text: L.failed });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" disabled={busy} onClick={() => void download()} className="min-h-11 text-accent-text underline disabled:opacity-50">
        {L.button}
      </button>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`order-last w-full text-sm ${msg.ok ? "text-muted" : "text-accent-text"}`}>
          {msg.text}
        </p>
      )}
    </>
  );
}
