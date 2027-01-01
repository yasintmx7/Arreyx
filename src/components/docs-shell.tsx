'use client';
import { AppMotion } from './app-motion';
import { AppHeader } from './app-header';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowLeftRight, ArrowUpRight, BookOpen, ChevronRight, GitBranch, List, Menu, Rocket, Search, Wallet, X } from 'lucide-react';
import type { DocsIndexItem } from '@/lib/docs-content';

const groups = [
  { title: 'Get started', icon: Rocket },
  { title: 'Trading', icon: ArrowLeftRight },
  { title: 'Your assets', icon: Wallet },
  { title: 'Resources', icon: BookOpen },
];

export function DocsShell({ items, children }: { items: DocsIndexItem[]; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const page = items.find(item => item.href === pathname.replace(/\/$/, '')) ?? items[0];
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeHeading, setActiveHeading] = useState('');
  const searchDialog = useRef<HTMLDialogElement>(null);
  const menuTrigger=useRef<HTMLButtonElement>(null);
  const sidebar=useRef<HTMLElement>(null);
  useEffect(()=>{if(!menuOpen)return;const container=sidebar.current;const trigger=menuTrigger.current;const search=searchDialog.current;if(!container)return;const links=[...container.querySelectorAll<HTMLElement>('a,button')];links[0]?.focus();const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!searchDialog.current?.open){event.preventDefault();setMenuOpen(false);}else if(event.key==='Tab'&&links.length){const first=links[0],last=links.at(-1)!;if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};const desktop=matchMedia('(min-width:801px)');const resize=()=>{if(desktop.matches)setMenuOpen(false);};document.addEventListener('keydown',onKey);desktop.addEventListener('change',resize);return()=>{document.removeEventListener('keydown',onKey);desktop.removeEventListener('change',resize);if(!search?.open)trigger?.focus();};},[menuOpen]);
  const searchInput = useRef<HTMLInputElement>(null);

  const openSearch = useCallback(() => {
    setMenuOpen(false);
    setQuery('');
    if (!searchDialog.current?.open) searchDialog.current?.showModal();
    searchInput.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openSearch(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openSearch]);

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActiveHeading(visible[0].target.id);
    }, { rootMargin: '-90px 0px -55% 0px' });
    const frame = requestAnimationFrame(() => {
      setActiveHeading(page.sections[0]?.id ?? '');
      page.sections.forEach(section => { const element = document.getElementById(section.id); if (element) observer.observe(element); });
    });
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [page]);

  const results = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return items.slice(0, 6);
    return items.filter(item => words.every(word => item.searchText.toLowerCase().includes(word)))
      .sort((a, b) => Number(b.title.toLowerCase().includes(query.toLowerCase())) - Number(a.title.toLowerCase().includes(query.toLowerCase())));
  }, [items, query]);

  return <div className="docs-shell" data-docs-theme="dark">
    <AppMotion /><a className="skip-link" href="#docs-content">Skip to main content</a>
    <AppHeader active="docs" />
    <div className="docs-header"><div className="docs-header-inner">
      <Link className="docs-brand" href="/docs"><strong>Documentation</strong></Link>
      <button className="docs-search-trigger" onClick={openSearch} aria-label="Search documentation"><Search size={17} /><span>Search documentation</span><kbd>Ctrl K</kbd></button>
      <a className="docs-github" href="https://github.com/yasintmx7/Arreyx" target="_blank" rel="noopener noreferrer"><GitBranch size={17} /><span>GitHub</span></a>
    </div></div>

    <div className="docs-mobile-bar"><button type="button" ref={menuTrigger} onClick={() => setMenuOpen(value => !value)} aria-expanded={menuOpen} aria-controls="docs-navigation">{menuOpen ? <X size={18} /> : <Menu size={18} />}<span>{page.title}</span><ChevronRight size={14} /></button><button onClick={openSearch} aria-label="Search documentation"><Search size={18} /></button></div>
    {menuOpen && <button className="docs-menu-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close documentation menu" />}

    <div className="docs-layout">
      <aside ref={sidebar} role={menuOpen?'dialog':undefined} aria-modal={menuOpen?true:undefined} aria-label="Documentation navigation" className={`docs-sidebar${menuOpen ? ' is-open' : ''}`}>
        {menuOpen && <div className="docs-drawer-heading"><strong>Documentation</strong><button type="button" onClick={() => setMenuOpen(false)} aria-label="Close documentation navigation"><X size={18}/></button></div>}
        <nav id="docs-navigation" aria-label="Documentation navigation">{groups.map(group => <div className="docs-nav-group" key={group.title}>
          <h2><group.icon size={15} />{group.title}</h2>
          {items.filter(item => item.group === group.title).map(item => <Link key={item.href} href={item.href} className={page.href === item.href ? 'active' : ''} aria-current={page.href === item.href ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{item.title}</Link>)}
        </div>)}</nav>
        <Link className="docs-back-to-app" href="/swap" onClick={() => setMenuOpen(false)}><ArrowLeft size={14} /> Back to app</Link>
      </aside>
      <main id="docs-content" className="docs-content" tabIndex={-1}>
        {page.sections.length > 1 && <details className="docs-mobile-toc"><summary>On this page</summary><nav aria-label="Jump to section">{page.sections.map(section => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}</nav></details>}
        {children}<div className="docs-footer"><span>ArreyX documentation</span><a href="https://github.com/yasintmx7/Arreyx/issues" target="_blank" rel="noopener noreferrer">Suggest an improvement <ArrowUpRight size={13} /></a></div></main>
      <aside className="docs-toc" aria-label="On this page"><h2><List size={14} />On this page</h2><nav>{page.sections.map(section => <a key={section.id} className={activeHeading === section.id ? 'active' : ''} aria-current={activeHeading === section.id ? 'location' : undefined} href={`#${section.id}`}>{section.title}</a>)}</nav></aside>
    </div>

    <dialog className="docs-search-dialog" ref={searchDialog} aria-label="Search documentation" onKeyDown={event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        searchDialog.current?.close();
      }
    }}>
      <div className="docs-search-input"><Search size={20} /><input ref={searchInput} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search the docs..." aria-label="Search the docs" onKeyDown={event => { if (event.key === 'Enter' && results[0]) { event.preventDefault(); searchDialog.current?.close(); setMenuOpen(false); router.push(results[0].href); } }} /><button onClick={() => searchDialog.current?.close()} aria-label="Close search"><X size={18} /></button></div>
      <div className="docs-search-results" aria-live="polite"><p className="docs-search-caption">{query.trim() ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'Start exploring'}</p>{results.length ? results.map(item => <Link key={item.href} href={item.href} onClick={() => { searchDialog.current?.close(); setMenuOpen(false); }}><BookOpen size={18} /><div><small>{item.group}</small><strong>{item.title}</strong><span>{item.description}</span></div><ChevronRight size={16} /></Link>) : <p className="docs-search-empty">No matching guides. Try a token, network, or tool name.</p>}</div>
      <div className="docs-search-footer"><span>Search ArreyX documentation</span><span><kbd>Esc</kbd> to close</span></div>
    </dialog>
  </div>;
}
