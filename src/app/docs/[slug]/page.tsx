import { notFound } from 'next/navigation';
import { DocsArticle } from '@/components/docs-article';
import { docsHref, docsPages, findDocsPage } from '@/lib/docs-content';
import { pageMetadata } from '@/lib/page-metadata';

export const dynamicParams = false;

export function generateStaticParams() {
  return docsPages.filter(page => page.slug && page.slug !== 'status').map(page => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const page = findDocsPage((await params).slug);
  if (!page) notFound();
  return pageMetadata(page.title, page.description, docsHref(page.slug));
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const page = findDocsPage((await params).slug);
  if (!page) notFound();
  return <DocsArticle page={page} />;
}
