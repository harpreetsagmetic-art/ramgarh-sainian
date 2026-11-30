import type { Hukamnama } from "@/lib/hukamnama";
import { Resvg } from "@resvg/resvg-js";
import * as hb from "harfbuzzjs";
import { promises as fs } from "node:fs";
import path from "node:path";

const SITE = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ramgarhsainian.site"
).replace(/\/$/, "");

// 1080x1920 Full HD (9:16 portrait — WhatsApp Status & Telegram par zoom karne par bhi crisp)
const W = 1080;
const H = 1920;

type LoadedFont = {
  font: hb.Font;
  upem: number;
};

type Assets = {
  gurmukhi: LoadedFont;
  latin: LoadedFont;
  logoUri: string | null;
};

let assetsPromise: Promise<Assets> | null = null;

async function loadFont(filePath: string): Promise<LoadedFont> {
  const buf = await fs.readFile(filePath);
  const blob = new hb.Blob(buf);
  const face = new hb.Face(blob);
  const font = new hb.Font(face);
  const upem = face.upem || 1000;
  return { font, upem };
}

function getAssets(): Promise<Assets> {
  if (!assetsPromise) {
    const fontsDir = path.join(process.cwd(), "lib/fonts");
    assetsPromise = Promise.all([
      loadFont(path.join(fontsDir, "Lohit-Gurmukhi.ttf")),
      loadFont(path.join(fontsDir, "Geist-Regular.ttf")),
      fs
        .readFile(path.join(process.cwd(), "public/images/logo-horizontal.png"))
        .then((buf) => `data:image/png;base64,${buf.toString("base64")}`)
        .catch(() => null),
    ]).then(([gurmukhi, latin, logoUri]) => ({ gurmukhi, latin, logoUri }));
  }
  return assetsPromise;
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

// HarfBuzz se text ko segments mein split karke shape karta hai (Gurmukhi primary, Latin fallback)
function isGurmukhiOrCommon(ch: string): boolean {
  const cp = ch.codePointAt(0) ?? 0;
  // Gurmukhi block (0A00-0A7F), Danda/Double Danda (0964-0965), Ek Onkar/spaces
  return (cp >= 0x0a00 && cp <= 0x0a7f) || cp === 0x0964 || cp === 0x0965;
}

function splitRuns(text: string): { text: string; useGurmukhi: boolean }[] {
  const runs: { text: string; useGurmukhi: boolean }[] = [];
  let cur = "";
  let curGurmukhi: boolean = true;

  for (const ch of text) {
    const isSpace = ch === " ";
    const g: boolean = isSpace ? curGurmukhi : isGurmukhiOrCommon(ch);
    if (!cur) {
      cur = ch;
      curGurmukhi = g;
    } else if (g === curGurmukhi) {
      cur += ch;
    } else {
      runs.push({ text: cur, useGurmukhi: curGurmukhi });
      cur = ch;
      curGurmukhi = g;
    }
  }
  if (cur) runs.push({ text: cur, useGurmukhi: curGurmukhi });
  return runs;
}

function shapeRun(lf: LoadedFont, text: string, size: number) {
  const buf = new hb.Buffer();
  buf.addText(text);
  buf.guessSegmentProperties();
  hb.shape(lf.font, buf);
  const infos = buf.getGlyphInfos();
  const pos = buf.getGlyphPositions();
  const scale = size / lf.upem;
  const width = pos.reduce((s, p) => s + p.xAdvance, 0) * scale;
  return { infos, pos, scale, width };
}

function measureTextWidth(assets: Assets, text: string, size: number): number {
  let total = 0;
  for (const run of splitRuns(text)) {
    const lf = run.useGurmukhi ? assets.gurmukhi : assets.latin;
    total += shapeRun(lf, run.text, size).width;
  }
  return total;
}

function renderShapedText(
  assets: Assets,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  opts: { anchor?: "start" | "middle" | "end"; opacity?: number; bold?: boolean } = {},
): string {
  const { anchor = "start", opacity = 1, bold = false } = opts;
  const runs = splitRuns(text).map((r) => {
    const lf = r.useGurmukhi ? assets.gurmukhi : assets.latin;
    return { lf, ...shapeRun(lf, r.text, size) };
  });

  const totalWidth = runs.reduce((s, r) => s + r.width, 0);
  let cursorX = x;
  if (anchor === "middle") cursorX = x - totalWidth / 2;
  else if (anchor === "end") cursorX = x - totalWidth;

  const paths: string[] = [];
  const opacityAttr = opacity < 1 ? ` fill-opacity="${opacity}"` : "";
  // Bold simulation ke liye halki stroke (Lohit-Gurmukhi single weight hai)
  const strokeAttr = bold
    ? ` stroke="${fill}" stroke-width="${(size * 0.022).toFixed(2)}" stroke-linejoin="round"`
    : "";

  for (const r of runs) {
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < r.infos.length; i++) {
      const gid = r.infos[i].codepoint;
      if (gid !== 0) {
        const d = r.lf.font.glyphToPath(gid);
        if (d) {
          const gx = (cursorX + (cx + r.pos[i].xOffset) * r.scale).toFixed(2);
          const gy = (y - (cy + r.pos[i].yOffset) * r.scale).toFixed(2);
          const sx = r.scale.toFixed(5);
          const sy = (-r.scale).toFixed(5);
          paths.push(
            `<path d="${d}" fill="${fill}"${opacityAttr}${strokeAttr} transform="translate(${gx},${gy}) scale(${sx},${sy})"/>`,
          );
        }
      }
      cx += r.pos[i].xAdvance;
      cy += r.pos[i].yAdvance;
    }
    cursorX += r.width;
  }
  return paths.join("");
}

function wrapTextExact(assets: Assets, text: string, size: number, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (!cur || measureTextWidth(assets, candidate, size) <= maxWidth) {
      cur = candidate;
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
  blocks: { gLines: string[]; mLines: string[] }[];
  totalHeight: number;
};

function computeLayout(assets: Assets, d: Hukamnama, maxHeight: number): LayoutResult {
  const contentWidth = 888; // x=96 .. 984
  const candidates: { gSize: number; mSize: number; gap: number; showMeaning: boolean }[] = [
    { gSize: 34, mSize: 23, gap: 22, showMeaning: true },
    { gSize: 30, mSize: 21, gap: 18, showMeaning: true },
    { gSize: 27, mSize: 19, gap: 15, showMeaning: true },
    { gSize: 24, mSize: 17, gap: 12, showMeaning: true },
    { gSize: 21, mSize: 15, gap: 10, showMeaning: true },
    { gSize: 18, mSize: 13, gap: 8, showMeaning: true },
    { gSize: 22, mSize: 0, gap: 10, showMeaning: false },
    { gSize: 18, mSize: 0, gap: 8, showMeaning: false },
  ];

  for (const c of candidates) {
    const gLineH = Math.round(c.gSize * 1.55);
    const mLineH = c.mSize ? Math.round(c.mSize * 1.48) : 0;

    let totalHeight = 0;
    const blocks = d.verses.map((v, idx) => {
      const gLines = wrapTextExact(assets, v.gurmukhi, c.gSize, contentWidth);
      const mLines =
        c.showMeaning && v.punjabi
          ? wrapTextExact(assets, v.punjabi, c.mSize, contentWidth)
          : [];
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
        blocks,
        totalHeight,
      };
    }
  }

  throw new Error("Layout candidates empty");
}

export async function renderHukamnamaImage(d: Hukamnama): Promise<Buffer> {
  const assets = await getAssets();

  const pageInfo = [`ਅੰਗ ${d.pageNo}`, d.raag.pa, d.writer].filter(Boolean).join(" · ");
  const domain = SITE.replace(/^https?:\/\//, "");

  const bodyTop = 380;
  const bodyBottom = 1765;
  const maxBodyHeight = bodyBottom - bodyTop;

  const layout = computeLayout(assets, d, maxBodyHeight);
  let y = bodyTop + Math.max(0, Math.floor((maxBodyHeight - layout.totalHeight) / 2));

  const verseSvgParts: string[] = [];
  for (let idx = 0; idx < layout.blocks.length; idx++) {
    const b = layout.blocks[idx];
    for (const line of b.gLines) {
      y += layout.gLineH;
      if (y <= bodyBottom) {
        verseSvgParts.push(
          renderShapedText(assets, line, 96, y, layout.gSize, "#ffffff", { bold: true }),
        );
      }
    }
    if (b.mLines.length) {
      y += 4;
      for (const line of b.mLines) {
        y += layout.mLineH;
        if (y <= bodyBottom) {
          verseSvgParts.push(
            renderShapedText(assets, line, 96, y, layout.mSize, "#e8ce82", { opacity: 0.92 }),
          );
        }
      }
    }
    if (idx < layout.blocks.length - 1) {
      y += layout.verseGap;
    }
  }

  const logoElement = assets.logoUri
    ? `<image href="${assets.logoUri}" x="92" y="82" width="220" height="62" preserveAspectRatio="xMinYMid meet" />`
    : renderShapedText(assets, "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ", 92, 122, 28, "#c8a951", { bold: true });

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

  ${logoElement}
  ${renderShapedText(assets, domain, 988, 120, 22, "#c8a951", { anchor: "end" })}

  ${renderShapedText(assets, "ੴ ਅੱਜ ਦਾ ਹੁਕਮਨਾਮਾ", 540, 218, 48, "#c8a951", { anchor: "middle", bold: true })}
  ${renderShapedText(assets, "ਸ੍ਰੀ ਅੰਮ੍ਰਿਤਸਰ ਸਾਹਿਬ", 540, 266, 25, "#ffffff", { anchor: "middle", opacity: 0.92 })}
  ${renderShapedText(assets, `${pageInfo} · ${paDate(d.date)}`, 540, 306, 20, "#c8a951", { anchor: "middle", opacity: 0.92 })}

  <rect x="96" y="338" width="888" height="2" fill="url(#divider)" />

  ${verseSvgParts.join("\n  ")}

  <line x1="96" y1="1790" x2="984" y2="1790" stroke="#c8a951" stroke-opacity="0.35" stroke-width="1" />
  ${renderShapedText(assets, "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ) · BaniDB", 96, 1834, 19, "#ffffff", { opacity: 0.75 })}
  ${renderShapedText(assets, `${domain}/pa`, 984, 1834, 19, "#c8a951", { anchor: "end", bold: true })}
</svg>`;

  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: W },
    font: { loadSystemFonts: false },
  });

  return resvg.render().asPng();
}
