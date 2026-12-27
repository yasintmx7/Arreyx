import type { MetadataRoute } from 'next';
import { docsHref, docsPages } from '@/lib/docs-content';

export const dynamic = 'force-static';

const routes = ['', '/swap', '/bridge', '/pools', '/portfolio', '/earn', '/orders', '/liquidity', '/safety', '/activity', '/terms', '/privacy', '/risk', '/support', ...docsPages.map(page => docsHref(page.slug))];

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map((route, index) => ({
    url: `https://arreyx.vercel.app${route}`,
    changeFrequency: index === 0 ? 'weekly' : route === '/docs/status' ? 'daily' : 'monthly',
    priority: index === 0 ? 1 : ['/swap', '/bridge', '/pools'].includes(route) ? 0.9 : 0.7,
  }));
}
