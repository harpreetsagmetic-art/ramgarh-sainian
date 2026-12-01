import { geo } from "@/lib/content";
import { istDate, toItems, type CalItem, type Kind } from "@/lib/gurpurab";
import { guruNote } from "@/lib/gurus";
import { getDay } from "@/lib/jantri";
import {
  DOMAIN,
  getSvgAssets,
  paDate,
  renderShapedText,
  renderSvgToPng,
  type SvgAssets,
  wrapTextExact,
} from "@/lib/svg-text";
import { aqiInfo, getWeather, weatherInfo } from "@/lib/weather";

const W = 1080;
const H = 1920;

const KIND_TAG: Record<Kind, string> = {
  gurpurab: "ਗੁਰਪੁਰਬ",
  festival: "ਦਿਹਾੜਾ",
  sangrand: "ਸੰਗਰਾਂਦ",
  puranmashi: "ਪੂਰਨਮਾਸ਼ੀ",
  massia: "ਮੱਸਿਆ",
  dasvi: "ਦਸਵੀਂ",
  historical: "ਇਤਿਹਾਸ",
  other: "ਖ਼ਾਸ",
};

const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

type Section = {
  title: string;
  accent: string;
  lines: { text: string; sub?: string; color?: string }[];
};

async function collectDigestSections(todayIso: string): Promise<{
  dateLine: string;
  nsLine: string;
  sections: Section[];
}> {
  const tomorrowIso = addDays(todayIso, 1);
  const [d0, d1, upcomingDays, weather] = await Promise.all([
    getDay(todayIso),
    getDay(tomorrowIso),
    Promise.all(
      Array.from({ length: 14 }, (_, i) => getDay(addDays(todayIso, i + 1))),
    ),
    getWeather(geo.lat, geo.lon).catch(() => null),
  ]);

  const ns = d0?.nanakshahi;
  const dateLine = paDate(todayIso);
  const nsLine = ns
    ? `ਨਾਨਕਸ਼ਾਹੀ ਸੰਮਤ ${ns.year} · ${ns.day} ${ns.monthName.pa}`
    : "";

  const todayAll = d0 ? toItems([d0]) : [];
  const todayEvents = todayAll.filter((i) => i.kind !== "historical");
  const todayHistory = todayAll.filter((i) => i.kind === "historical");
  const tomorrowAll = d1 ? toItems([d1]) : [];

  const sections: Section[] = [];

  // 1. Today's Events (Gurpurab, Sangrand, Puranmashi, Massia, Dasvi, etc.)
  const eventLines: Section["lines"] = todayEvents.length
    ? todayEvents.map((i) => ({
        text: `[${KIND_TAG[i.kind]}] ${i.name.pa}${i.estimated ? " (ਅੰਦਾਜ਼ਨ)" : ""}`,
        sub: i.name.en && i.name.en !== i.name.pa ? i.name.en : undefined,
      }))
    : [{ text: "ਅੱਜ ਕੋਈ ਖ਼ਾਸ ਦਿਹਾੜਾ ਨਹੀਂ ਹੈ।", color: "#cbd5e1" }];

  const gurpurabItem = todayEvents.find((i) => i.guru && i.kind === "gurpurab");
  const gNote = gurpurabItem ? guruNote(gurpurabItem.guru, "pa") : null;
  if (gNote) {
    const firstSentence =
      (gNote.text.match(/[^।.!?]+[।.!?]*/) ?? [gNote.text])[0]?.trim() ?? "";
    if (firstSentence) {
      eventLines.push({ text: firstSentence, color: "#e8ce82" });
    }
  }

  sections.push({
    title: "ਅੱਜ ਦੇ ਦਿਹਾੜੇ",
    accent: "#c8a951",
    lines: eventLines,
  });

  // 2. Today's History
  if (todayHistory.length) {
    sections.push({
      title: "ਅੱਜ ਦਾ ਇਤਿਹਾਸ",
      accent: "#38bdf8",
      lines: todayHistory.map((i) => ({
        text: i.name.pa,
        sub: i.name.en && i.name.en !== i.name.pa ? i.name.en : undefined,
      })),
    });
  }

  // 3. Tomorrow's Reminder
  if (tomorrowAll.length) {
    sections.push({
      title: `ਕੱਲ੍ਹ ਲਈ ਯਾਦ ਪੱਤਰ (${paDate(tomorrowIso, false)})`,
      accent: "#f59e0b",
      lines: tomorrowAll.slice(0, 4).map((i: CalItem) => ({
        text: `[${KIND_TAG[i.kind]}] ${i.name.pa}`,
        sub: i.name.en && i.name.en !== i.name.pa ? i.name.en : undefined,
      })),
    });
  }

  // 4. Coming Soon (Gurpurabs, Sangrand, Puranmashi, Massia, Dasvi & History in next 14 days)
  const upcomingLines: Section["lines"] = [];
  for (const d of upcomingDays) {
    if (!d) continue;
    for (const i of toItems([d])) {
      if (upcomingLines.length >= 6) break;
      // Skip tomorrow items if already shown above
      if (d.gregorian === tomorrowIso && tomorrowAll.length) continue;
      upcomingLines.push({
        text: `${paDate(d.gregorian, false)} — [${KIND_TAG[i.kind]}] ${i.name.pa}`,
      });
    }
    if (upcomingLines.length >= 6) break;
  }

  if (upcomingLines.length) {
    sections.push({
      title: "ਆਉਣ ਵਾਲੇ ਦਿਹਾੜੇ ਤੇ ਇਤਿਹਾਸ",
      accent: "#a78bfa",
      lines: upcomingLines,
    });
  }

  // 5. Weather Summary
  if (weather) {
    const c = weather.current;
    const w0 = weather.days[0];
    const info = weatherInfo(c.code, c.isDay);
    const weatherLines: Section["lines"] = [
      {
        text: `${info.text.pa} · ${Math.round(c.temp)}°C (ਅੱਜ ${Math.round(w0.min)}°–${Math.round(w0.max)}°C) · ਮੀਂਹ ${Math.round(w0.rainProb)}%`,
      },
    ];
    if (weather.aqi) {
      weatherLines.push({
        text: `ਹਵਾ ਗੁਣਵੱਤਾ (AQI): ${Math.round(weather.aqi.us)} · ${aqiInfo(weather.aqi.us).label.pa}`,
        color: "#cbd5e1",
      });
    }
    sections.push({
      title: "ਮੌਸਮ · ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ",
      accent: "#34d399",
      lines: weatherLines,
    });
  }

  return { dateLine, nsLine, sections };
}

function drawSections(
  assets: SvgAssets,
  sections: Section[],
  startY: number,
  maxY: number,
): string {
  const cardX = 88;
  const cardW = 904;
  const textX = 114;
  const textW = 852;

  const titleSize = 23;
  const mainSize = 22;
  const subSize = 16;
  const mainLineH = 33;
  const subLineH = 24;
  const sectionGap = 20;

  const parts: string[] = [];
  let y = startY;

  for (const sec of sections) {
    // Measure section card height first
    const renderedLines: { main: string[]; sub: string[]; color: string }[] = [];
    let bodyH = 0;

    for (let idx = 0; idx < sec.lines.length; idx++) {
      const l = sec.lines[idx];
      const main = wrapTextExact(assets, l.text, mainSize, textW);
      const sub = l.sub ? wrapTextExact(assets, l.sub, subSize, textW) : [];
      bodyH += main.length * mainLineH + (sub.length ? sub.length * subLineH + 2 : 0);
      if (idx < sec.lines.length - 1) bodyH += 10;
      renderedLines.push({ main, sub, color: l.color ?? "#ffffff" });
    }

    const cardH = 54 + bodyH + 18;
    if (y + cardH > maxY) break;

    // Card background + left accent bar
    parts.push(
      `<rect x="${cardX}" y="${y}" width="${cardW}" height="${cardH}" rx="16" fill="#132247" fill-opacity="0.72" stroke="${sec.accent}" stroke-opacity="0.35" stroke-width="1.5" />`,
    );
    parts.push(
      `<rect x="${cardX}" y="${y + 12}" width="6" height="${cardH - 24}" rx="3" fill="${sec.accent}" />`,
    );

    // Section title
    parts.push(
      renderShapedText(assets, sec.title, textX, y + 36, titleSize, sec.accent, {
        bold: true,
      }),
    );

    let ly = y + 50;
    for (let idx = 0; idx < renderedLines.length; idx++) {
      const rl = renderedLines[idx];
      for (const line of rl.main) {
        ly += mainLineH;
        parts.push(
          renderShapedText(assets, line, textX, ly, mainSize, rl.color, { bold: true }),
        );
      }
      for (const line of rl.sub) {
        ly += subLineH;
        parts.push(
          renderShapedText(assets, line, textX, ly, subSize, "#cbd5e1", { opacity: 0.8 }),
        );
      }
      if (idx < renderedLines.length - 1) ly += 10;
    }

    y += cardH + sectionGap;
  }

  return parts.join("\n  ");
}

export async function renderDigestImage(todayIso = istDate(0)): Promise<Buffer> {
  const [assets, data] = await Promise.all([
    getSvgAssets(),
    collectDigestSections(todayIso),
  ]);

  const logoElement = assets.logoUri
    ? `<image href="${assets.logoUri}" x="92" y="82" width="220" height="62" preserveAspectRatio="xMinYMid meet" />`
    : renderShapedText(assets, "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ", 92, 122, 28, "#c8a951", { bold: true });

  const sectionsSvg = drawSections(assets, data.sections, 358, 1770);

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

  ${renderShapedText(assets, "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ · ਅੱਜ ਦੀ ਜਾਣਕਾਰੀ", 540, 212, 42, "#c8a951", { anchor: "middle", bold: true })}
  ${renderShapedText(assets, data.dateLine, 540, 258, 24, "#ffffff", { anchor: "middle", opacity: 0.94 })}
  ${data.nsLine ? renderShapedText(assets, data.nsLine, 540, 294, 20, "#c8a951", { anchor: "middle", opacity: 0.9 }) : ""}

  <rect x="96" y="324" width="888" height="2" fill="url(#divider)" />

  ${sectionsSvg}

  <line x1="96" y1="1790" x2="984" y2="1790" stroke="#c8a951" stroke-opacity="0.35" stroke-width="1" />
  ${renderShapedText(assets, "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ) · ਫ਼ਤਿਹਗੜ੍ਹ ਸਾਹਿਬ", 96, 1834, 19, "#ffffff", { opacity: 0.78 })}
  ${renderShapedText(assets, `${DOMAIN}/pa/calendar`, 984, 1834, 19, "#c8a951", { anchor: "end", bold: true })}
</svg>`;

  return renderSvgToPng(svg, W);
}
