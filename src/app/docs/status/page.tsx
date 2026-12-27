import { DocsArticle } from '@/components/docs-article';
import { StatusChecks } from '@/components/status-checks';
import { findDocsPage } from '@/lib/docs-content';
import { pageMetadata } from '@/lib/page-metadata';

export const metadata = pageMetadata('Service status', 'Check direct browser access to the live providers used by ArreyX.', '/docs/status');

export default function StatusRoute() {
  return <DocsArticle page={findDocsPage('status')!}>
    <StatusChecks />
  </DocsArticle>;
}
