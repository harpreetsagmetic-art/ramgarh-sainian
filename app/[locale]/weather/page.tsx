import Container from "@/components/Container";
import JsonLd from "@/components/JsonLd";
import PageBanner from "@/components/PageBanner";
import WeatherFull from "@/components/WeatherFull";
import { isLocale } from "@/lib/i18n";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";
import { wx } from "@/lib/weather-text";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const revalidate = 1800; // 30 minute

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return buildMetadata({
    locale,
    path: "/weather",
    title: wx.title[locale],
    description:
      locale === "pa"
        ? "ਪਿੰਡ ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ), ਫ਼ਤਿਹਗੜ੍ਹ ਸਾਹਿਬ ਦਾ ਲਾਈਵ ਮੌਸਮ, AQI, ਮੀਂਹ ਅਤੇ 7 ਦਿਨਾਂ ਦੀ ਭਵਿੱਖਬਾਣੀ।"
        : "Live weather, AQI, rain forecast, and 7-day outlook for Ramgarh Sainian (Saini Majra), Fatehgarh Sahib, Punjab.",
    keywords: [
      "Ramgarh Sainian Weather",
      "Fatehgarh Sahib Weather",
      "Chuni Kalan Weather",
      "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ ਮੌਸਮ",
    ],
  });
}

export default async function WeatherPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(locale, [{ name: wx.title[locale], path: "/weather" }])} />
      <PageBanner title={wx.title[locale]} image="/images/hero.jpg" />
      <Container className="py-8">
        <WeatherFull locale={locale} />
      </Container>
    </>
  );
}