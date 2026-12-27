import type { ReactNode } from 'react';
import { DocsShell } from '@/components/docs-shell';
import { docsIndex } from '@/lib/docs-content';
import './docs.css';

export default function DocsLayout({ children }: { children: ReactNode }) {
  return <DocsShell items={docsIndex}>{children}</DocsShell>;
}
