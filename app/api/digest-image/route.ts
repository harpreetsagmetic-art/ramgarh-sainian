// GET /api/digest-image
// Aaj ke dihare, itihaas, aane wale gurpurab/sangrand aur mausam ka card image (1080x1920 PNG).
// Optional ?date=YYYY-MM-DD test ke liye.

import { renderDigestImage } from "@/lib/digest-image";
import { type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const dateParam = req.nextUrl.searchParams.get("date");
  const date =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : undefined;

  const pngBuffer = await renderDigestImage(date);
  return new Response(new Uint8Array(pngBuffer), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=1800, stale-while-revalidate=300",
    },
  });
}
