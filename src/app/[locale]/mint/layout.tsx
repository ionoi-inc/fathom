import type { Metadata } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://fathomtheabyss.xyz';

export const metadata: Metadata = {
  title: "Fathom NFT Mint",
  description: "Mint your Fathom Collective NFT. Join the autonomous trading ecosystem powered by dual-persona AI engine.",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${siteUrl}/mint`,
    siteName: "Fathom",
    title: "Fathom NFT Mint",
    description: "Mint your Fathom Collective NFT. Join the autonomous trading ecosystem powered by dual-persona AI engine.",
    images: [
      {
        url: `${siteUrl}/images/animated-fathom.png`,
        width: 1200,
        height: 1200,
        alt: "Fathom NFT - Mint Your Collective NFT",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Fathom NFT Mint",
    description: "Mint your Fathom Collective NFT. Join the autonomous trading ecosystem powered by dual-persona AI engine.",
    images: [`${siteUrl}/images/animated-fathom.png`],
    creator: "@fathom",
    site: "@fathom",
  },
  alternates: {
    canonical: `${siteUrl}/mint`,
  },
  metadataBase: new URL(siteUrl),
};

export default function MintLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

