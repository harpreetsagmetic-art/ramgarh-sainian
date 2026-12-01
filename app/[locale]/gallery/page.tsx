import Container from "@/components/Container";
import JsonLd from "@/components/JsonLd";
import PageBanner from "@/components/PageBanner";
import { labels, pick } from "@/lib/content";
import { getDictionary, isLocale } from "@/lib/i18n";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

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
    path: "/gallery",
    title: t.nav.gallery,
    description:
      locale === "pa"
        ? "ਪਿੰਡ ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ) ਅਤੇ ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ ਦੀਆਂ ਤਸਵੀਰਾਂ।"
        : "Photo gallery of Ramgarh Sainian (Saini Majra) village and Gurudwara Sahib.",
  });
}

export default async function GalleryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(locale, [{ name: t.nav.gallery, path: "/gallery" }])} />
      <PageBanner title={t.nav.gallery} />
      <Container className="py-8">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-2xl bg-linear-to-br from-navy to-navy/70 shadow-sm" />
          ))}
        </div>
        <p className="mt-4 text-center text-sm text-navy/60">{pick(locale, labels.gallerySoon)}</p>
      </Container>
    </>
  );
}