// planRepo = interface + Zod boundary; adapter: planRepo.client.ts (পথ ক, owner-CSR)। পরিকল্পনা পাতা: শুধু owner, পাবলিক read নেই।
import { z } from "zod";
import { normalizeRaw } from "@/data/postRepo";
import { PLAN_HIDEABLE, PLAN_RENAMABLE, PlanStatus } from "@/lib/enums";
import {
  PLAN_COUNT_MAX,
  PLAN_CUSTOM_MAX,
  PLAN_LINE_MAX,
  PLAN_NOTE_MAX,
  PLAN_SECTION_NAME_MAX,
  PLAN_TARGET_MAX,
  PLAN_TITLE_MAX,
  PLAN_YEAR_MAX,
  PLAN_YEAR_MIN,
  type Quarter,
} from "@/lib/plan";

export const PLAN_SCHEMA_VERSION = 1;

export const PlanYearSchema = z.number().int().min(PLAN_YEAR_MIN).max(PLAN_YEAR_MAX);
export const PlanQuarterSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
export const PlanTargetSchema = z.number().int().min(0).max(PLAN_TARGET_MAX);
export const PlanTitleSchema = z.string().trim().max(PLAN_TITLE_MAX);
export const PlanLineSchema = z.string().trim().max(PLAN_LINE_MAX);
export const PlanNoteSchema = z.string().trim().max(PLAN_NOTE_MAX);
export const PlanSectionSchema = z.string().regex(/^[A-Za-z0-9]{1,40}$/);
export const PlanRefSchema = z.string().regex(/^[A-Za-z0-9]{1,40}$/);
/** বই/ভ্রমণের ডক-id; মানচিত্র থেকে যোগ হওয়া ভ্রমণে '-' থাকে (`district-coxs-bazar`) */
export const PlanSourceIdSchema = z.string().regex(/^[A-Za-z0-9-]{1,60}$/);
export const PlanTargetCountSchema = z.number().int().min(1).max(PLAN_COUNT_MAX);
export const PlanDoneCountSchema = z.number().int().min(0).max(PLAN_COUNT_MAX);
export const PlanCustomSectionsSchema = z
  .array(z.object({ id: PlanSectionSchema, name: z.string().trim().min(1).max(PLAN_SECTION_NAME_MAX) }))
  .max(PLAN_CUSTOM_MAX);

const sectionName = z.string().trim().min(1).max(PLAN_SECTION_NAME_MAX).optional();
/** স্থায়ী খাতের নিজের দেওয়া নাম */
export const PlanSectionNamesSchema = z.object(Object.fromEntries(PLAN_RENAMABLE.map((id) => [id, sectionName])) as Record<(typeof PLAN_RENAMABLE)[number], typeof sectionName>);
export const PlanHiddenSectionsSchema = z.array(z.enum(PLAN_HIDEABLE));
export type PlanSectionPrefs = { sectionNames: z.infer<typeof PlanSectionNamesSchema>; hiddenSections: z.infer<typeof PlanHiddenSectionsSchema> };

const meta = {
  ownerUid: z.string().min(1),
  createdAt: z.date(),
  updatedAt: z.date(),
  schemaVersion: z.number().int().default(PLAN_SCHEMA_VERSION),
};

export const PlanSchema = z.object({
  year: PlanYearSchema,
  bookTarget: PlanTargetSchema.optional().catch(undefined),
  tripTarget: PlanTargetSchema.optional().catch(undefined),
  customSections: PlanCustomSectionsSchema.default([]).catch([]),
  sectionNames: PlanSectionNamesSchema.default({}).catch({}),
  hiddenSections: PlanHiddenSectionsSchema.default([]).catch([]),
  ...meta,
});
export type Plan = z.infer<typeof PlanSchema>;

export const PlanItemSchema = z.object({
  year: PlanYearSchema,
  section: z.string().min(1),
  /** সংযুক্ত বই/ভ্রমণে খালি — নাম আসল ডক থেকে পড়া হয় */
  title: z.string().default(""),
  why: z.string().default("").catch(""),
  nextStep: z.string().default("").catch(""),
  note: z.string().default("").catch(""),
  quarter: PlanQuarterSchema.optional().catch(undefined),
  starred: z.boolean().default(false).catch(false),
  status: PlanStatus.catch("pending"),
  targetCount: PlanTargetCountSchema.optional().catch(undefined),
  doneCount: PlanDoneCountSchema.optional().catch(undefined),
  bookId: PlanSourceIdSchema.optional().catch(undefined),
  tripId: PlanSourceIdSchema.optional().catch(undefined),
  /** আগের বছরের কোন লক্ষ্য থেকে আনা */
  carriedFrom: PlanRefSchema.optional().catch(undefined),
  ...meta,
});
export type PlanItem = z.infer<typeof PlanItemSchema>;
export type PlanItemWithId = PlanItem & { id: string };

/** সেভের দিনের রিপোর্ট; পরে আর বদলায় না */
export const PlanReportSchema = z.object({
  sections: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
        done: z.number().int().min(0),
        total: z.number().int().min(0),
        percent: z.number().int().min(0).max(100),
        remaining: z.array(z.string()),
      }),
    )
    .max(30),
  done: z.array(z.object({ id: z.string().min(1), title: z.string() })).max(600),
});
export const PlanPercentSchema = z.number().int().min(0).max(100);

export const PlanReviewSchema = z.object({
  year: PlanYearSchema,
  quarter: PlanQuarterSchema,
  good: z.string().default(""),
  blocked: z.string().default(""),
  next: z.string().default(""),
  percent: PlanPercentSchema.optional().catch(undefined),
  report: PlanReportSchema.optional().catch(undefined),
  ...meta,
});
export type PlanReview = z.infer<typeof PlanReviewSchema>;

export const parsePlan = (raw: Record<string, unknown>): Plan => PlanSchema.parse(normalizeRaw(raw));
export const parsePlanItem = (id: string, raw: Record<string, unknown>): PlanItemWithId => ({
  ...PlanItemSchema.parse(normalizeRaw(raw)),
  id,
});
export const parsePlanReview = (raw: Record<string, unknown>): PlanReview => PlanReviewSchema.parse(normalizeRaw(raw));

export const CreatePlanItemSchema = z
  .object({
    /** retry/double-submit-নিরাপত্তা (একই id-তে দ্বিতীয় create = বিদ্যমান ফেরত) */
    id: PlanRefSchema.optional(),
    year: PlanYearSchema,
    section: PlanSectionSchema,
    title: PlanTitleSchema.default(""),
    why: PlanLineSchema.optional(),
    nextStep: PlanLineSchema.optional(),
    note: PlanNoteSchema.optional(),
    quarter: PlanQuarterSchema.optional(),
    targetCount: PlanTargetCountSchema.optional(),
    bookId: PlanSourceIdSchema.optional(),
    tripId: PlanSourceIdSchema.optional(),
    carriedFrom: PlanRefSchema.optional(),
  })
  .refine((i) => !(i.bookId && i.tripId), "বই ও ভ্রমণ একসাথে নয়")
  .refine((i) => i.title !== "" || Boolean(i.bookId || i.tripId), "শিরোনাম দরকার");
export type CreatePlanItemInput = z.input<typeof CreatePlanItemSchema>;

/** `null` = সেই ঘর মোছা */
export type PlanItemPatch = {
  section?: string;
  title?: string;
  why?: string;
  nextStep?: string;
  note?: string;
  quarter?: Quarter | null;
  starred?: boolean;
  status?: PlanStatus;
  targetCount?: number | null;
  doneCount?: number;
};

/** `percent` null = গোনার মতো লক্ষ্য ছিল না */
export type PlanReviewInput = { percent: number | null; report: z.infer<typeof PlanReportSchema> };

export class PlanItemNotFoundError extends Error {
  constructor(public readonly id: string) {
    super(`লক্ষ্য পাওয়া যায়নি: ${id}`);
    this.name = "PlanItemNotFoundError";
  }
}

/** পথ ক (owner-CSR) */
export interface PlanRepo {
  /** সেই বছরের পরিকল্পনা-মেটা; এখনো না থাকলে null */
  getPlan(year: number): Promise<Plan | null>;
  /** ০ = লক্ষ্য নেই */
  setTarget(year: number, kind: "book" | "trip", target: number): Promise<void>;
  setCustomSections(year: number, sections: Plan["customSections"]): Promise<void>;
  /** দুটি ঘরই পুরোটা বদলায় */
  setSectionPrefs(year: number, prefs: PlanSectionPrefs): Promise<void>;
  /** বছরের সব লক্ষ্য, যোগ করার ক্রমে; সর্বোচ্চ ৫০০ */
  listItems(year: number): Promise<PlanItemWithId[]>;
  createItem(input: CreatePlanItemInput): Promise<PlanItemWithId>;
  /** idempotent */
  updateItem(id: string, patch: PlanItemPatch): Promise<PlanItemWithId>;
  /** না থাকলেও সফল; সংযুক্ত বই/ভ্রমণ মোছে না */
  deleteItem(id: string): Promise<void>;
  listReviews(year: number): Promise<PlanReview[]>;
  /** প্রথম রিপোর্টই থাকে; দ্বিতীয়বার সেভে কিছু বদলায় না। পুরনো লেখা (good/blocked/next) অক্ষত */
  saveReview(year: number, quarter: Quarter, input: PlanReviewInput): Promise<void>;
}
