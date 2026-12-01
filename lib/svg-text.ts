import { Resvg } from "@resvg/resvg-js";
import * as hb from "harfbuzzjs";
import { promises as fs } from "node:fs";
import path from "node:path";

export const SITE = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ramgarhsainian.site"
).replace(/\/$/, "");

export const DOMAIN = SITE.replace(/^https?:\/\//, "");

export type LoadedFont = {
  font: hb.Font;
  upem: number;
};

export type SvgAssets = {
  gurmukhi: LoadedFont;
  latin: LoadedFont;
  logoUri: string | null;
};

let assetsPromise: Promise<SvgAssets> | null = null;

async function loadFont(filePath: string): Promise<LoadedFont> {
  const buf = await fs.readFile(filePath);
  const blob = new hb.Blob(buf);
  const face = new hb.Face(blob);
  const font = new hb.Font(face);
  const upem = face.upem || 1000;
  return { font, upem };
}

export function getSvgAssets(): Promise<SvgAssets> {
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

export function paDate(iso: string, withYear = true): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("pa-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" as const } : {}),
    timeZone: "UTC",
  });
}

function isGurmukhiOrCommon(ch: string): boolean {
  const cp = ch.codePointAt(0) ?? 0;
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

export function measureTextWidth(assets: SvgAssets, text: string, size: number): number {
  let total = 0;
  for (const run of splitRuns(text)) {
    const lf = run.useGurmukhi ? assets.gurmukhi : assets.latin;
    total += shapeRun(lf, run.text, size).width;
  }
  return total;
}

export function renderShapedText(
  assets: SvgAssets,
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

export function wrapTextExact(
  assets: SvgAssets,
  text: string,
  size: number,
  maxWidth: number,
): string[] {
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

export function renderSvgToPng(svg: string, width: number): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { loadSystemFonts: false },
  });
  return resvg.render().asPng();
}
