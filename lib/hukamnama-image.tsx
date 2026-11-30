import type { Hukamnama } from "@/lib/hukamnama";
import { ImageResponse } from "next/og";
import { promises as fs } from "node:fs";
import path from "node:path";

const SITE = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ramgarhsainian.site"
).replace(/\/$/, "");

// 1080x1920 Full HD (9:16 portrait — WhatsApp Status & Telegram par zoom karne par bhi crisp)
const W = 1080;
const H = 1920;

let logoDataUriPromise: Promise<string | null> | null = null;
let fontRegularPromise: Promise<ArrayBuffer | null> | null = null;
let fontBoldPromise: Promise<ArrayBuffer | null> | null = null;

function getLogoDataUri(): Promise<string | null> {
  if (!logoDataUriPromise) {
    logoDataUriPromise = fs
      .readFile(path.join(process.cwd(), "public/images/logo-horizontal.png"))
      .then((buf) => `data:image/png;base64,${buf.toString("base64")}`)
      .catch(() => null);
  }
  return logoDataUriPromise;
}

async function fetchGoogleFontTtf(weight: 500 | 700): Promise<ArrayBuffer | null> {
  try {
    const cssRes = await fetch(
      `https://fonts.googleapis.com/css2?family=Noto+Sans+Gurmukhi:wght@${weight}&display=swap`,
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
    const match = css.match(/src:\s*url\(([^)]+)\)/);
    const fontUrl = match?.[1];
    if (!fontUrl) return null;
    const fontRes = await fetch(fontUrl, { signal: AbortSignal.timeout(8000) });
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

function getFonts(): Promise<[ArrayBuffer | null, ArrayBuffer | null]> {
  if (!fontRegularPromise) fontRegularPromise = fetchGoogleFontTtf(500);
  if (!fontBoldPromise) fontBoldPromise = fetchGoogleFontTtf(700);
  return Promise.all([fontRegularPromise, fontBoldPromise]);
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
  const [logoUri, [fontRegular, fontBold]] = await Promise.all([
    getLogoDataUri(),
    getFonts(),
  ]);

  const count = d.verses.length;
  // 1080x1920 par poora space bharne aur zoom par crisp dikhne ke liye dynamic sizes
  const gurmukhiSize =
    count <= 5 ? 36 : count <= 8 ? 31 : count <= 12 ? 27 : count <= 16 ? 23 : 19;
  const meaningSize =
    count <= 5 ? 24 : count <= 8 ? 21 : count <= 12 ? 18 : count <= 16 ? 16 : 14;
  const verseGap =
    count <= 5 ? 28 : count <= 8 ? 22 : count <= 12 ? 16 : count <= 16 ? 12 : 8;
  const showMeaning = count <= 20;

  const pageInfo = [`ਅੰਗ ${d.pageNo}`, d.raag.pa, d.writer].filter(Boolean).join("  ·  ");
  const domain = SITE.replace(/^https?:\/\//, "");

  const fonts: { name: string; data: ArrayBuffer; style: "normal"; weight: 500 | 700 }[] = [];
  if (fontRegular) {
    fonts.push({ name: "NotoSansGurmukhi", data: fontRegular, style: "normal", weight: 500 });
  }
  if (fontBold) {
    fonts.push({ name: "NotoSansGurmukhi", data: fontBold, style: "normal", weight: 700 });
  }

  const image = new ImageResponse(
    (
      <div
        style={{
          width: W,
          height: H,
          background: "linear-gradient(165deg, #0b152b 0%, #1D2951 50%, #0d1a38 100%)",
          display: "flex",
          flexDirection: "column",
          fontFamily: fonts.length ? "NotoSansGurmukhi" : "sans-serif",
          padding: "44px",
        }}
      >
        {/* Outer Gold Frame */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            border: "2px solid rgba(200,169,81,0.45)",
            borderRadius: 28,
            padding: "42px 48px",
            background: "rgba(13, 24, 48, 0.45)",
          }}
        >
          {/* Top bar: Logo + Website URL */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 28,
            }}
          >
            {logoUri ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUri}
                width={220}
                height={62}
                alt="logo"
                style={{ objectFit: "contain" }}
              />
            ) : (
              <div style={{ color: "#c8a951", fontSize: 28, fontWeight: 700 }}>
                ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ
              </div>
            )}
            <div style={{ color: "#c8a951", fontSize: 22, fontWeight: 500 }}>{domain}</div>
          </div>

          {/* Header Block */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              marginBottom: 24,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                color: "#c8a951",
                fontSize: 48,
                fontWeight: 700,
                marginBottom: 8,
              }}
            >
              ੴ ਅੱਜ ਦਾ ਹੁਕਮਨਾਮਾ
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                color: "rgba(255,255,255,0.88)",
                fontSize: 23,
                marginBottom: 6,
              }}
            >
              ਸ੍ਰੀ ਹਰਿਮੰਦਰ ਸਾਹਿਬ, ਅੰਮ੍ਰਿਤਸਰ
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                color: "rgba(200,169,81,0.92)",
                fontSize: 20,
              }}
            >
              {`${pageInfo} · ${paDate(d.date)}`}
            </div>
          </div>

          <div
            style={{
              height: 2,
              background: "linear-gradient(90deg, transparent, #c8a951, transparent)",
              marginBottom: 24,
            }}
          />

          {/* Complete Hukamnama Verses — vertically balanced to avoid empty space */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: verseGap,
              flex: 1,
              overflow: "hidden",
            }}
          >
            {d.verses.map((v) => (
              <div key={v.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div
                  style={{
                    color: "#ffffff",
                    fontSize: gurmukhiSize,
                    fontWeight: 700,
                    lineHeight: 1.42,
                  }}
                >
                  {v.gurmukhi}
                </div>
                {showMeaning && v.punjabi && (
                  <div
                    style={{
                      color: "rgba(232, 206, 130, 0.92)",
                      fontSize: meaningSize,
                      fontWeight: 500,
                      lineHeight: 1.38,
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
              marginTop: 24,
              borderTop: "1px solid rgba(200,169,81,0.35)",
              paddingTop: 18,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div style={{ color: "rgba(255,255,255,0.72)", fontSize: 19 }}>
              ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ) · BaniDB
            </div>
            <div style={{ color: "#c8a951", fontSize: 19, fontWeight: 700 }}>
              {`${domain}/pa`}
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      ...(fonts.length ? { fonts } : {}),
    },
  );

  const ab = await image.arrayBuffer();
  return Buffer.from(ab);
}
