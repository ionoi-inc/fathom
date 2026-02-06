import type { Metadata } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://fathomtheabyss.xyz';

export const metadata: Metadata = {
  title: "Dashboard | Fathom",
  description: "Monitor your trading portfolio, view live positions, and track performance with Fathom's autonomous trading dashboard.",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${siteUrl}/dashboard`,
    siteName: "Fathom",
    title: "Dashboard | Fathom",
    description: "Monitor your trading portfolio, view live positions, and track performance with Fathom's autonomous trading dashboard.",
    images: [
      {
        url: `${siteUrl}/images/animated-fathom.png`,
        width: 1200,
        height: 1200,
        alt: "Fathom Dashboard - Trading Portfolio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Dashboard | Fathom",
    description: "Monitor your trading portfolio, view live positions, and track performance with Fathom's autonomous trading dashboard.",
    images: [`${siteUrl}/images/animated-fathom.png`],
    creator: "@fathom",
    site: "@fathom",
  },
  alternates: {
    canonical: `${siteUrl}/dashboard`,
  },
  metadataBase: new URL(siteUrl),
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

