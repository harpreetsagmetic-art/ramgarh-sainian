import Container from "@/components/Container";
import JsonLd from "@/components/JsonLd";
import PageBanner from "@/components/PageBanner";
import UpiPay from "@/components/UpiPay";
import { labels, pick, site } from "@/lib/content";
import { x } from "@/lib/extra";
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
    path: "/donate",
    title: t.home.donateTitle,
    description: t.home.donateText,
    keywords: [
      "Donate Gurudwara Sahib Ramgarh Sainian",
      "Daswandh",
      "Seva",
      "ਦਸਵੰਧ",
      "ਸੇਵਾ ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ",
    ],
  });
}

export default async function DonatePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(locale, [{ name: t.home.donateTitle, path: "/donate" }])} />
      <PageBanner title={t.home.donateTitle} subtitle={t.home.donateText} />
      <Container className="max-w-lg space-y-10 py-8">
                <UpiPay
          upiId={site.upiId}
          payee={pick(locale, site.payee)}
          upiName={site.upiName}
          showAppButton={site.upiAppButton}
          labels={{
            upiId: pick(locale, labels.upiId),
            payee: pick(locale, labels.payee),
            copy: pick(locale, labels.copy),
            copied: pick(locale, labels.copied),
            amount: pick(locale, labels.amount),
            amountHint: pick(locale, x.amountHint),
            scanQr: pick(locale, labels.scanQr),
            note: pick(locale, labels.donateNote),
            saveQr: pick(locale, x.saveQr),
            howTitle: pick(locale, x.howTitle),
            step1: pick(locale, x.step1),
            step2: pick(locale, x.step2),
            step3: pick(locale, x.step3),
            orAnother: pick(locale, x.orAnother),
            orId: pick(locale, x.orId),
            safety: pick(locale, x.safety),
            openApp: pick(locale, x.openApp),
          }}
        />

        {/* Donation accounts (transparency) */}
        {/* <section className="space-y-4">
          <h2 className="text-xl font-bold">{pick(locale, labels.accounts)}</h2>
          <p className="rounded-xl bg-gold/30 p-3 text-sm">{pick(locale, labels.sampleData)}</p>

          {accounts.map((a) => {
            // Total database mein store nahi karte, items se calculate karte hain
            const spent = a.items.reduce((sum, i) => sum + i.amount, 0);
            return (
              <div key={a.month} className="rounded-2xl bg-white p-5 shadow-sm">
                <h3 className="text-lg font-bold">{monthName(a.month)}</h3>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-cream p-2">
                    <p className="font-bold">{inr(a.collected)}</p>
                    <p className="text-xs text-navy/60">{pick(locale, labels.collected)}</p>
                  </div>
                  <div className="rounded-xl bg-cream p-2">
                    <p className="font-bold">{inr(spent)}</p>
                    <p className="text-xs text-navy/60">{pick(locale, labels.spent)}</p>
                  </div>
                  <div className="rounded-xl bg-cream p-2">
                    <p className="font-bold text-saffron">{inr(a.collected - spent)}</p>
                    <p className="text-xs text-navy/60">{pick(locale, labels.balance)}</p>
                  </div>
                </div>

                <ul className="mt-3 divide-y divide-navy/10">
                  {a.items.map((i, idx) => (
                    <li key={idx} className="flex justify-between py-2">
                      <span>{pick(locale, i.title)}</span>
                      <span className="font-medium">{inr(i.amount)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section> */}
      </Container>
    </>
  );
}