import type { Metadata } from "next";
import { site } from "./content";
import type { Locale } from "./i18n";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ramgarhsainian.site"
).replace(/\/$/, "");

export const DEFAULT_OG_IMAGE = {
  url: "/images/og.jpg",
  width: 1200,
  height: 630,
  alt: "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ | Ramgarh Sainian",
};

/**
 * Build canonical and hreflang alternate URLs for a localized route.
 * `path` should start with "/" (e.g. "/village") or be "" for the locale root.
 */
export function pageAlternates(locale: Locale, path = ""): Metadata["alternates"] {
  const cleanPath = path === "/" ? "" : path;
  return {
    canonical: `${SITE_URL}/${locale}${cleanPath}`,
    languages: {
      pa: `${SITE_URL}/pa${cleanPath}`,
      en: `${SITE_URL}/en${cleanPath}`,
      "x-default": `${SITE_URL}/pa${cleanPath}`,
    },
  };
}

type BuildMetaOpts = {
  locale: Locale;
  path?: string;
  title?: Metadata["title"];
  description: string;
  keywords?: string[];
  image?: string | { url: string; width?: number; height?: number; alt?: string };
  type?: "website" | "article";
  noIndex?: boolean;
};

/**
 * Build consistent page metadata with canonical, hreflang, OpenGraph, and Twitter tags.
 */
export function buildMetadata({
  locale,
  path = "",
  title,
  description,
  keywords,
  image,
  type = "website",
  noIndex = false,
}: BuildMetaOpts): Metadata {
  const cleanPath = path === "/" ? "" : path;
  const ogTitle =
    typeof title === "string"
      ? `${title} | ${locale === "pa" ? "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ" : "Ramgarh Sainian"}`
      : title && typeof title === "object" && "absolute" in title
        ? title.absolute
        : "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ | Ramgarh Sainian";

  const ogImage = image
    ? typeof image === "string"
      ? { url: image, alt: ogTitle }
      : image
    : DEFAULT_OG_IMAGE;

  return {
    ...(title ? { title } : {}),
    description,
    ...(keywords ? { keywords } : {}),
    alternates: pageAlternates(locale, cleanPath),
    ...(noIndex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: ogTitle,
      description,
      url: `${SITE_URL}/${locale}${cleanPath}`,
      siteName: locale === "pa" ? "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ | Ramgarh Sainian" : "Ramgarh Sainian",
      locale: locale === "pa" ? "pa_IN" : "en_IN",
      alternateLocale: [locale === "pa" ? "en_IN" : "pa_IN"],
      type,
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      images: [typeof ogImage === "string" ? ogImage : ogImage.url],
    },
  };
}

/**
 * Build Schema.org BreadcrumbList JSON-LD for subpages.
 */
export function breadcrumbJsonLd(
  locale: Locale,
  items: { name: string; path: string }[],
) {
  const homeName = locale === "pa" ? "ਮੁੱਖ ਪੰਨਾ" : "Home";
  const all = [{ name: homeName, path: "" }, ...items];

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}/${locale}${item.path}`,
    })),
  };
}

/**
 * Primary Schema.org graph for the village website, village place, and Gurudwara Sahib.
 */
export function homeJsonLd(locale: Locale) {
  const isPa = locale === "pa";
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/${locale}`,
        name: isPa ? "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ)" : "Ramgarh Sainian (Saini Majra)",
        alternateName: ["Ramgarh Sainian", "Saini Majra", "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ", "ਸੈਣੀ ਮਾਜਰਾ"],
        inLanguage: ["pa", "en"],
        description: isPa
          ? "ਪਿੰਡ ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ), ਜ਼ਿਲ੍ਹਾ ਫ਼ਤਿਹਗੜ੍ਹ ਸਾਹਿਬ, ਪੰਜਾਬ ਦੀ ਅਧਿਕਾਰਤ ਵੈੱਬਸਾਈਟ — ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ, ਰੋਜ਼ਾਨਾ ਹੁਕਮਨਾਮਾ, ਸਿੱਖ ਕੈਲੰਡਰ, ਮੌਸਮ ਅਤੇ ਪਿੰਡ ਦਾ ਨਕਸ਼ਾ।"
          : "Official website of Ramgarh Sainian (Saini Majra), Fatehgarh Sahib, Punjab — Gurudwara Sahib, Daily Hukamnama, Nanakshahi Sikh Calendar, Live Kirtan, Weather, and Village Map.",
      },
      {
        "@type": "Place",
        "@id": `${SITE_URL}/#village`,
        name: isPa ? "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ)" : "Ramgarh Sainian (Saini Majra)",
        alternateName: ["Saini Majra", "Ramgarh Sanian"],
        url: `${SITE_URL}/${locale}/village`,
        hasMap: site.mapUrl,
        geo: {
          "@type": "GeoCoordinates",
          latitude: 30.612361,
          longitude: 76.472778,
        },
        address: {
          "@type": "PostalAddress",
          addressLocality: "Ramgarh Sainian",
          addressRegion: "Punjab",
          postalCode: "140406",
          addressCountry: "IN",
        },
      },
      {
        "@type": "PlaceOfWorship",
        "@id": `${SITE_URL}/#gurudwara`,
        name: isPa
          ? "ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ, ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ"
          : "Gurudwara Sahib, Ramgarh Sainian",
        url: `${SITE_URL}/${locale}/gurudwara`,
        telephone: site.phone,
        hasMap: site.mapUrl,
        geo: {
          "@type": "GeoCoordinates",
          latitude: 30.612361,
          longitude: 76.472778,
        },
        address: {
          "@type": "PostalAddress",
          streetAddress: "Ramgarh Sainian (Saini Majra)",
          addressLocality: "Fatehgarh Sahib",
          addressRegion: "Punjab",
          postalCode: "140406",
          addressCountry: "IN",
        },
      },
    ],
  };
}
