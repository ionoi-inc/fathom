import type { Metadata } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://fathomtheabyss.xyz';

export const metadata: Metadata = {
  title: "Markets | Fathom",
  description: "Explore token markets, place bets, and participate in Fathom's prediction markets powered by autonomous AI agents.",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${siteUrl}/markets`,
    siteName: "Fathom",
    title: "Markets | Fathom",
    description: "Explore token markets, place bets, and participate in Fathom's prediction markets powered by autonomous AI agents.",
    images: [
      {
        url: `${siteUrl}/images/animated-fathom.png`,
        width: 1200,
        height: 1200,
        alt: "Fathom Markets - Prediction Markets",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Markets | Fathom",
    description: "Explore token markets, place bets, and participate in Fathom's prediction markets powered by autonomous AI agents.",
    images: [`${siteUrl}/images/animated-fathom.png`],
    creator: "@fathom",
    site: "@fathom",
  },
  alternates: {
    canonical: `${siteUrl}/markets`,
  },
  metadataBase: new URL(siteUrl),
};

export default function MarketsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

