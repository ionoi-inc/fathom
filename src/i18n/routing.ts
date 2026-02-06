import { defineRouting } from 'next-intl/routing';
import { createNavigation } from 'next-intl/navigation';

export const routing = defineRouting({
    // A list of all locales that are supported
    locales: ['en', 'fr', 'es', 'zh', 'it'],

    // Used when no locale matches
    defaultLocale: 'en',

    // Use 'as-needed' so default locale (en) doesn't get prefixed
    // This prevents redirects from /docs to /en/docs, which breaks embeds in feeds
    localePrefix: 'as-needed',

    // Disable automatic locale detection to avoid regex issues
    localeDetection: false
});

// Lightweight wrappers around Next.js' navigation APIs
// that will consider the routing configuration
export const { Link, redirect, usePathname, useRouter } =
    createNavigation(routing);
