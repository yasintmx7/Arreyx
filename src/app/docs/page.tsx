import { DocsArticle } from '@/components/docs-article';
import { docsPages } from '@/lib/docs-content';
import { pageMetadata } from '@/lib/page-metadata';

export const metadata = pageMetadata('Documentation', 'Guides for swaps, bridges, orders, liquidity, and wallet tools in ArreyX.', '/docs');

export default function DocsPage() {
  return <DocsArticle page={docsPages[0]} />;
}
