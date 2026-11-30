import type { Hukamnama } from "@/lib/hukamnama";
import { Resvg } from "@resvg/resvg-js";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const SITE = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ramgarhsainian.site"
).replace(/\/$/, "");

// 1080x1920 Full HD (9:16 portrait — WhatsApp Status & Telegram par zoom karne par bhi crisp)
const W = 1080;
const H = 1920;

let logoDataUriPromise: Promise<string | null> | null = null;
let fontFilesPromise: Promise<string[]> | null = null;

function getLogoDataUri(): Promise<string | null> {
  if (!logoDataUriPromise) {
    logoDataUriPromise = fs
      .readFile(path.join(process.cwd(), "public/images/logo-horizontal.png"))
      .then((buf) => `data:image/png;base64,${buf.toString("base64")}`)
      .catch(() => null);
  }
  return logoDataUriPromise;
}

async function ensureFontFile(weight: 500 | 700): Promise<string | null> {
  const dest = path.join(tmpdir(), `noto-sans-gurmukhi-${weight}.ttf`);
  try {
    await fs.access(dest);
    return dest;
  } catch {
    // /tmp mein nahi hai, Google Fonts se download karo
  }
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
    const buf = Buffer.from(await fontRes.arrayBuffer());
    await fs.writeFile(dest, buf);
    return dest;
  } catch {
    return null;
  }
}

function getFontFiles(): Promise<string[]> {
  if (!fontFilesPromise) {
    fontFilesPromise = Promise.all([ensureFontFile(500), ensureFontFile(700)]).then(
      (files) => files.filter((f): f is string => Boolean(f)),
    );
  }
  return fontFilesPromise;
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

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Word-wrap helper: SVG <text> auto-wrap nahi karta
function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

type LayoutResult = {
  gSize: number;
  mSize: number;
  gLineH: number;
  mLineH: number;
  verseGap: number;
  showMeaning: boolean;
  blocks: { gLines: string[]; mLines: string[] }[];
  totalHeight: number;
};

function computeLayout(d: Hukamnama, maxHeight: number): LayoutResult {
  const contentWidth = 888; // x=96 .. 984
  const candidates: { gSize: number; mSize: number; gap: number; showMeaning: boolean }[] = [
    { gSize: 34, mSize: 23, gap: 22, showMeaning: true },
    { gSize: 30, mSize: 21, gap: 18, showMeaning: true },
    { gSize: 27, mSize: 19, gap: 15, showMeaning: true },
    { gSize: 24, mSize: 17, gap: 12, showMeaning: true },
    { gSize: 21, mSize: 15, gap: 10, showMeaning: true },
    { gSize: 19, mSize: 14, gap: 8, showMeaning: true },
    { gSize: 22, mSize: 0, gap: 10, showMeaning: false },
    { gSize: 18, mSize: 0, gap: 8, showMeaning: false },
  ];

  for (const c of candidates) {
    const gLineH = Math.round(c.gSize * 1.45);
    const mLineH = c.mSize ? Math.round(c.mSize * 1.4) : 0;
    // Gurmukhi average char width ~ 0.56 * fontSize
    const gMaxChars = Math.floor(contentWidth / (c.gSize * 0.56));
    const mMaxChars = c.mSize ? Math.floor(contentWidth / (c.mSize * 0.54)) : 0;

    let totalHeight = 0;
    const blocks = d.verses.map((v, idx) => {
      const gLines = wrapText(v.gurmukhi, gMaxChars);
      const mLines = c.showMeaning && v.punjabi ? wrapText(v.punjabi, mMaxChars) : [];
      totalHeight += gLines.length * gLineH;
      if (mLines.length) totalHeight += 4 + mLines.length * mLineH;
      if (idx < d.verses.length - 1) totalHeight += c.gap;
      return { gLines, mLines };
    });

    if (totalHeight <= maxHeight || c === candidates[candidates.length - 1]) {
      return {
        gSize: c.gSize,
        mSize: c.mSize,
        gLineH,
        mLineH,
        verseGap: c.gap,
        showMeaning: c.showMeaning,
        blocks,
        totalHeight,
      };
    }
  }

  throw new Error("Layout candidates empty");
}

export async function renderHukamnamaImage(d: Hukamnama): Promise<Buffer> {
  const [logoUri, fontFiles] = await Promise.all([getLogoDataUri(), getFontFiles()]);

  const pageInfo = [`ਅੰਗ ${d.pageNo}`, d.raag.pa, d.writer].filter(Boolean).join("  ·  ");
  const domain = SITE.replace(/^https?:\/\//, "");

  const bodyTop = 385;
  const bodyBottom = 1765;
  const maxBodyHeight = bodyBottom - bodyTop;

  const layout = computeLayout(d, maxBodyHeight);
  let y = bodyTop + Math.max(0, Math.floor((maxBodyHeight - layout.totalHeight) / 2));

  const verseSvgParts: string[] = [];
  for (let idx = 0; idx < layout.blocks.length; idx++) {
    const b = layout.blocks[idx];
    for (const line of b.gLines) {
      y += layout.gLineH;
      if (y <= bodyBottom) {
        verseSvgParts.push(
          `<text x="96" y="${y}" font-size="${layout.gSize}" font-weight="700" fill="#ffffff">${esc(line)}</text>`,
        );
      }
    }
    if (b.mLines.length) {
      y += 4;
      for (const line of b.mLines) {
        y += layout.mLineH;
        if (y <= bodyBottom) {
          verseSvgParts.push(
            `<text x="96" y="${y}" font-size="${layout.mSize}" font-weight="500" fill="#e8ce82" fill-opacity="0.92">${esc(line)}</text>`,
          );
        }
      }
    }
    if (idx < layout.blocks.length - 1) {
      y += layout.verseGap;
    }
  }

  const logoElement = logoUri
    ? `<image href="${logoUri}" x="92" y="82" width="220" height="62" preserveAspectRatio="xMinYMid meet" />`
    : `<text x="92" y="122" font-size="28" font-weight="700" fill="#c8a951">ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ</text>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0%" stop-color="#0b152b" />
      <stop offset="50%" stop-color="#1D2951" />
      <stop offset="100%" stop-color="#0d1a38" />
    </linearGradient>
    <linearGradient id="divider" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#c8a951" stop-opacity="0" />
      <stop offset="50%" stop-color="#c8a951" stop-opacity="1" />
      <stop offset="100%" stop-color="#c8a951" stop-opacity="0" />
    </linearGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bg)" />
  <rect x="44" y="44" width="992" height="1832" rx="28" fill="#0d1830" fill-opacity="0.45" stroke="#c8a951" stroke-opacity="0.45" stroke-width="2" />

  <g font-family="Noto Sans Gurmukhi, sans-serif">
    ${logoElement}
    <text x="988" y="122" text-anchor="end" font-size="22" font-weight="500" fill="#c8a951">${esc(domain)}</text>

    <text x="540" y="218" text-anchor="middle" font-size="48" font-weight="700" fill="#c8a951">ੴ ਅੱਜ ਦਾ ਹੁਕਮਨਾਮਾ</text>
    <text x="540" y="264" text-anchor="middle" font-size="24" font-weight="500" fill="#ffffff" fill-opacity="0.9">ਸ੍ਰੀ ਅੰਮ੍ਰਿਤਸਰ ਸਾਹਿਬ</text>
    <text x="540" y="302" text-anchor="middle" font-size="20" font-weight="500" fill="#c8a951" fill-opacity="0.92">${esc(`${pageInfo} · ${paDate(d.date)}`)}</text>

    <rect x="96" y="336" width="888" height="2" fill="url(#divider)" />

    ${verseSvgParts.join("\n    ")}

    <line x1="96" y1="1790" x2="984" y2="1790" stroke="#c8a951" stroke-opacity="0.35" stroke-width="1" />
    <text x="96" y="1834" font-size="19" font-weight="500" fill="#ffffff" fill-opacity="0.72">ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ) · BaniDB</text>
    <text x="984" y="1834" text-anchor="end" font-size="19" font-weight="700" fill="#c8a951">${esc(`${domain}/pa`)}</text>
  </g>
</svg>`;

  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: W },
    font: {
      fontFiles,
      loadSystemFonts: fontFiles.length === 0,
      defaultFontFamily: "Noto Sans Gurmukhi",
      sansSerifFamily: "Noto Sans Gurmukhi",
    },
  });

  return resvg.render().asPng();
}
