// build-এর পাবলিক ভ্রমণ: `scripts/fetch-public-data.ts` লেখে, পাবলিক পাতা পড়ে। ফাইল না থাকলে ফাঁকা।
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { parsePublicTravel } from "./publicTravel";
import type { PublicTravel } from "../lib/publicTravel";

const TRAVEL_FILE = join(".build-data", "travel.json");

export async function writeTravel(value: PublicTravel): Promise<void> {
  await mkdir(dirname(TRAVEL_FILE), { recursive: true });
  await writeFile(TRAVEL_FILE, JSON.stringify(value), "utf8");
}

export async function readTravel(): Promise<PublicTravel> {
  try {
    return parsePublicTravel(JSON.parse(await readFile(TRAVEL_FILE, "utf8")));
  } catch {
    return parsePublicTravel(undefined);
  }
}

let memo: Promise<PublicTravel> | undefined;
export function getPublicTravel(): Promise<PublicTravel> {
  memo ??= readTravel();
  return memo;
}
