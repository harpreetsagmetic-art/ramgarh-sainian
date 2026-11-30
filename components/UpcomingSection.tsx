import { pick } from "@/lib/content";
import { x } from "@/lib/extra";
import { fmtDay, holidayName } from "@/lib/gurpurab";
import { getUpcoming } from "@/lib/jantri";
import type { Locale } from "@/lib/i18n";
import { Sun } from "lucide-react";
import Link from "next/link";
import DaysLeft from "./DaysLeft";
import MoonPhase from "./MoonPhase";

export default async function UpcomingSection({
  locale, limit = 8,
}: { locale: Locale; limit?: number }) {
  const list = await getUpcoming(31);
  const daysLabel = pick(locale, x.daysLeft);
  const todayLabel = pick(locale, x.todayLabel);

  const cards = [
    { type: "sangrand", label: x.nextSangrand, icon: <Sun size={16} className="text-saffron" /> },
    { type: "puranmashi", label: x.nextPuranmashi, icon: <MoonPhase phase="full" /> },
    { type: "massia", label: x.nextMassia, icon: <MoonPhase phase="new" /> },
    { type: "dasvi", label: x.nextDasvi, icon: <MoonPhase phase="waxing" /> },
  ];

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">{pick(locale, x.upcomingTitle)}</h2>

      {list.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-navy/70 shadow-sm">{pick(locale, x.upcomingNone)}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
           {cards.map(({ type, label, icon }) => {
              const h = list.find((i) => i.type === type);
              return (
                <div key={type} className="rounded-2xl border-b-4 border-saffron bg-white p-4 shadow-sm">
                  <p className="flex items-center gap-2 text-sm font-medium text-navy/70">
                   {icon} {pick(locale, label)}
                  </p>
                  {h ? (
                    <>
                      <p className="mt-1 font-bold">{fmtDay(h.date, locale)}</p>
                      <p className="text-sm font-medium text-saffron">
                        <DaysLeft date={h.date} daysLabel={daysLabel} todayLabel={todayLabel} />
                      </p>
                      {h.status === "estimated" && (
                        <p className="text-xs text-navy/50">{pick(locale, x.estimated)}</p>
                      )}
                    </>
                  ) : (
                    <p className="mt-1 text-navy/50">—</p>
                  )}
                </div>
              );
            })}
          </div>

          <ul className="divide-y divide-navy/10 rounded-2xl bg-white shadow-sm">
            {list.slice(0, limit).map((h, i) => (
              <li key={`${h.id}-${h.date}-${i}`} className="flex items-start justify-between gap-3 p-4">
                <div>
                  <p className="font-bold">
                    {holidayName(h, locale)}
                    {h.status === "estimated" && (
                      <span className="ml-2 text-xs font-normal text-navy/50">({pick(locale, x.estimated)})</span>
                    )}
                  </p>
                  <p className="text-sm text-navy/60">{fmtDay(h.date, locale)}</p>
                </div>
                <span className="shrink-0 text-sm font-medium text-saffron">
                  <DaysLeft date={h.date} daysLabel={daysLabel} todayLabel={todayLabel} />
                </span>
              </li>
            ))}
          </ul>

          <p className="text-xs text-navy/50">{pick(locale, x.calendarSource)}</p>
                    <Link href={`/${locale}/calendar`} className="inline-block text-sm font-bold text-saffron">
            {pick(locale, x.viewCalendar)} →
          </Link>
        </>
      )}
    </section>
  );
}