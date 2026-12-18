import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // Static pages: no API data, no user state -> build once at build time.
  { path: 'login', renderMode: RenderMode.Prerender },
  { path: 'register', renderMode: RenderMode.Prerender },
  { path: 'forget', renderMode: RenderMode.Prerender },

  // Auth-protected pages: token lives in localStorage, the srver can't see it.
  // Render in the borwser only so the guard and the user's data run there.
  { path: 'cart', renderMode: RenderMode.Client },
  { path: 'wishlist', renderMode: RenderMode.Client },
  { path: 'allorders', renderMode: RenderMode.Client },
  { path: 'checkout/:id', renderMode: RenderMode.Client },

  // Catalog pages: public, SEO-relevant, data changes (prices/stock) -> SSR per request.
  { path: '', renderMode: RenderMode.Server },
  { path: 'shop', renderMode: RenderMode.Server },
  { path: 'shop/:slug/:id', renderMode: RenderMode.Server },
  { path: 'brands', renderMode: RenderMode.Server },
  { path: 'categories', renderMode: RenderMode.Server },
  { path: 'categories/:slug/:id', renderMode: RenderMode.Server },

  // Unknown URLs: the client router redirects to '' -> server answers with a a redirect.
  { path: '**', renderMode: RenderMode.Server }
];
