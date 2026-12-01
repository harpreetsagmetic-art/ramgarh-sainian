import Container from "@/components/Container";
import HistoryLink from "@/components/HistoryLink";
import HukamnamaCard from "@/components/HukamnamaCard";
import JsonLd from "@/components/JsonLd";
import LiveLink from "@/components/LiveLink";
import NitnemSection from "@/components/NitnemSection";
import PageBanner from "@/components/PageBanner";
import UpcomingSection from "@/components/UpcomingSection";
import { gurudwara, pick } from "@/lib/content";
import { getDictionary, isLocale } from "@/lib/i18n";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const revalidate = 1800;// har visit par taza Hukamnama

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale);
  return buildMetadata({
    locale,
    path: "/gurudwara",
    title: t.nav.gurudwara,
    description: pick(locale, gurudwara.about),
    keywords: [
      "Gurudwara Sahib Ramgarh Sainian",
      "Daily Hukamnama",
      "Nitnem",
      "Saini Majra Gurudwara",
      "ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ",
      "ਹੁਕਮਨਾਮਾ",
    ],
  });
}

export default async function GurudwaraPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(locale, [{ name: t.nav.gurudwara, path: "/gurudwara" }])} />
      <PageBanner title={`ੴ ${t.nav.gurudwara}`} subtitle={t.site.name} image="/images/hero.jpg" />
      <Container className="space-y-10 py-8">
        <p className="leading-relaxed text-navy/80">{pick(locale, gurudwara.about)}</p>
        <LiveLink locale={locale} />
        <HistoryLink locale={locale} />
        <HukamnamaCard locale={locale} />
        <NitnemSection locale={locale} />
        <UpcomingSection locale={locale} limit={40} />
      </Container>
    </>
  );
}