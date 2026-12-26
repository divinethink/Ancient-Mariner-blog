// ঘোরা জেলার মানচিত্র PNG বানিয়ে শেয়ার করে। ছবিতে শুধু ঘোরা জেলা ও সংখ্যা; জায়গার নাম, নোট, খরচ, পরিকল্পনা নয়।
import { bn } from "@/i18n/bn";
import { DISTRICTS } from "@/lib/districts";
import { labelPoint } from "@/lib/mapGeometry";
import { TRAVEL_FILL } from "@/lib/publicTravel";
import { DISTRICT_PATHS } from "./districtPaths";

const W = 1080;
const H = 1440;
const SHARP = 2; // ছোট নামগুলো বড় করে দেখলেও যেন স্পষ্ট থাকে

async function draw(host: HTMLElement, been: ReadonlySet<string>, count: string, percent: string): Promise<Blob> {
  // canvas CSS variable বোঝে না, তাই থিমের রং আগে বের করে নেওয়া
  const probe = host.appendChild(document.createElement("span"));
  const color = (value: string) => {
    probe.style.color = value;
    return getComputedStyle(probe).color;
  };
  const paint = { bg: color("var(--surface)"), text: color("var(--text)"), muted: color("var(--muted)"), been: color(TRAVEL_FILL.been), none: color(TRAVEL_FILL.none) };
  probe.className = "font-serif";
  const family = getComputedStyle(probe).fontFamily;
  probe.remove();

  const canvas = document.createElement("canvas");
  canvas.width = W * SHARP;
  canvas.height = H * SHARP;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.scale(SHARP, SHARP);
  const visited = DISTRICTS.filter((d) => been.has(d.id));
  const lines = [bn.trips.mapTitle, count, percent, bn.trips.mapCredit, ...visited.map((d) => d.name)].join(" ");
  await Promise.all([400, 700].map((weight) => document.fonts.load(`${weight} 40px ${family}`, lines)));

  const text = (value: string, y: number, size: number, weight: number, fill: string) => {
    ctx.font = `${weight} ${size}px ${family}`;
    ctx.fillStyle = fill;
    ctx.textAlign = "center";
    ctx.fillText(value, W / 2, y, W - 80);
  };
  ctx.fillStyle = paint.bg;
  ctx.fillRect(0, 0, W, H);
  text(bn.trips.mapTitle, 100, 60, 700, paint.text);
  text(`${count} · ${percent}`, 170, 40, 400, paint.muted);
  text(bn.trips.mapCredit, H - 40, 24, 400, paint.muted);

  const scale = 1.12;
  ctx.translate((W - 700 * scale) / 2, 215);
  ctx.scale(scale, scale);
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.strokeStyle = paint.bg;
  for (const d of DISTRICTS) {
    const path = new Path2D(DISTRICT_PATHS[d.id]);
    ctx.fillStyle = been.has(d.id) ? paint.been : paint.none;
    ctx.fill(path);
    ctx.stroke(path);
  }
  // নাম শুধু ঘোরা জেলার, সব জেলা আঁকা শেষে (পাশের জেলা যেন নাম ঢেকে না দেয়)
  ctx.font = `700 13px ${family}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3.5;
  ctx.fillStyle = paint.text;
  for (const d of visited) {
    const at = labelPoint(DISTRICT_PATHS[d.id]!);
    ctx.strokeText(d.name, at.x, at.y);
    ctx.fillText(d.name, at.x, at.y);
  }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
}

/** ফোনে শেয়ার-মেনু খোলে; না পারলে ছবি ডাউনলোড হয় */
export async function shareMapImage(host: HTMLElement, been: ReadonlySet<string>, count: string, percent: string): Promise<void> {
  const file = new File([await draw(host, been, count, percent)], "visited-districts.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return; // নিজে বাতিল করেছেন
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
