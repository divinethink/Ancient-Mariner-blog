// পথ ক (owner-CSR): `plans` / `planItems` / `planReviews` — owner write; শুধু dashboard থেকে dynamic import।
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where, type Firestore } from "firebase/firestore";
import {
  CreatePlanItemSchema,
  PLAN_SCHEMA_VERSION,
  PlanCustomSectionsSchema,
  PlanHiddenSectionsSchema,
  PlanSectionNamesSchema,
  PlanDoneCountSchema,
  PlanItemNotFoundError,
  PlanLineSchema,
  PlanNoteSchema,
  PlanPercentSchema,
  PlanReportSchema,
  PlanQuarterSchema,
  PlanSectionSchema,
  PlanTargetCountSchema,
  PlanTargetSchema,
  PlanTitleSchema,
  PlanYearSchema,
  parsePlan,
  parsePlanItem,
  parsePlanReview,
  type CreatePlanItemInput,
  type Plan,
  type PlanItemPatch,
  type PlanItemWithId,
  type PlanRepo,
  type PlanReview,
  type PlanReviewInput,
  type PlanSectionPrefs,
} from "@/data/planRepo";
import { PlanStatus } from "@/lib/enums";
import { newId } from "@/lib/id";
import { PLAN_LIST_MAX, reviewId, type Quarter } from "@/lib/plan";

export function createPlanRepoClient(db: Firestore, ownerUid: string): PlanRepo {
  const planRef = (year: number) => doc(db, "plans", String(PlanYearSchema.parse(year)));
  const itemRef = (id: string) => doc(db, "planItems", id);
  const created = () => ({ ownerUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), schemaVersion: PLAN_SCHEMA_VERSION });

  async function getPlan(year: number): Promise<Plan | null> {
    const snap = await getDoc(planRef(year));
    return snap.exists() ? parsePlan(snap.data()) : null;
  }

  /** থাকলে শুধু দেওয়া ঘর বদল, না থাকলে নতুন ডক */
  async function writePlan(year: number, patch: Record<string, unknown>): Promise<void> {
    const ref = planRef(year);
    if ((await getDoc(ref)).exists()) await updateDoc(ref, { ...patch, updatedAt: serverTimestamp() });
    else await setDoc(ref, { year, ...patch, ...created() });
  }

  const setTarget = (year: number, kind: "book" | "trip", target: number) =>
    writePlan(year, { [kind === "book" ? "bookTarget" : "tripTarget"]: PlanTargetSchema.parse(target) });

  const setCustomSections = (year: number, sections: Plan["customSections"]) =>
    writePlan(year, { customSections: PlanCustomSectionsSchema.parse(sections) });

  const setSectionPrefs = (year: number, prefs: PlanSectionPrefs) =>
    writePlan(year, {
      // Firestore undefined নেয় না
      sectionNames: JSON.parse(JSON.stringify(PlanSectionNamesSchema.parse(prefs.sectionNames))) as object,
      hiddenSections: PlanHiddenSectionsSchema.parse(prefs.hiddenSections),
    });

  async function getItem(id: string): Promise<PlanItemWithId | null> {
    const snap = await getDoc(itemRef(id));
    return snap.exists() ? parsePlanItem(id, snap.data()) : null;
  }
  const mustItem = async (id: string): Promise<PlanItemWithId> => {
    const v = await getItem(id);
    if (!v) throw new PlanItemNotFoundError(id);
    return v;
  };

  async function listItems(year: number): Promise<PlanItemWithId[]> {
    const q = query(collection(db, "planItems"), where("year", "==", PlanYearSchema.parse(year)), limit(PLAN_LIST_MAX));
    const out: PlanItemWithId[] = [];
    for (const d of (await getDocs(q)).docs) {
      try {
        out.push(parsePlanItem(d.id, d.data({ serverTimestamps: "estimate" })));
      } catch {
        // বিকৃত doc বাদ
      }
    }
    // composite index এড়াতে ক্রম এখানেই
    return out.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async function createItem(input: CreatePlanItemInput): Promise<PlanItemWithId> {
    const { id = newId(), ...fields } = CreatePlanItemSchema.parse(input);
    const existing = await getItem(id);
    if (existing) return existing;
    const clean = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
    await setDoc(itemRef(id), { ...clean, status: "pending", starred: false, ...created() });
    return mustItem(id);
  }

  async function updateItem(id: string, patch: PlanItemPatch): Promise<PlanItemWithId> {
    const current = await mustItem(id);
    const title = patch.title === undefined ? undefined : PlanTitleSchema.parse(patch.title);
    if (title === "" && !current.bookId && !current.tripId) throw new Error("শিরোনাম দরকার");
    await updateDoc(itemRef(id), {
      ...(title !== undefined ? { title } : {}),
      ...(patch.section !== undefined ? { section: PlanSectionSchema.parse(patch.section) } : {}),
      ...(patch.why !== undefined ? { why: PlanLineSchema.parse(patch.why) } : {}),
      ...(patch.nextStep !== undefined ? { nextStep: PlanLineSchema.parse(patch.nextStep) } : {}),
      ...(patch.note !== undefined ? { note: PlanNoteSchema.parse(patch.note) } : {}),
      ...(patch.quarter === null ? { quarter: deleteField() } : patch.quarter !== undefined ? { quarter: PlanQuarterSchema.parse(patch.quarter) } : {}),
      ...(patch.starred !== undefined ? { starred: patch.starred } : {}),
      ...(patch.status !== undefined ? { status: PlanStatus.parse(patch.status) } : {}),
      ...(patch.targetCount === null ? { targetCount: deleteField() } : patch.targetCount !== undefined ? { targetCount: PlanTargetCountSchema.parse(patch.targetCount) } : {}),
      ...(patch.doneCount !== undefined ? { doneCount: PlanDoneCountSchema.parse(patch.doneCount) } : {}),
      updatedAt: serverTimestamp(),
    });
    return mustItem(id);
  }

  async function deleteItem(id: string): Promise<void> {
    await deleteDoc(itemRef(id));
  }

  async function listReviews(year: number): Promise<PlanReview[]> {
    const q = query(collection(db, "planReviews"), where("year", "==", PlanYearSchema.parse(year)), limit(4));
    const out: PlanReview[] = [];
    for (const d of (await getDocs(q)).docs) {
      try {
        out.push(parsePlanReview(d.data({ serverTimestamps: "estimate" })));
      } catch {
        // বিকৃত doc বাদ
      }
    }
    return out.sort((a, b) => a.quarter - b.quarter);
  }

  async function saveReview(year: number, quarter: Quarter, input: PlanReviewInput): Promise<void> {
    PlanYearSchema.parse(year);
    const ref = doc(db, "planReviews", reviewId(year, PlanQuarterSchema.parse(quarter)));
    const fields = {
      report: PlanReportSchema.parse(input.report),
      ...(input.percent === null ? {} : { percent: PlanPercentSchema.parse(input.percent) }),
    };
    const snap = await getDoc(ref);
    if (!snap.exists()) await setDoc(ref, { year, quarter, ...fields, ...created() });
    else if (!snap.data().report) await updateDoc(ref, { ...fields, updatedAt: serverTimestamp() });
  }

  return { getPlan, setTarget, setCustomSections, setSectionPrefs, listItems, createItem, updateItem, deleteItem, listReviews, saveReview };
}
