// GET /api/hukamnama-image
// Aaj ka Hukamnama card image return karta hai (PNG, @vercel/og ke zariye).
// Telegram bot issi URL se photo uthata hai aur channel mein bhejta hai.
// Cache: 1 ghante tak CDN par cache (hukamnama roz ek baar badalta hai).

import { loadHukamnama } from "@/lib/hukamnama";
import { hukamDay } from "@/lib/ist";
import { ImageResponse } from "next/og";

export const runtime = "edge";
export const dynamic = "force-dynamic";

// 1080×1080 — WhatsApp status aur Telegram dono ke liye theek
const W = 1080;
const H = 1080;

// IST date => Punjabi mein format karo
function paDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("pa-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// Lambi string ko lines mein kato (approximate, image ke andar wrapping ke liye)
function truncate(str: string, max: number): string {
  if (!str) return "";
  return str.length > max ? str.slice(0, max - 1) + "…" : str;
}

export async function GET() {
  const h = await loadHukamnama();

  // Agar aaj ka hukamnama nahi aaya to 503 do — cron retry karega
  if (!h.data || !h.isCurrent) {
    return new Response(
      JSON.stringify({ error: "Aaj ka Hukamnama abhi nahi aaya", date: hukamDay() }),
      { status: 503, headers: { "Content-Type": "application/json" } },
    );
  }

  const d = h.data;

  // Sirf pehle 6 verse dikhao (image mein jagah)
  const verses = d.verses.slice(0, 6);

  // Page info line
  const pageInfo = [
    `ਅੰਗ ${d.pageNo}`,
    d.raag.pa ? d.raag.pa : "",
    d.writer ? d.writer : "",
  ]
    .filter(Boolean)
    .join("  ·  ");

  const SITE =
    (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ramgarhsainian.site").replace(
      /\/$/,
      "",
    );

  // Logo URL (absolute — edge runtime ko chahiye)
  const logoUrl = `${SITE}/images/logo-horizontal.png`;

  const image = new ImageResponse(
    (
      <div
        style={{
          width: W,
          height: H,
          background: "linear-gradient(160deg, #0f1f4a 0%, #1D2951 55%, #0d1830 100%)",
          display: "flex",
          flexDirection: "column",
          fontFamily: "'Noto Sans Gurmukhi', 'Noto Sans', sans-serif",
          padding: "56px 60px",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Decorative circle top-right */}
        <div
          style={{
            position: "absolute",
            top: -120,
            right: -120,
            width: 420,
            height: 420,
            borderRadius: "50%",
            background: "rgba(200,169,81,0.08)",
          }}
        />

        {/* ===== HEADER ===== */}
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 32 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} width={200} height={56} alt="logo" style={{ objectFit: "contain" }} />
          <div style={{ flex: 1 }} />
          <div style={{ color: "#c8a951", fontSize: 20, opacity: 0.9 }}>
            {SITE.replace("https://", "")}
          </div>
        </div>

        {/* Title */}
        <div
          style={{
            color: "#c8a951",
            fontSize: 44,
            fontWeight: 700,
            textAlign: "center",
            lineHeight: 1.2,
            marginBottom: 8,
          }}
        >
          🙏 ਅੱਜ ਦਾ ਹੁਕਮਨਾਮਾ
        </div>
        <div
          style={{
            color: "rgba(255,255,255,0.75)",
            fontSize: 20,
            textAlign: "center",
            marginBottom: 4,
          }}
        >
          ਸ੍ਰੀ ਹਰਿਮੰਦਰ ਸਾਹਿਬ, ਅੰਮ੍ਰਿਤਸਰ
        </div>
        <div
          style={{
            color: "rgba(200,169,81,0.7)",
            fontSize: 18,
            textAlign: "center",
            marginBottom: 28,
          }}
        >
          {truncate(pageInfo, 80)} · {paDate(d.date)}
        </div>

        {/* Divider */}
        <div
          style={{
            height: 2,
            background: "linear-gradient(90deg, transparent, #c8a951, transparent)",
            marginBottom: 28,
          }}
        />

        {/* ===== VERSES ===== */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 18,
            flex: 1,
            overflowY: "hidden",
          }}
        >
          {verses.map((v, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div
                style={{
                  color: "#ffffff",
                  fontSize: 24,
                  fontWeight: 500,
                  lineHeight: 1.5,
                }}
              >
                {truncate(v.gurmukhi, 120)}
              </div>
              {v.punjabi && (
                <div
                  style={{
                    color: "rgba(200,169,81,0.85)",
                    fontSize: 18,
                    fontStyle: "italic",
                    lineHeight: 1.4,
                  }}
                >
                  {truncate(v.punjabi, 120)}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* ===== FOOTER ===== */}
        <div
          style={{
            marginTop: 24,
            borderTop: "1px solid rgba(200,169,81,0.3)",
            paddingTop: 18,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ color: "rgba(255,255,255,0.5)", fontSize: 16 }}>
            ਸਰੋਤ: BaniDB · SikhiToTheMax
          </div>
          <div style={{ color: "rgba(200,169,81,0.8)", fontSize: 16 }}>
            🌐 ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ
          </div>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      headers: {
        "Cache-Control": `public, max-age=3600, stale-while-revalidate=300`,
      },
    },
  );

  return image;
}
