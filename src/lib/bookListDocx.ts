// বইয়ের তাক → Word (.docx): ব্রাউজারে তৈরি, শুধু read। `docx` lazy import (প্রথম লোডে ঢোকে না)।
// A4: প্রচ্ছদ (header/footer ছাড়া) → ক্লিকযোগ্য সূচিপত্র ও সারসংক্ষেপ → ক্যাটাগরি-ভিত্তিক টেবিল।
// সূচি Word-এর TOC field নয় (ফোনে হাতে Update লাগে), বুকমার্কে সরাসরি লিংক।
import type { Paragraph, Table } from "docx";
import { groupBooks, type ListBook } from "./bookList";
import { DOCX_FONT as FONT, MARGIN, A4, MUTED, NAVY, PAGE as page, embeddedFonts, pageFrame } from "./docxDesign";

export const BOOK_DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const GRID = "8A94A8";
const TINT = "EEF1F7";
const WIDTH = A4.width - 2 * MARGIN;
const LIST_COLS = [800, 4638, 2600, 1600];
const SUM_COLS = [5638, 2000, 2000];

export type BookDocxLabels = {
  title: string;
  date: string;
  totals: string;
  toc: string;
  summary: string;
  list: string;
  other: string;
  colNo: string;
  colTitle: string;
  colAuthor: string;
  colStatus: string;
  colCategory: string;
  colTotal: string;
  colRead: string;
  allRow: string;
  status: Record<string, string>;
  count: (n: number) => string;
  num: (n: number) => string;
};

/** বই → .docx বাইট। `font` দিলে Word ফাইলের ভেতরে এমবেড হয় */
export async function buildBookListDocx(books: readonly ListBook[], L: BookDocxLabels, font?: Uint8Array): Promise<ArrayBuffer> {
  const d = await import("docx");
  const groups = groupBooks(books, L.other);

  const run = (text: string, o: { size?: number; bold?: boolean; color?: string } = {}) =>
    new d.TextRun({
      text,
      color: o.color,
      size: o.size,
      sizeComplexScript: o.size,
      bold: o.bold,
      boldComplexScript: o.bold,
    });
  const center = (text: string, size: number, o: { before?: number; after?: number; bold?: boolean; color?: string } = {}) =>
    new d.Paragraph({
      alignment: d.AlignmentType.CENTER,
      spacing: { before: o.before ?? 0, after: o.after ?? 120 },
      children: [run(text, { size, ...(o.bold ? { bold: true } : {}), color: o.color ?? NAVY })],
    });

  const line = { style: d.BorderStyle.SINGLE, size: 6, color: GRID };
  const borders = { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line };

  /** সব ঘরে রেখা; প্রথম সারি শিরোনাম (নতুন পাতায় আবার আসে) */
  const table = (cols: number[], head: string[], rows: string[][], center_: number[], boldLast = false): Table => {
    const row = (cells: string[], o: { head?: boolean; bold?: boolean }) =>
      new d.TableRow({
        tableHeader: o.head,
        cantSplit: true,
        children: cells.map(
          (text, i) =>
            new d.TableCell({
              width: { size: cols[i]!, type: d.WidthType.DXA },
              verticalAlign: d.VerticalAlign.CENTER,
              margins: { top: 60, bottom: 60, left: 110, right: 110 },
              ...(o.head ? { shading: { type: d.ShadingType.CLEAR, color: "auto", fill: NAVY } } : o.bold ? { shading: { type: d.ShadingType.CLEAR, color: "auto", fill: TINT } } : {}),
              children: [
                new d.Paragraph({
                  alignment: center_.includes(i) ? d.AlignmentType.CENTER : d.AlignmentType.LEFT,
                  spacing: { before: 0, after: 0, line: 276 },
                  children: [run(text, { ...(o.head ? { bold: true, color: "FFFFFF" } : o.bold ? { bold: true } : {}) })],
                }),
              ],
            }),
        ),
      });
    return new d.Table({
      width: { size: WIDTH, type: d.WidthType.DXA },
      columnWidths: cols,
      layout: d.TableLayoutType.FIXED,
      borders,
      rows: [row(head, { head: true }), ...rows.map((r, i) => row(r, { bold: boldLast && i === rows.length - 1 }))],
    });
  };

  const heading = (text: string, level: 1 | 2, anchor: string, pageBreakBefore = false) =>
    new d.Paragraph({
      heading: level === 1 ? d.HeadingLevel.HEADING_1 : d.HeadingLevel.HEADING_2,
      pageBreakBefore,
      children: [new d.Bookmark({ id: anchor, children: [run(text)] })],
    });
  const link = (text: string, anchor: string, level: 1 | 2) =>
    new d.Paragraph({
      indent: { left: level === 2 ? 440 : 0 },
      spacing: { after: 60 },
      children: [new d.InternalHyperlink({ anchor, children: [run(text, { color: NAVY, ...(level === 1 ? { bold: true } : {}) })] })],
    });

  const read = groups.reduce((n, g) => n + g.finished, 0);

  const cover: Paragraph[] = [
    center(L.title, 72, { before: 4200, after: 240, bold: true }),
    new d.Paragraph({
      spacing: { after: 320 },
      indent: { left: 2800, right: 2800 },
      border: { bottom: { style: d.BorderStyle.DOUBLE, size: 8, space: 1, color: NAVY } },
      children: [],
    }),
    center(L.totals, 30, { after: 200, color: MUTED }),
    center(L.date, 24, { before: 5200, color: MUTED }),
  ];

  const body: (Paragraph | Table)[] = [
    new d.Paragraph({ spacing: { after: 200 }, children: [run(L.toc, { size: 36, bold: true, color: NAVY })] }),
    link(L.summary, "summary", 1),
    link(L.list, "list", 1),
    ...groups.map((g, i) => link(`${g.name} (${L.count(g.books.length)})`, `cat${i}`, 2)),
    heading(L.summary, 1, "summary"),
    table(
      SUM_COLS,
      [L.colCategory, L.colTotal, L.colRead],
      [...groups.map((g) => [g.name, L.num(g.books.length), L.num(g.finished)]), [L.allRow, L.num(books.length), L.num(read)]],
      [1, 2],
      true,
    ),
    heading(L.list, 1, "list", true),
    ...groups.flatMap((g, i) => [
      heading(`${g.name} (${L.count(g.books.length)})`, 2, `cat${i}`),
      table(
        LIST_COLS,
        [L.colNo, L.colTitle, L.colAuthor, L.colStatus],
        g.books.map((b, n) => [L.num(n + 1), b.title, b.author, L.status[b.status] ?? ""]),
        [0, 3],
      ),
    ]),
  ];

  const headStyle = (size: number, before: number) => ({
    run: { font: FONT, size, sizeComplexScript: size, bold: true, boldComplexScript: true, color: NAVY },
    paragraph: { spacing: { before, after: 160 }, keepNext: true },
  });
  const file = new d.Document({
    title: L.title,
    ...embeddedFonts(font),
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 22, sizeComplexScript: 22, language: { value: "en-US", bidirectional: "bn-BD" } },
          paragraph: { spacing: { line: 312, after: 120 } },
        },
        heading1: headStyle(34, 360),
        heading2: headStyle(28, 320),
      },
    },
    sections: [
      {
        properties: { page },
        children: cover,
      },
      {
        properties: { page: { ...page, pageNumbers: { start: 1 } } },
        ...pageFrame(d, L.title),
        children: body,
      },
    ],
  });
  return d.Packer.toArrayBuffer(file);
}
