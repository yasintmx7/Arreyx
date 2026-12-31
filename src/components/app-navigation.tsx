'use client';
import Link from 'next/link';
import { ChevronDown, Droplets, ListFilter, ShieldCheck, BookOpen, Landmark } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
const links = [
  { href: '/swap', label: 'Swap', key: 'swap' },
  { href: '/activity', label: 'Activity', key: 'activity' },
];
const tools = [
  { href: '/orders', label: 'Orders', key: 'orders', icon: ListFilter },
  { href: '/liquidity', label: 'Liquidity', key: 'liquidity', icon: Droplets },
  { href: '/earn', label: 'Earn', key: 'earn', icon: Landmark },
  { href: '/safety', label: 'Token safety', key: 'safety', icon: ShieldCheck },
  { href: '/docs', label: 'Docs', key: 'docs', icon: BookOpen },
];
export function AppNavigation({ active }: { active: string }) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if(!open) return;
    const outside = (event: PointerEvent) => { if(!container.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if(event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  return <nav className="app-navigation" aria-label="Main navigation">{links.map(item => {
    const selected = active === item.key || (item.key === 'swap' && active === 'bridge');
    return <Link key={item.key} href={item.href} className={selected ? 'active' : ''} aria-current={selected ? 'page' : undefined}>{item.label}</Link>;
  })}<div ref={container} className={`app-tools${tools.some(item => item.key === active) ? ' active' : ''}`}>
    <button ref={trigger} type="button" className="app-tools-trigger" aria-expanded={open} aria-controls="arreyx-app-tools" onClick={() => setOpen(value => !value)}>Tools <ChevronDown size={15}/></button>
    {open && <div id="arreyx-app-tools" className="app-more-menu">{tools.map(item => <Link key={item.key} href={item.href} className={item.key === active ? 'active' : ''} aria-current={item.key === active ? 'page' : undefined} onClick={() => setOpen(false)}><item.icon size={16}/>{item.label}</Link>)}</div>}
  </div></nav>;
}
