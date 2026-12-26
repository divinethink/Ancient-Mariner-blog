// ব্রাউজারে owner-এর পাবলিক-ভ্রমণ repo (lazy)
export async function getPublicTravelRepo() {
  const { createPublicTravelRepo } = await import("@/data/publicTravel.client");
  return createPublicTravelRepo();
}
