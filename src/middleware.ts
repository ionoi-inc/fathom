import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';
import { routing } from './i18n/routing';

const intlMiddleware = createMiddleware(routing);

export default function middleware(request: NextRequest) {
    // Exclude /miniapp routes from locale routing (Mini Apps don't need locales)
    if (request.nextUrl.pathname.startsWith('/miniapp')) {
        return NextResponse.next();
    }

    return intlMiddleware(request);
}

export const config = {
    // Match all routes except API routes, Next.js internals, static files, and miniapp
    // This allows the middleware to catch routes without locale prefixes (e.g., /docs)
    // and redirect them to the default locale (e.g., /en/docs)
    matcher: ['/((?!api|_next|_vercel|.*\\..*).*)']
};
