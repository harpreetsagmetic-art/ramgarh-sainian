import type { Hukamnama } from "@/lib/hukamnama";
import {
  DOMAIN,
  getSvgAssets,
  paDate,
  renderShapedText,
  renderSvgToPng,
  type SvgAssets,
  wrapTextExact,
} from "@/lib/svg-text";

// 1080x1920 Full HD (9:16 portrait — WhatsApp Status & Telegram par zoom karne par bhi crisp)
const W = 1080;
const H = 1920;

type LayoutResult = {
  gSize: number;
  mSize: number;
  gLineH: number;
  mLineH: number;
  verseGap: number;
  blocks: { gLines: string[]; mLines: string[] }[];
  totalHeight: number;
};

function computeLayout(assets: SvgAssets, d: Hukamnama, maxHeight: number): LayoutResult {
  const contentWidth = 888; // x=96 .. 984
  const candidates: { gSize: number; mSize: number; gap: number; showMeaning: boolean }[] = [
    { gSize: 44, mSize: 30, gap: 30, showMeaning: true },
    { gSize: 40, mSize: 27, gap: 26, showMeaning: true },
    { gSize: 37, mSize: 25, gap: 24, showMeaning: true },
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
  const assets = await getSvgAssets();

  const pageInfo = [`ਅੰਗ ${d.pageNo}`, d.raag.pa, d.writer].filter(Boolean).join(" · ");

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
  ${renderShapedText(assets, DOMAIN, 988, 120, 22, "#c8a951", { anchor: "end" })}

  ${renderShapedText(assets, "ੴ ਅੱਜ ਦਾ ਹੁਕਮਨਾਮਾ", 540, 218, 48, "#c8a951", { anchor: "middle", bold: true })}
  ${renderShapedText(assets, "ਸ੍ਰੀ ਅੰਮ੍ਰਿਤਸਰ ਸਾਹਿਬ", 540, 266, 25, "#ffffff", { anchor: "middle", opacity: 0.92 })}
  ${renderShapedText(assets, `${pageInfo} · ${paDate(d.date)}`, 540, 306, 20, "#c8a951", { anchor: "middle", opacity: 0.92 })}

  <rect x="96" y="338" width="888" height="2" fill="url(#divider)" />

  ${verseSvgParts.join("\n  ")}

  <line x1="96" y1="1790" x2="984" y2="1790" stroke="#c8a951" stroke-opacity="0.35" stroke-width="1" />
  ${renderShapedText(assets, "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ) · BaniDB", 96, 1834, 19, "#ffffff", { opacity: 0.75 })}
  ${renderShapedText(assets, `${DOMAIN}/pa`, 984, 1834, 19, "#c8a951", { anchor: "end", bold: true })}
</svg>`;

  return renderSvgToPng(svg, W);
}
