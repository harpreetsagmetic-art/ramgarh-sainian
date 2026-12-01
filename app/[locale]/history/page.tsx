import Container from "@/components/Container";
import HistoryBrowser from "@/components/HistoryBrowser";
import JsonLd from "@/components/JsonLd";
import PageBanner from "@/components/PageBanner";
import { x } from "@/lib/extra";
import { topics } from "@/lib/history-topics";
import { isLocale } from "@/lib/i18n";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const revalidate = 86400;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return buildMetadata({
    locale,
    path: "/history",
    title: x.historyTitle[locale],
    description: x.historySub[locale],
    keywords: [
      "Sikh History",
      "Guru Sahiban",
      "Fatehgarh Sahib History",
      "Chhote Sahibzade",
      "ਸਿੱਖ ਇਤਿਹਾਸ",
      "ਗੁਰੂ ਸਾਹਿਬਾਨ",
    ],
  });
}

export default async function HistoryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  // Client ko sirf zaroori fields bhejte hain
  const items = topics.map(({ slug, group, name, local }) => ({ slug, group, name, local }));

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(locale, [{ name: x.historyTitle[locale], path: "/history" }])} />
      <PageBanner title={x.historyTitle[locale]} subtitle={x.historySub[locale]} image="/images/hero.jpg" />
      <Container className="py-8">
        <HistoryBrowser items={items} locale={locale} />
      </Container>
    </>
  );
}