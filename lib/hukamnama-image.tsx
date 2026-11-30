import type { Hukamnama } from "@/lib/hukamnama";
import { ImageResponse } from "next/og";
import { promises as fs } from "node:fs";
import path from "node:path";

const SITE = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ramgarhsainian.site"
).replace(/\/$/, "");

// 900x1600 (9:16 portrait — WhatsApp Status ke liye bilkul sahi aur lightweight)
const W = 900;
const H = 1600;

let logoDataUriPromise: Promise<string | null> | null = null;
let fontDataPromise: Promise<ArrayBuffer | null> | null = null;

function getLogoDataUri(): Promise<string | null> {
  if (!logoDataUriPromise) {
    logoDataUriPromise = fs
      .readFile(path.join(process.cwd(), "public/images/logo-horizontal.png"))
      .then((buf) => `data:image/png;base64,${buf.toString("base64")}`)
      .catch(() => null);
  }
  return logoDataUriPromise;
}

async function loadGurmukhiFont(): Promise<ArrayBuffer | null> {
  try {
    // Purana Safari UA bhejne par Google Fonts .ttf deta hai (Satori ko .ttf chahiye)
    const cssRes = await fetch(
      "https://fonts.googleapis.com/css2?family=Noto+Sans+Gurmukhi:wght@500&display=swap",
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1",
        },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = css.match(/src:\s*url\(([^)]+)\)\s*format\(['"]truetype['"]\)|src:\s*url\(([^)]+)\)/);
    const fontUrl = match?.[1] || match?.[2];
    if (!fontUrl) return null;
    const fontRes = await fetch(fontUrl, { signal: AbortSignal.timeout(8000) });
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

function getGurmukhiFont(): Promise<ArrayBuffer | null> {
  if (!fontDataPromise) {
    fontDataPromise = loadGurmukhiFont();
  }
  return fontDataPromise;
}

function paDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("pa-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export async function renderHukamnamaImage(d: Hukamnama): Promise<Buffer> {
  const [logoUri, fontData] = await Promise.all([getLogoDataUri(), getGurmukhiFont()]);

  const count = d.verses.length;
  // Poore Hukamnama ko fit karne ke liye verse count ke hisaab se font size
  const gurmukhiSize = count <= 6 ? 25 : count <= 10 ? 22 : count <= 15 ? 19 : 16;
  const meaningSize = count <= 6 ? 18 : count <= 10 ? 16 : count <= 15 ? 14 : 12;
  const verseGap = count <= 8 ? 16 : count <= 14 ? 10 : 6;
  const showMeaning = count <= 18;

  const pageInfo = [`ਅੰਗ ${d.pageNo}`, d.raag.pa, d.writer].filter(Boolean).join("  ·  ");
  const domain = SITE.replace(/^https?:\/\//, "");

  const image = new ImageResponse(
    (
      <div
        style={{
          width: W,
          height: H,
          background: "linear-gradient(165deg, #0d1830 0%, #1D2951 50%, #0f1f4a 100%)",
          display: "flex",
          flexDirection: "column",
          fontFamily: fontData ? "NotoSansGurmukhi" : "sans-serif",
          padding: "44px 48px",
          position: "relative",
        }}
      >
        {/* Top bar: Logo + Website URL */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 24,
          }}
        >
          {logoUri ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUri} width={180} height={50} alt="logo" style={{ objectFit: "contain" }} />
          ) : (
            <div style={{ color: "#c8a951", fontSize: 22, fontWeight: 700 }}>
              ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ
            </div>
          )}
          <div style={{ color: "#c8a951", fontSize: 18 }}>{domain}</div>
        </div>

        {/* Title */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            color: "#c8a951",
            fontSize: 38,
            fontWeight: 700,
            textAlign: "center",
            marginBottom: 6,
          }}
        >
          ਅੱਜ ਦਾ ਹੁਕਮਨਾਮਾ
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            color: "rgba(255,255,255,0.8)",
            fontSize: 18,
            textAlign: "center",
            marginBottom: 4,
          }}
        >
          ਸ੍ਰੀ ਹਰਿਮੰਦਰ ਸਾਹਿਬ, ਅੰਮ੍ਰਿਤਸਰ
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            color: "rgba(200,169,81,0.85)",
            fontSize: 16,
            textAlign: "center",
            marginBottom: 20,
          }}
        >
          {`${pageInfo} · ${paDate(d.date)}`}
        </div>

        <div
          style={{
            height: 2,
            background: "linear-gradient(90deg, transparent, #c8a951, transparent)",
            marginBottom: 22,
          }}
        />

        {/* Complete Hukamnama Verses */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: verseGap,
            flex: 1,
            overflow: "hidden",
          }}
        >
          {d.verses.map((v) => (
            <div key={v.id} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <div
                style={{
                  color: "#ffffff",
                  fontSize: gurmukhiSize,
                  lineHeight: 1.4,
                }}
              >
                {v.gurmukhi}
              </div>
              {showMeaning && v.punjabi && (
                <div
                  style={{
                    color: "rgba(200,169,81,0.88)",
                    fontSize: meaningSize,
                    lineHeight: 1.35,
                  }}
                >
                  {v.punjabi}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div
          style={{
            marginTop: 20,
            borderTop: "1px solid rgba(200,169,81,0.3)",
            paddingTop: 14,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ color: "rgba(255,255,255,0.6)", fontSize: 15 }}>
            ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ) · BaniDB
          </div>
          <div style={{ color: "#c8a951", fontSize: 15 }}>{`${domain}/pa`}</div>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      ...(fontData
        ? {
            fonts: [
              {
                name: "NotoSansGurmukhi",
                data: fontData,
                style: "normal",
                weight: 500,
              },
            ],
          }
        : {}),
    },
  );

  const ab = await image.arrayBuffer();
  return Buffer.from(ab);
}
