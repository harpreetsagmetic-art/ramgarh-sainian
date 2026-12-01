import Container from "@/components/Container";
import GalleryGrid from "@/components/GalleryGrid";
import JsonLd from "@/components/JsonLd";
import PageBanner from "@/components/PageBanner";
import { labels, pick } from "@/lib/content";
import { getDictionary, isLocale } from "@/lib/i18n";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";
import { getGalleryImages } from "@/lib/supabase";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const revalidate = 3600;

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
  const images = await getGalleryImages();

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(locale, [{ name: t.nav.gallery, path: "/gallery" }])} />
      <PageBanner title={t.nav.gallery} image="/images/hero.jpg" />
      <Container className="py-8">
        <GalleryGrid
          images={images}
          locale={locale}
          emptyLabel={pick(locale, labels.gallerySoon)}
        />
      </Container>
    </>
  );
}
