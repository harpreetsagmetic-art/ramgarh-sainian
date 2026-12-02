import { geo } from "@/lib/content";
import { istDate, toItems, type CalItem, type Kind } from "@/lib/gurpurab";
import { guruNote } from "@/lib/gurus";
import { getDay, getUpcoming } from "@/lib/jantri";
import {
  DOMAIN,
  getSvgAssets,
  measureTextWidth,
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

type SectionLine = {
  datePrefix?: string;
  dateColor?: string;
  text: string;
  sub?: string;
  color?: string;
};

type GridBox = {
  label: string;
  date: string;
  accent: string;
  labelColor: string;
};

type Section = {
  title: string;
  accent: string;
  lines: SectionLine[];
  gridBoxes?: GridBox[];
};

async function collectDigestSections(todayIso: string): Promise<{
  dateLine: string;
  nsLine: string;
  sections: Section[];
}> {
  const tomorrowIso = addDays(todayIso, 1);
  const [d0, d1, upcomingDays, upcomingEvents, weather] = await Promise.all([
    getDay(todayIso),
    getDay(tomorrowIso),
    Promise.all(
      Array.from({ length: 14 }, (_, i) => getDay(addDays(todayIso, i + 1))),
    ),
    getUpcoming(35),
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
        datePrefix: `${KIND_TAG[i.kind]} · `,
        dateColor: "#fbbf24",
        text: `${i.name.pa}${i.estimated ? " (ਅੰਦਾਜ਼ਨ)" : ""}`,
        sub: i.name.en && i.name.en !== i.name.pa ? i.name.en : undefined,
        color: "#ffffff",
      }))
    : [{ text: "ਅੱਜ ਕੋਈ ਖ਼ਾਸ ਦਿਹਾੜਾ ਨਹੀਂ ਹੈ।", color: "#cbd5e1" }];

  const gurpurabItem = todayEvents.find((i) => i.guru && i.kind === "gurpurab");
  const gNote = gurpurabItem ? guruNote(gurpurabItem.guru, "pa") : null;
  if (gNote) {
    const firstSentence =
      (gNote.text.match(/[^।.!?]+[।.!?]*/) ?? [gNote.text])[0]?.trim() ?? "";
    if (firstSentence) {
      eventLines.push({ text: firstSentence, color: "#fde68a" });
    }
  }

  sections.push({
    title: "ਅੱਜ ਦੇ ਦਿਹਾੜੇ",
    accent: "#fbbf24",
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
        color: "#f8fafc",
      })),
    });
  }

  // 3. Tomorrow's Reminder
  if (tomorrowAll.length) {
    sections.push({
      title: `ਕੱਲ੍ਹ ਲਈ ਯਾਦ ਪੱਤਰ · ${paDate(tomorrowIso, false)}`,
      accent: "#fb923c",
      lines: tomorrowAll.slice(0, 4).map((i: CalItem) => ({
        datePrefix: `${KIND_TAG[i.kind]} · `,
        dateColor: "#fdba74",
        text: i.name.pa,
        sub: i.name.en && i.name.en !== i.name.pa ? i.name.en : undefined,
        color: "#ffffff",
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
        datePrefix: `${paDate(d.gregorian, false)} · `,
        dateColor: "#38bdf8",
        text: `[${KIND_TAG[i.kind]}] ${i.name.pa}`,
        color: "#f8fafc",
      });
    }
    if (upcomingLines.length >= 6) break;
  }

  if (upcomingLines.length) {
    sections.push({
      title: "ਆਉਣ ਵਾਲੇ ਦਿਹਾੜੇ ਤੇ ਇਤਿਹਾਸ",
      accent: "#c084fc",
      lines: upcomingLines,
    });
  }

  // 4b. Next Sangrand, Puranmashi, Massia & Dasvi (2x2 color-coded boxes)
  const lunarDefs: {
    key: string;
    label: string;
    accent: string;
    labelColor: string;
  }[] = [
    { key: "sangrand", label: "ਸੰਗਰਾਂਦ", accent: "#fbbf24", labelColor: "#fde68a" },
    { key: "puranmashi", label: "ਪੂਰਨਮਾਸ਼ੀ", accent: "#38bdf8", labelColor: "#bae6fd" },
    { key: "massia", label: "ਮੱਸਿਆ", accent: "#c084fc", labelColor: "#e9d5ff" },
    { key: "dasvi", label: "ਦਸਵੀਂ", accent: "#34d399", labelColor: "#a7f3d0" },
  ];

  const gridBoxes: GridBox[] = lunarDefs
    .map(({ key, label, accent, labelColor }) => {
      const item = upcomingEvents.find((u) => u.type === key);
      if (!item) return null;
      const shortDate = new Date(`${item.date}T00:00:00Z`).toLocaleDateString("pa-IN", {
        day: "numeric",
        month: "long",
        timeZone: "UTC",
      });
      return { label, date: shortDate, accent, labelColor };
    })
    .filter((b): b is GridBox => Boolean(b));

  if (gridBoxes.length) {
    sections.push({
      title: "ਅਗਲੇ ਖ਼ਾਸ ਦਿਹਾੜੇ",
      accent: "#fbbf24",
      lines: [],
      gridBoxes,
    });
  }

  // 5. Weather Summary
  if (weather) {
    const c = weather.current;
    const w0 = weather.days[0];
    const info = weatherInfo(c.code, c.isDay);
    const weatherLines: Section["lines"] = [
      {
        datePrefix: `${Math.round(c.temp)}°C · `,
        dateColor: "#34d399",
        text: `${info.text.pa} (ਅੱਜ ${Math.round(w0.min)}°–${Math.round(w0.max)}°C) · ਮੀਂਹ ${Math.round(w0.rainProb)}%`,
        color: "#ffffff",
      },
    ];
    if (weather.aqi) {
      weatherLines.push({
        datePrefix: `AQI ${Math.round(weather.aqi.us)} · `,
        dateColor: "#6ee7b7",
        text: `ਹਵਾ ਗੁਣਵੱਤਾ: ${aqiInfo(weather.aqi.us).label.pa}`,
        color: "#e2e8f0",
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
  const textX = 116;
  const textW = 848;
  const maxHeight = maxY - startY;

  const scales = [
    { titleSize: 28, mainSize: 29, subSize: 20, padTop: 22, padBot: 22, itemGap: 14, minGap: 24 },
    { titleSize: 26, mainSize: 26, subSize: 18, padTop: 20, padBot: 20, itemGap: 12, minGap: 20 },
    { titleSize: 24, mainSize: 24, subSize: 17, padTop: 18, padBot: 18, itemGap: 10, minGap: 18 },
    { titleSize: 23, mainSize: 22, subSize: 16, padTop: 16, padBot: 16, itemGap: 9, minGap: 16 },
    { titleSize: 21, mainSize: 20, subSize: 15, padTop: 14, padBot: 14, itemGap: 8, minGap: 14 },
  ];

  type RenderedLine = {
    datePrefix?: string;
    dateColor?: string;
    main: string[];
    sub: string[];
    color: string;
  };

  type MeasuredSection = {
    sec: Section;
    cardH: number;
    titleYOffset: number;
    bodyStartOffset: number;
    mainLineH: number;
    subLineH: number;
    itemGap: number;
    boxH: number;
    renderedLines: RenderedLine[];
  };

  let chosen: {
    scale: (typeof scales)[number];
    items: MeasuredSection[];
    totalCardsH: number;
  } | null = null;

  for (const s of scales) {
    const mainLineH = Math.round(s.mainSize * 1.48);
    const subLineH = Math.round(s.subSize * 1.42);
    const titleH = Math.round(s.titleSize * 1.45);
    const boxH = Math.round(s.mainSize * 3.1);
    const items: MeasuredSection[] = [];
    let totalCardsH = 0;

    for (const sec of sections) {
      const renderedLines: RenderedLine[] = [];
      let bodyH = 0;
      if (sec.gridBoxes?.length) {
        const rows = Math.ceil(sec.gridBoxes.length / 2);
        bodyH = rows * boxH + Math.max(0, rows - 1) * 14 + 6;
      } else {
        for (let idx = 0; idx < sec.lines.length; idx++) {
          const l = sec.lines[idx];
          const fullText = l.datePrefix ? `${l.datePrefix}${l.text}` : l.text;
          const main = wrapTextExact(assets, fullText, s.mainSize, textW);
          const sub = l.sub ? wrapTextExact(assets, l.sub, s.subSize, textW) : [];
          bodyH += main.length * mainLineH + (sub.length ? sub.length * subLineH + 2 : 0);
          if (idx < sec.lines.length - 1) bodyH += s.itemGap;
          renderedLines.push({
            datePrefix: l.datePrefix,
            dateColor: l.dateColor,
            main,
            sub,
            color: l.color ?? "#ffffff",
          });
        }
      }
      const cardH = s.padTop + titleH + 8 + bodyH + s.padBot;
      totalCardsH += cardH;
      items.push({
        sec,
        cardH,
        titleYOffset: s.padTop + s.titleSize,
        bodyStartOffset: s.padTop + titleH + 6,
        mainLineH,
        subLineH,
        itemGap: s.itemGap,
        boxH,
        renderedLines,
      });
    }

    const minTotal = totalCardsH + Math.max(0, items.length - 1) * s.minGap;
    if (minTotal <= maxHeight || s === scales[scales.length - 1]) {
      chosen = { scale: s, items, totalCardsH };
      break;
    }
  }

  if (!chosen) return "";

  const { scale, items, totalCardsH } = chosen;
  // Extra vertical space ko cards ke beech evenly distribute karo (zero empty void)
  const remaining = Math.max(0, maxHeight - totalCardsH);
  const gap =
    items.length > 1
      ? Math.min(48, Math.max(scale.minGap, Math.floor(remaining / (items.length - 1))))
      : 0;
  const usedTotal = totalCardsH + Math.max(0, items.length - 1) * gap;
  let y = startY + Math.max(0, Math.floor((maxHeight - usedTotal) / 2));

  const parts: string[] = [];
  for (const item of items) {
    if (y + item.cardH > maxY + 10) break;

    parts.push(
      `<rect x="${cardX}" y="${y}" width="${cardW}" height="${item.cardH}" rx="18" fill="#132247" fill-opacity="0.78" stroke="${item.sec.accent}" stroke-opacity="0.4" stroke-width="1.5" />`,
    );
    parts.push(
      `<rect x="${cardX}" y="${y + 14}" width="6" height="${item.cardH - 28}" rx="3" fill="${item.sec.accent}" />`,
    );
    parts.push(
      renderShapedText(
        assets,
        item.sec.title,
        textX,
        y + item.titleYOffset,
        scale.titleSize,
        item.sec.accent,
        { bold: true },
      ),
    );

    let ly = y + item.bodyStartOffset;
    if (item.sec.gridBoxes?.length) {
      const colGap = 18;
      const rowGap = 14;
      const colW = Math.floor((textW - colGap) / 2);
      const labelSize = Math.max(16, scale.mainSize - 4);
      const dateSize = Math.max(20, scale.mainSize + 2);
      const boxTopStart = ly + 6;

      item.sec.gridBoxes.forEach((box, bi) => {
        const col = bi % 2;
        const row = Math.floor(bi / 2);
        const bx = textX + col * (colW + colGap);
        const by = boxTopStart + row * (item.boxH + rowGap);

        parts.push(
          `<rect x="${bx}" y="${by}" width="${colW}" height="${item.boxH}" rx="14" fill="#0b152b" fill-opacity="0.92" stroke="${box.accent}" stroke-opacity="0.6" stroke-width="1.5" />`,
        );
        parts.push(
          `<rect x="${bx}" y="${by + 10}" width="5" height="${item.boxH - 20}" rx="2.5" fill="${box.accent}" />`,
        );
        parts.push(
          renderShapedText(
            assets,
            box.label,
            bx + 20,
            by + Math.round(item.boxH * 0.42),
            labelSize,
            box.labelColor,
            { bold: true },
          ),
        );
        parts.push(
          renderShapedText(
            assets,
            box.date,
            bx + 20,
            by + Math.round(item.boxH * 0.8),
            dateSize,
            "#ffffff",
            { bold: true },
          ),
        );
      });
    } else {
      for (let idx = 0; idx < item.renderedLines.length; idx++) {
        const rl = item.renderedLines[idx];
        for (let li = 0; li < rl.main.length; li++) {
          const line = rl.main[li];
          ly += item.mainLineH;
          if (li === 0 && rl.datePrefix && line.startsWith(rl.datePrefix)) {
            const rest = line.slice(rl.datePrefix.length);
            const prefixW = measureTextWidth(assets, rl.datePrefix, scale.mainSize);
            parts.push(
              renderShapedText(
                assets,
                rl.datePrefix,
                textX,
                ly,
                scale.mainSize,
                rl.dateColor ?? item.sec.accent,
                { bold: true },
              ),
            );
            if (rest) {
              parts.push(
                renderShapedText(
                  assets,
                  rest,
                  textX + prefixW,
                  ly,
                  scale.mainSize,
                  rl.color,
                  { bold: true },
                ),
              );
            }
          } else {
            parts.push(
              renderShapedText(assets, line, textX, ly, scale.mainSize, rl.color, { bold: true }),
            );
          }
        }
        for (const line of rl.sub) {
          ly += item.subLineH;
          parts.push(
            renderShapedText(assets, line, textX, ly, scale.subSize, "#cbd5e1", { opacity: 0.82 }),
          );
        }
        if (idx < item.renderedLines.length - 1) ly += item.itemGap;
      }
    }

    y += item.cardH + gap;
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
