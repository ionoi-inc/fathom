import type { Metadata } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://fathomtheabyss.xyz';

export const metadata: Metadata = {
  title: "Portfolio | Fathom",
  description: "View your token holdings, allocation, and transaction history with Fathom's portfolio management system.",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${siteUrl}/portfolio`,
    siteName: "Fathom",
    title: "Portfolio | Fathom",
    description: "View your token holdings, allocation, and transaction history with Fathom's portfolio management system.",
    images: [
      {
        url: `${siteUrl}/images/animated-fathom.png`,
        width: 1200,
        height: 1200,
        alt: "Fathom Portfolio - Token Holdings",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Portfolio | Fathom",
    description: "View your token holdings, allocation, and transaction history with Fathom's portfolio management system.",
    images: [`${siteUrl}/images/animated-fathom.png`],
    creator: "@fathom",
    site: "@fathom",
  },
  alternates: {
    canonical: `${siteUrl}/portfolio`,
  },
  metadataBase: new URL(siteUrl),
};

export default function PortfolioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

