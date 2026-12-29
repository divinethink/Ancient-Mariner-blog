// সব Word ডাউনলোডের (বই-তালিকা, দিনলিপি, লেখা-সংগ্রহ) সাধারণ ডিজাইন: ফন্ট, রং, A4, header ও পৃষ্ঠা-নম্বর।
type Docx = typeof import("docx");

export const BN_FONT = "Noto Serif Bengali";
/** Latin = Cambria; বাংলা (complex script) = Noto Serif Bengali (ফাইলে এমবেড হয়) */
export const DOCX_FONT = { ascii: "Cambria", hAnsi: "Cambria", eastAsia: "Cambria", cs: BN_FONT } as const;
export const NAVY = "1F3A68";
export const MUTED = "6B5B45";
export const A4 = { width: 11906, height: 16838 };
export const MARGIN = 1134; // ২ সেমি
export const PAGE = { size: A4, margin: { top: MARGIN + 283, right: MARGIN, bottom: MARGIN, left: MARGIN } };
const FONT_URL = "/fonts/book/NotoSerifBengali-Regular.ttf";

/** ব্রাউজারে ফন্ট আনা; না পেলে undefined, তখন ফন্ট এমবেড ছাড়াই ফাইল তৈরি হয় */
export async function loadDocxFont(): Promise<Uint8Array | undefined> {
  try {
    const res = await fetch(FONT_URL);
    return res.ok ? new Uint8Array(await res.arrayBuffer()) : undefined;
  } catch {
    return undefined;
  }
}

// docx-এর টাইপ Buffer চায়, কিন্তু ভেতরে শুধু Uint8Array-র কাজই করে
export const embeddedFonts = (font: Uint8Array | undefined) => (font ? { fonts: [{ name: BN_FONT, data: font as unknown as Buffer }] } : {});

/** প্রচ্ছদের পরের অংশের header (ডানে নাম, নিচে রেখা) ও footer (মাঝে পৃষ্ঠা-নম্বর) */
export function pageFrame(d: Docx, title: string, accent: string = NAVY, muted: string = MUTED) {
  return {
    headers: {
      default: new d.Header({
        children: [
          new d.Paragraph({
            alignment: d.AlignmentType.RIGHT,
            spacing: { after: 0 },
            border: { bottom: { style: d.BorderStyle.SINGLE, size: 6, space: 4, color: accent } },
            children: [new d.TextRun({ text: title, size: 18, sizeComplexScript: 18, color: muted })],
          }),
        ],
      }),
    },
    footers: {
      default: new d.Footer({
        children: [
          new d.Paragraph({
            alignment: d.AlignmentType.CENTER,
            children: [new d.TextRun({ children: [d.PageNumber.CURRENT], size: 20, sizeComplexScript: 20, color: muted })],
          }),
        ],
      }),
    },
  };
}
