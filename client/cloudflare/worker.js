// Serves the results site. Static files are answered by Cloudflare before this runs; only paths with no file get
// here. /api/review/* is the clinician review API (review.js, D1). Screens (routes.js) get the app page; other
// /api/* paths and missing files are plain 404s; any other address gets the not-found page (dist/404.html, it shows
// "There's nothing on this page") with a real 404 status. Each screen is its own prerendered file (scripts/prerender.mjs),
// which Cloudflare serves at its clean path (/governance is governance.html).
import HEADERS from './headers.json';
import { makeApi } from './review.js';
import { APP_ROUTES } from './routes.js';

const review = makeApi(HEADERS);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/review/')) return (await review(request, env)) ?? notFound();
    if (url.pathname.startsWith('/api/') || /\.[^/]*$/.test(url.pathname)) return notFound();
    if (APP_ROUTES.test(url.pathname)) return env.ASSETS.fetch(new Request(new URL(url.pathname.replace(/(.)\/+$/, '$1'), url), request));
    const app = await env.ASSETS.fetch(new Request(new URL('/404', url), request));
    const headers = new Headers(app.headers);
    headers.set('Cache-Control', 'no-store, no-transform');
    return new Response(app.body, { status: 404, headers });
  },
};

function notFound() {
  return new Response('Not found', { status: 404, headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}
