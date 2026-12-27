'use client';
import {useEffect,useRef} from 'react';
import Link from 'next/link';
import {stocksEnabled} from '@/lib/feature-flags';
import { ChevronDown } from 'lucide-react';

const primary = [
  { href: '/swap', label: 'Swap', key: 'swap' },
  { href: '/bridge', label: 'Bridge', key: 'bridge' },
  { href: '/pools', label: 'Pools', key: 'pools' },
  { href: '/portfolio', label: 'Portfolio', key: 'portfolio' },
];

const tools = [
  {href:'/earn',label:'Earn',key:'earn'},
  ...(stocksEnabled?[{href:'/stocks',label:'Stock tokens',key:'stocks'}]:[]),
  { href: '/docs', label: 'Documentation', key: 'docs' },
  { href: '/activity', label: 'Activity', key: 'activity' },
  { href: '/orders', label: 'Orders', key: 'orders' },
  { href: '/liquidity', label: 'Liquidity', key: 'liquidity' },
  { href: '/safety', label: 'Safety', key: 'safety' },
];

export function AppNavigation({ active }: { active: string }) {
  const more=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{const close=(event:KeyboardEvent)=>{if(event.key==='Escape'&&more.current?.open){more.current.open=false;more.current.querySelector('summary')?.focus();}};const outside=(event:PointerEvent)=>{if(more.current?.open&&event.target instanceof Node&&!more.current.contains(event.target))more.current.open=false;};document.addEventListener('keydown',close);document.addEventListener('pointerdown',outside);return()=>{document.removeEventListener('keydown',close);document.removeEventListener('pointerdown',outside);};},[]);

  const toolActive = tools.some(item => item.key === active);
  return <nav className="app-navigation" aria-label="Main navigation">
    {primary.map(item => <Link key={item.key} href={item.href} className={active === item.key ? 'active' : ''} aria-current={active === item.key ? 'page' : undefined}>{item.label}</Link>)}
    <details ref={more} className={`app-more${toolActive ? ' active' : ''}`}>
      <summary><span>More</span><ChevronDown size={13} /></summary>
      <div className="app-more-menu">{tools.map(item => <Link key={item.key} href={item.href} className={active === item.key ? 'active' : ''} aria-current={active === item.key ? 'page' : undefined}>{item.label}</Link>)}</div>
    </details>
  </nav>;
}
