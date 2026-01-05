import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

export default createMiddleware(routing);

export const config = {
    // Match all routes except API routes, Next.js internals, and static files
    // This allows the middleware to catch routes without locale prefixes (e.g., /docs)
    // and redirect them to the default locale (e.g., /en/docs)
    matcher: ['/((?!api|_next|_vercel|.*\\..*).*)']
};
