import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';
import { routing } from './i18n/routing';

const intlMiddleware = createMiddleware(routing);

export default function middleware(request: NextRequest) {
    // Exclude /miniapp routes from locale routing (Mini Apps don't need locales)
    if (request.nextUrl.pathname.startsWith('/miniapp')) {
        return NextResponse.next();
    }

    const pathname = request.nextUrl.pathname;

    // With localePrefix: 'as-needed', paths with /en prefix should redirect to remove it
    // This ensures clean URLs like fathomtheabyss.xyz instead of fathomtheabyss.xyz/en
    if (pathname === '/en' || pathname.startsWith('/en/')) {
        const newPath = pathname === '/en' ? '/' : pathname.replace(/^\/en/, '');
        const newUrl = request.nextUrl.clone();
        newUrl.pathname = newPath;
        return NextResponse.redirect(newUrl);
    }

    // For all other paths without locale prefix, next-intl with 'as-needed' will
    // internally rewrite to default locale (en) without redirecting
    // This preserves the URL in the browser, which is essential for embeds in feeds
    return intlMiddleware(request);
}

export const config = {
    // Match all routes except API routes, Next.js internals, static files, and miniapp
    // With localePrefix: 'as-needed', routes without locale prefixes (e.g., /docs) will
    // serve the default locale (en) directly without redirect, which preserves embeds in feeds
    matcher: ['/((?!api|_next|_vercel|.*\\..*).*)']
};
