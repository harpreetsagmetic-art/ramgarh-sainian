// GET /api/hukamnama-image
// Aaj ka Hukamnama card image return karta hai (900x1600 PNG, WhatsApp Status ready).
// ?force=1 pass karne par purane din ka bhi image preview return karta hai.

import { loadHukamnama } from "@/lib/hukamnama";
import { renderHukamnamaImage } from "@/lib/hukamnama-image";
import { hukamDay } from "@/lib/ist";
import { type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const force = req.nextUrl.searchParams.get("force") === "1";
  const h = await loadHukamnama();

  if (!h.data || (!h.isCurrent && !force)) {
    return new Response(
      JSON.stringify({ error: "Aaj ka Hukamnama abhi nahi aaya", date: hukamDay() }),
      { status: 503, headers: { "Content-Type": "application/json" } },
    );
  }

  const pngBuffer = await renderHukamnamaImage(h.data);
  return new Response(new Uint8Array(pngBuffer), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=300",
    },
  });
}
