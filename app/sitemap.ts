import type { MetadataRoute } from "next";
import { topics } from "@/lib/history-topics";
import { locales } from "@/lib/i18n";
import { SITE_URL } from "@/lib/seo";

const staticRoutes: {
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}[] = [
  { path: "", changeFrequency: "daily", priority: 1.0 },
  { path: "/village", changeFrequency: "monthly", priority: 0.9 },
  { path: "/gurudwara", changeFrequency: "daily", priority: 0.9 },
  { path: "/live", changeFrequency: "hourly", priority: 0.9 },
  { path: "/calendar", changeFrequency: "daily", priority: 0.9 },
  { path: "/weather", changeFrequency: "hourly", priority: 0.8 },
  { path: "/village-map", changeFrequency: "yearly", priority: 0.8 },
  { path: "/history", changeFrequency: "weekly", priority: 0.8 },
  { path: "/donate", changeFrequency: "monthly", priority: 0.7 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.6 },
  { path: "/gallery", changeFrequency: "monthly", priority: 0.4 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const route of staticRoutes) {
    const alternates = {
      languages: {
        pa: `${SITE_URL}/pa${route.path}`,
        en: `${SITE_URL}/en${route.path}`,
        "x-default": `${SITE_URL}/pa${route.path}`,
      },
    };
    for (const locale of locales) {
      entries.push({
        url: `${SITE_URL}/${locale}${route.path}`,
        lastModified,
        changeFrequency: route.changeFrequency,
        priority: route.priority,
        alternates,
      });
    }
  }

  for (const topic of topics) {
    const path = `/history/${topic.slug}`;
    const alternates = {
      languages: {
        pa: `${SITE_URL}/pa${path}`,
        en: `${SITE_URL}/en${path}`,
        "x-default": `${SITE_URL}/pa${path}`,
      },
    };
    for (const locale of locales) {
      entries.push({
        url: `${SITE_URL}/${locale}${path}`,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.7,
        alternates,
      });
    }
  }

  return entries;
}
