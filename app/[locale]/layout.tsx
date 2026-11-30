import BottomNav from "@/components/BottomNav";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { x } from "@/lib/extra";
import { getDictionary, isLocale, locales } from "@/lib/i18n";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/seo";
import { wx } from "@/lib/weather-text";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Noto_Sans_Gurmukhi, Poppins } from "next/font/google";
import { notFound } from "next/navigation";
import "../globals.css";

const gurmukhi = Noto_Sans_Gurmukhi({
  subsets: ["gurmukhi", "latin"],
  weight: ["400", "500", "700"],
  variable: "--font-gurmukhi",
  display: "swap",
});
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

export const viewport: Viewport = { themeColor: "#1D2951", viewportFit: "cover" };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isPa = locale === "pa";
  const siteTitle = isPa
    ? "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ) | Ramgarh Sainian"
    : "Ramgarh Sainian (Saini Majra) | Fatehgarh Sahib, Punjab";
  const description = isPa
    ? "ਪਿੰਡ ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ (ਸੈਣੀ ਮਾਜਰਾ), ਜ਼ਿਲ੍ਹਾ ਫ਼ਤਿਹਗੜ੍ਹ ਸਾਹਿਬ, ਪੰਜਾਬ — ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ, ਰੋਜ਼ਾਨਾ ਹੁਕਮਨਾਮਾ, ਲਾਈਵ ਕੀਰਤਨ, ਨਾਨਕਸ਼ਾਹੀ ਸਿੱਖ ਕੈਲੰਡਰ, ਮੌਸਮ ਅਤੇ ਪਿੰਡ ਦਾ ਨਕਸ਼ਾ।"
    : "Official website of Ramgarh Sainian (Saini Majra), Fatehgarh Sahib, Punjab — Gurudwara Sahib, Daily Hukamnama, Live Kirtan, Nanakshahi Sikh Calendar, Weather, and Village Map.";

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: siteTitle,
      template: isPa ? "%s | ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ" : "%s | Ramgarh Sainian",
    },
    description,
    keywords: [
      "Ramgarh Sainian",
      "Saini Majra",
      "Ramgarh Sanian",
      "Fatehgarh Sahib",
      "Chuni Kalan",
      "Punjab",
      "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ",
      "ਸੈਣੀ ਮਾਜਰਾ",
      "ਫ਼ਤਿਹਗੜ੍ਹ ਸਾਹਿਬ",
      "Gurudwara Sahib",
      "Hukamnama",
      "Nanakshahi Calendar",
      "Sangrand",
      "Puranmashi",
      "Massia",
      "Dasvi",
    ],
    icons: {
      icon: "/favicon.ico",
      apple: "/icons/apple-touch-icon.png",
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    openGraph: {
      title: siteTitle,
      description,
      siteName: "ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ | Ramgarh Sainian",
      locale: isPa ? "pa_IN" : "en_IN",
      alternateLocale: [isPa ? "en_IN" : "pa_IN"],
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: siteTitle,
      description,
      images: ["/images/og.jpg"],
    },
    alternates: {
      languages: {
        pa: `${SITE_URL}/pa`,
        en: `${SITE_URL}/en`,
      },
    },
  };
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const base = `/${locale}`;

  // Mobile bottom bar: 5 items
  const nav = [
    { href: base, label: t.nav.home, icon: "home" },
    { href: `${base}/village`, label: t.nav.village, icon: "village" },
    { href: `${base}/gurudwara`, label: t.nav.gurudwara, icon: "gurudwara" },
    { href: `${base}/live`, label: t.nav.live, icon: "live" },
    { href: `${base}/donate`, label: t.nav.donate, icon: "donate" },
  ];
  // Desktop header: 6 items (Contact ke saath)
  const headerItems = [
    ...nav,
    { href: `${base}/gallery`, label: t.nav.gallery },
    { href: `${base}/contact`, label: t.nav.contact },
  ];
  const footerLinks = [
    { href: `${base}/village`, label: t.nav.village },
    { href: `${base}/gurudwara`, label: t.nav.gurudwara },
    { href: `${base}/live`, label: t.nav.live },
    { href: `${base}/calendar`, label: t.nav.calendar },
    { href: `${base}/history`, label: t.nav.history },
    { href: `${base}/village-map`, label: x.mapTitle[locale] },
    { href: `${base}/weather`, label: wx.title[locale] },
    { href: `${base}/donate`, label: t.nav.donate },
    { href: `${base}/contact`, label: t.nav.contact },
  ];

  return (
    <html lang={locale === "pa" ? "pa" : "en"} className={`${gurmukhi.variable} ${poppins.variable}`}>
      <body className="font-sans antialiased">
        <Header locale={locale} items={headerItems} name={t.site.name} switchLabel={t.common.switchTo} />
        <main className="min-h-[70vh] pb-24 md:pb-0">{children}</main>
        <Footer name={t.site.name} location={t.site.location} rights={t.common.rights} links={footerLinks} />
        <BottomNav items={nav} />
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}
