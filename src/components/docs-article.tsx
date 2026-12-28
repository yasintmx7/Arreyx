import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Info, Link as LinkIcon } from 'lucide-react';
import { docsHref, docsPages, type DocsPage } from '@/lib/docs-content';
import { DocsCopyButton } from './docs-copy-button';

export function DocsArticle({ page, children }: { page: DocsPage; children?: ReactNode }) {
  const index = docsPages.findIndex(item => item.slug === page.slug);
  const previous = docsPages[index - 1];
  const next = docsPages[index + 1];
  const text = [page.title, page.description, page.intro, page.note, ...page.sections.flatMap(section => [section.title, ...(section.paragraphs ?? []), ...(section.bullets ?? []), ...(section.steps ?? []), ...(section.diagram ?? []), section.note, section.table ? [section.table.headers.join(' | '), ...section.table.rows.map(row => row.join(' | '))].join('\n') : '', ...(section.cards ?? []).map(card => `${card.title}: ${card.description} (${card.href})`)])].filter(Boolean).join('\n\n');

  return <article className="docs-article">
    <header className="docs-article-header"><p className="docs-eyebrow">{page.group}</p><div className="docs-title-row"><h1>{page.title}</h1><DocsCopyButton key={page.slug} text={text} /></div><p className="docs-description">{page.description}</p></header>
    <div className="docs-prose">
      {page.intro && <p>{page.intro}</p>}
      {page.note && <aside className="docs-callout" role="note"><Info size={18} /><p>{page.note}</p></aside>}
      {children}
      {page.sections.map(section => <section key={section.id} id={section.id}>
        <h2><a href={`#${section.id}`} aria-label={`Link to ${section.title}`}><LinkIcon size={15} /></a>{section.title}</h2>
        {section.paragraphs?.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        {section.diagram && <ol className="docs-architecture" aria-label={section.title}>{section.diagram.map((node,i)=><li key={node}><span>{String(i+1).padStart(2,'0')}</span><strong>{node}</strong></li>)}</ol>}
        {section.steps && <ol className="docs-steps">{section.steps.map(step => <li key={step}>{step}</li>)}</ol>}
        {section.bullets && <ul>{section.bullets.map(bullet => <li key={bullet}>{bullet}</li>)}</ul>}
        {section.table && <div className="docs-table-wrap"><table><thead><tr>{section.table.headers.map(header => <th key={header} scope="col">{header}</th>)}</tr></thead><tbody>{section.table.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, columnIndex) => <td key={columnIndex} data-label={section.table?.headers[columnIndex]}>{cell}</td>)}</tr>)}</tbody></table></div>}
        {section.note && <aside className="docs-callout" role="note"><Info size={18} /><p>{section.note}</p></aside>}
        {section.cards && <div className="docs-cards">{section.cards.map(card => <Link key={card.href} href={card.href} {...(card.href.startsWith('https://') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}><strong>{card.title}<ArrowRight size={16} /></strong><span>{card.description}</span></Link>)}</div>}
      </section>)}
    </div>
    <nav className="docs-pagination" aria-label="Documentation pages">{previous ? <Link href={docsHref(previous.slug)}><small><ArrowLeft size={13} /> Previous</small><strong>{previous.title}</strong></Link> : <span />}{next && <Link className="docs-next" href={docsHref(next.slug)}><small>Next <ArrowRight size={13} /></small><strong>{next.title}</strong></Link>}</nav>
  </article>;
}
